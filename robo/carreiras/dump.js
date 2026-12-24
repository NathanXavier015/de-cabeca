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
const LACUNA = 300_000;
const PEDIDO_MAXIMO = 8_000_000;

export function criarPedido({ buscar = fetch, esperar = (ms) => new Promise((r) => setTimeout(r, ms)), tentativas = 4 } = {}) {
  // `ler` consome o corpo aqui dentro, para uma conexão que cai no meio também ser tentada de novo.
  return async function pedir(url, faixa = null, ler = (r) => r) {
    let falha;
    for (let k = 1; k <= tentativas; k++) {
      try {
        const r = await buscar(url, { headers: { 'User-Agent': 'robo-escalacoes/1.0', ...(faixa ? { Range: `bytes=${faixa}` } : {}) } });
        // Sem 206 a faixa foi ignorada e viria o arquivo inteiro (gigabytes).
        if (faixa ? r.status === 206 : r.ok) return await ler(r);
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
// Um pedaço de texto cortado (slice, regex) segura na memória o texto inteiro de onde saiu; copiar solta o resto.
export const copiar = (s) => Buffer.from(s).toString();
const semEntidades = (s) => s.replace(/&(?:lt|gt|quot|#039|amp);/g, (e) => ENTIDADES[e]);

// Pedaços bzip2 -> XML, ainda em bytes. O último bloco do arquivo pode trazer sobra depois do fim; o bzip2 reclama, mas o texto sai.
function descompactar(dados) {
  return new Promise((ok, erro) => {
    const p = spawn('bzip2', ['-dc'], { stdio: ['pipe', 'pipe', 'ignore'] });
    const partes = [];
    p.on('error', () => erro(new Error('bzip2 não encontrado no sistema')));
    p.stdin.on('error', () => {});
    p.stdout.on('data', (d) => partes.push(d));
    p.on('close', () => (partes.length ? ok(Buffer.concat(partes)) : erro(new Error('bloco bzip2 ilegível'))));
    p.stdin.end(dados);
  });
}

// Wikitexto de uma página, procurado direto nos bytes: um bloco tem dezenas de megabytes e só umas poucas páginas interessam.
function textoDaPagina(xml, titulo) {
  const basico = titulo.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const inicio = [basico, basico.replace(/'/g, '&#039;')].map((t) => xml.indexOf(`<title>${t}</title>`)).find((k) => k >= 0);
  if (inicio === undefined) return null;
  const marca = xml.indexOf('<text', inicio);
  const abre = xml.indexOf('>', marca);
  if (xml[abre - 1] === 0x2f) return ''; // <text ... />
  return semEntidades(xml.toString('utf8', abre + 1, xml.indexOf('</text>', abre)));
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
        await pedir(url(nome), null, (r) => pipeline(Readable.fromWeb(r.body), createWriteStream(`${destino}.parte`)));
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
      const achado = { id: copiar(id), ini: Number(deslocamento), fim: null };
      achados.set(copiar(titulo), achado);
      abertos.push(achado);
    });
    for (const t of faltam) procurados.add(t);
  }

  // Blocos próximos vão num pedido só: menos pedidos, e baixar uma lacuna pequena sai mais barato que abrir outro.
  function juntarBlocos(titulos) {
    const blocos = new Map();
    for (const t of titulos) {
      const a = achados.get(t);
      if (a) blocos.set(a.ini, { ini: a.ini, fim: a.fim, titulos: [...(blocos.get(a.ini)?.titulos ?? []), t] });
    }
    const pedidos = [];
    for (const b of [...blocos.values()].sort((x, y) => x.ini - y.ini)) {
      const ultimo = pedidos.at(-1);
      if (ultimo && b.fim !== null && b.ini - ultimo.fim <= LACUNA && b.fim - ultimo.ini <= PEDIDO_MAXIMO) {
        ultimo.fim = b.fim;
        ultimo.titulos.push(...b.titulos);
      } else pedidos.push({ ...b });
    }
    return pedidos;
  }

  // título -> { destino } (é redirecionamento) ou { valor } (o que `extrair` tirou do texto).
  async function lerTextos(titulos, extrair) {
    await localizar(titulos);
    const lidos = new Map();
    await emParalelo(juntarBlocos(titulos), async ({ ini, fim, titulos: lista }) => {
      const bytes = await pedir(url('pages-articles-multistream.xml.bz2'), `${ini}-${fim === null ? '' : fim - 1}`, (r) => r.arrayBuffer());
      const xml = await descompactar(Buffer.from(bytes));
      for (const titulo of lista) {
        const texto = textoDaPagina(xml, titulo);
        if (texto === null) continue;
        const destino = redirecionamentoDe(texto);
        lidos.set(titulo, destino ? { destino: copiar(destino) } : { valor: extrair(texto) });
      }
    });
    return lidos;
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
    /**
     * título -> o que `extrair` tira do wikitexto (por padrão, o próprio texto), seguindo redirecionamentos; quem não existe
     * fica de fora. Para milhares de páginas, passe `extrair`: os textos inteiros não caberiam na memória.
     */
    async paginas(titulos, extrair = (texto) => texto) {
      const pedidos = [...new Set(titulos)];
      const resultado = new Map();
      let pendentes = new Map(pedidos.map((t) => [t, [t]])); // título a ler -> títulos pedidos
      for (let k = 0; k < SALTOS && pendentes.size; k++) {
        const lidos = await lerTextos([...pendentes.keys()], extrair);
        const seguintes = new Map();
        for (const [lido, origem] of pendentes) {
          const pagina = lidos.get(lido);
          if (pagina?.destino) seguintes.set(pagina.destino, [...(seguintes.get(pagina.destino) ?? []), ...origem]);
          else if (pagina) for (const t of origem) resultado.set(t, pagina.valor);
        }
        pendentes = seguintes;
      }
      return new Map(pedidos.filter((t) => resultado.has(t)).map((t) => [t, resultado.get(t)]));
    },

    /** título de redirecionamento -> título atual, só dos pedidos que são redirecionamento. Um salto: cadeias a Wikipédia desfaz sozinha. */
    async resolver(titulos) {
      const pedidos = new Set(titulos);
      await localizar(pedidos);
      const tituloDoId = new Map([...pedidos].filter((t) => achados.has(t)).map((t) => [achados.get(t).id, t]));
      const atual = new Map();
      await percorrerRedirecionamentos((id, destino) => { if (tituloDoId.has(id)) atual.set(tituloDoId.get(id), copiar(destino)); });
      return new Map([...pedidos].filter((t) => atual.has(t)).map((t) => [t, atual.get(t)]));
    },

    /** título de redirecionamento -> destino, para todos os que levam a um dos títulos dados. */
    async apontamPara(titulos) {
      const alvos = new Set(titulos);
      const destinoDoId = new Map();
      await percorrerRedirecionamentos((id, destino) => { if (alvos.has(destino)) destinoDoId.set(copiar(id), copiar(destino)); });
      const m = new Map();
      await percorrerIndice((_, id, titulo) => { if (destinoDoId.has(id)) m.set(copiar(semEntidades(titulo)), destinoDoId.get(id)); });
      return m;
    },
  };
}
