// Leitura da cópia mensal oficial da Wikipédia (https://dumps.wikimedia.org), sem baixar o arquivo inteiro:
// o índice diz em que bloco (faixa de bytes) está cada página, e cada bloco é um bzip2 independente.
// Usa o `bzip2` do sistema, porque o Node não lê esse formato.
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { StringDecoder } from 'node:string_decoder';
import { createGunzip } from 'node:zlib';
import { redirecionamentoDe } from './wikitexto.js';

const BASE = 'https://dumps.wikimedia.org';
const SALTOS = 4;
const PARALELAS = 3;

export function criarPedido({ buscar = fetch, esperar = (ms) => new Promise((r) => setTimeout(r, ms)), tentativas = 4 } = {}) {
  return async function pedir(url, faixa = null) {
    let falha;
    for (let k = 1; k <= tentativas; k++) {
      try {
        const r = await buscar(url, { headers: { 'User-Agent': 'robo-escalacoes/1.0', ...(faixa ? { Range: `bytes=${faixa}` } : {}) } });
        // Sem 206 a faixa foi ignorada e viria o arquivo inteiro (gigabytes).
        if (faixa ? r.status === 206 : r.ok) return r;
        falha = r.status;
        await r.body?.cancel();
        if (r.status !== 429 && r.status < 500) break;
      } catch (e) {
        falha = e.message;
      }
      if (k < tentativas) await esperar(5000 * k);
    }
    throw new Error(`Wikimedia falhou: ${falha} ${url}`);
  };
}

const ENTIDADES = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'", '&amp;': '&' };
const semEntidades = (s) => s.replace(/&(?:lt|gt|quot|#039|amp);/g, (e) => ENTIDADES[e]);

// Pedaços bzip2 -> texto. O último bloco do arquivo pode trazer sobra depois do fim; o bzip2 reclama, mas o texto sai.
function descompactar(dados) {
  return new Promise((ok, erro) => {
    const p = spawn('bzip2', ['-dc'], { stdio: ['pipe', 'pipe', 'ignore'] });
    const partes = [];
    p.on('error', () => erro(new Error('bzip2 não encontrado no sistema')));
    p.stdin.on('error', () => {});
    p.stdout.on('data', (d) => partes.push(d));
    p.on('close', () => (partes.length ? ok(Buffer.concat(partes).toString('utf8')) : erro(new Error('bloco bzip2 ilegível'))));
    p.stdin.end(dados);
  });
}

// Chama fn com cada linha do fluxo. O índice em inglês tem 25 milhões de linhas: o readline seria várias vezes mais lento.
export async function cadaLinha(fluxo, fn) {
  const decodificador = new StringDecoder('utf8');
  let resto = '';
  for await (const pedaco of fluxo) {
    const linhas = (resto + decodificador.write(pedaco)).split('\n');
    resto = linhas.pop();
    for (const linha of linhas) fn(linha);
  }
  resto += decodificador.end();
  if (resto) fn(resto);
}

async function emParalelo(itens, fazer) {
  const fila = [...itens];
  await Promise.all(Array.from({ length: Math.min(PARALELAS, fila.length) }, async () => {
    while (fila.length) await fazer(fila.shift());
  }));
}

/**
 * @param {{ wiki: 'ptwiki'|'enwiki', pasta: string, buscar?: typeof fetch }} opcoes  `pasta`: onde guardar o índice baixado
 */
export function criarDump({ wiki, pasta, buscar, esperar }) {
  const pedir = criarPedido({ buscar, esperar });
  const url = (nome) => `${BASE}/${wiki}/latest/${wiki}-latest-${nome}`;

  const baixados = new Map();
  function baixar(nome) {
    if (!baixados.has(nome)) {
      baixados.set(nome, (async () => {
        const destino = join(pasta, `${wiki}-${nome}`);
        if (existsSync(destino)) return destino;
        const r = await pedir(url(nome));
        await pipeline(Readable.fromWeb(r.body), createWriteStream(`${destino}.parte`));
        renameSync(`${destino}.parte`, destino);
        return destino;
      })());
    }
    return baixados.get(nome);
  }

  // Percorre o índice ("deslocamento:id:título", por ordem de deslocamento) chamando fn(deslocamento, id, título).
  async function percorrerIndice(fn) {
    const arquivo = await baixar('pages-articles-multistream-index.txt.bz2');
    const p = spawn('bzip2', ['-dc', arquivo], { stdio: ['ignore', 'pipe', 'inherit'] });
    const fim = new Promise((ok, erro) => { p.on('error', erro); p.on('close', (c) => (c === 0 ? ok() : erro(new Error(`índice de ${wiki} ilegível`)))); });
    await cadaLinha(p.stdout, (linha) => {
      const a = linha.indexOf(':');
      const b = linha.indexOf(':', a + 1);
      if (a > 0 && b > 0) fn(linha.slice(0, a), linha.slice(a + 1, b), linha.slice(b + 1));
    });
    await fim;
  }

  // título -> { id, ini, fim } dos títulos pedidos (fim = começo do bloco seguinte, ou null no último).
  const achados = new Map();
  const procurados = new Set();
  async function localizar(titulos) {
    const faltam = new Set([...titulos].filter((t) => !procurados.has(t)));
    if (faltam.size === 0) return;
    let atual = null;
    let abertos = [];
    await percorrerIndice((deslocamento, id, cru) => {
      if (deslocamento !== atual) {
        for (const a of abertos) a.fim = Number(deslocamento);
        abertos = [];
        atual = deslocamento;
      }
      const titulo = cru.includes('&') ? semEntidades(cru) : cru;
      if (!faltam.has(titulo)) return;
      const achado = { id, ini: Number(deslocamento), fim: null };
      achados.set(titulo, achado);
      abertos.push(achado);
    });
    for (const t of faltam) procurados.add(t);
  }

  async function textosDe(titulos) {
    await localizar(titulos);
    const porBloco = new Map();
    for (const t of titulos) {
      const a = achados.get(t);
      if (a) porBloco.set(a.ini, { fim: a.fim, titulos: [...(porBloco.get(a.ini)?.titulos ?? []), t] });
    }
    const textos = new Map();
    await emParalelo(porBloco, async ([ini, { fim, titulos: lista }]) => {
      const r = await pedir(url('pages-articles-multistream.xml.bz2'), `${ini}-${fim === null ? '' : fim - 1}`);
      const xml = await descompactar(Buffer.from(await r.arrayBuffer()));
      const querem = new Set(lista);
      for (const m of xml.matchAll(/<title>([^<]*)<\/title>[\s\S]*?<text[^>]*?(?:\/>|>([\s\S]*?)<\/text>)/g)) {
        const titulo = semEntidades(m[1]);
        if (querem.has(titulo)) textos.set(titulo, semEntidades(m[2] ?? ''));
      }
    });
    return textos;
  }

  // Linhas "(id,espaço,'Título',...)" da tabela de redirecionamentos, só do espaço principal.
  async function percorrerRedirecionamentos(fn) {
    const arquivo = await baixar('redirect.sql.gz');
    await cadaLinha(createReadStream(arquivo).pipe(createGunzip()), (linha) => {
      if (!linha.startsWith('INSERT') && !linha.startsWith('(')) return; // os dumps recentes põem um registro por linha
      for (const m of linha.matchAll(/\((\d+),0,'((?:[^'\\]|\\.)*)'/g)) fn(m[1], m[2].replace(/\\(.)/g, '$1').replace(/_/g, ' '));
    });
  }

  return {
    /** título -> wikitexto, seguindo redirecionamentos; quem não existe fica de fora. */
    async paginas(titulos) {
      const resultado = new Map();
      let pendentes = new Map([...new Set(titulos)].map((t) => [t, [t]])); // título a ler -> títulos pedidos
      for (let k = 0; k < SALTOS && pendentes.size; k++) {
        const textos = await textosDe(pendentes.keys().toArray());
        const seguintes = new Map();
        for (const [lido, pedidos] of pendentes) {
          const texto = textos.get(lido);
          if (texto === undefined) continue;
          const destino = redirecionamentoDe(texto);
          if (destino) seguintes.set(destino, [...(seguintes.get(destino) ?? []), ...pedidos]);
          else for (const p of pedidos) resultado.set(p, texto);
        }
        pendentes = seguintes;
      }
      return new Map([...new Set(titulos)].filter((t) => resultado.has(t)).map((t) => [t, resultado.get(t)]));
    },

    /** título de redirecionamento -> título atual, só dos pedidos que são redirecionamento. */
    async resolver(titulos) {
      const atual = new Map([...new Set(titulos)].map((t) => [t, t]));
      for (let k = 0; k < SALTOS; k++) {
        const abertos = new Set(k === 0 ? atual.values() : [...atual].filter(([t, d]) => t !== d).map(([, d]) => d));
        await localizar(abertos);
        const tituloDoId = new Map([...abertos].filter((t) => achados.has(t)).map((t) => [achados.get(t).id, t]));
        const troca = new Map();
        await percorrerRedirecionamentos((id, destino) => { if (tituloDoId.has(id)) troca.set(tituloDoId.get(id), destino); });
        let mudou = false;
        for (const [t, d] of atual) if (troca.has(d)) { atual.set(t, troca.get(d)); mudou = true; }
        if (!mudou || k === 1) break; // cadeia de mais de dois saltos não existe na prática: os robôs da Wikipédia desfazem
      }
      return new Map([...atual].filter(([t, d]) => t !== d));
    },

    /** título de redirecionamento -> destino, para todos os que levam a um dos títulos dados. */
    async apontamPara(titulos) {
      const alvos = new Set(titulos);
      const destinoDoId = new Map();
      await percorrerRedirecionamentos((id, destino) => { if (alvos.has(destino)) destinoDoId.set(id, destino); });
      const m = new Map();
      await percorrerIndice((_, id, titulo) => { if (destinoDoId.has(id)) m.set(semEntidades(titulo), destinoDoId.get(id)); });
      return m;
    },
  };
}
