// Robô da base de carreiras: coleta (Wikidata, dumps da Wikimedia, ESPN), monta e só grava no fim, se tudo deu certo.
import { mkdirSync, mkdtempSync, readFileSync, existsSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Readable, pipeline } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createGunzip } from 'node:zlib';
import { normalizar } from '../js/comum/nomes.js';
import { CLUBES } from '../js/config.js';
import { criarCliente } from './espn.js';
import { CAMPEAO_DO_MUNDO, COPA_BRASIL, LIGAS_ESPN, QUEDA_MAXIMA, TORNEIOS_ESPN, premios as listaDePremios } from './carreiras/config.js';
import { cadaLinha, criarDump, criarPedido } from './carreiras/dump.js';
import { coletarElencos } from './carreiras/elencos.js';
import { lerExcecoes } from './carreiras/excecoes.js';
import { coletarFichas } from './carreiras/fichas.js';
import { acrescentar, enderecoDaNoite, leituraVazia, noitesAte, somarNoite } from './carreiras/leitura.js';
import { montarPool } from './carreiras/pool.js';
import { criarWikidata } from './carreiras/wikidata.js';
import { linksPremiados } from './carreiras/wikitexto.js';

const MINIMO_DO_UNIVERSO = 20000;

/** Quem ganhou o quê: { id: codigos[] }. Página fixa que sumiu, ou prêmio sem ninguém, é erro (a Wikipédia mudou). */
export async function coletarPremios({ wikidata, dumps, premios }) {
  const ganhadores = {};
  for (const wiki of new Set(premios.map((p) => p.wiki))) {
    const lista = premios.filter((p) => p.wiki === wiki);
    const textos = await dumps[wiki].paginas(lista.flatMap((p) => [...p.paginas, ...(p.porAno ?? [])]));
    const ausentes = lista.flatMap((p) => p.paginas).filter((t) => !textos.has(t));
    if (ausentes.length) throw new Error(`Wikipédia (${wiki}), página não encontrada: ${ausentes.join(', ')}`);
    const titulos = new Map(lista.map((p) => [p.codigo, new Set([...p.paginas, ...(p.porAno ?? [])].flatMap((t) => (textos.has(t) ? linksPremiados(textos.get(t), p) : [])))]));
    const todos = [...new Set([...titulos.values()].flatMap((s) => [...s]))];
    const diretos = await wikidata.porTitulos(wiki, todos);
    const atuais = await dumps[wiki].resolver(todos.filter((t) => !diretos.has(t)));
    const indiretos = await wikidata.porTitulos(wiki, [...atuais.values()]);
    for (const [codigo, nomes] of titulos) {
      const ids = new Set([...nomes].map((t) => diretos.get(t) ?? indiretos.get(atuais.get(t))).filter(Boolean));
      if (ids.size === 0) throw new Error(`Wikipédia (${wiki}): nenhum premiado em ${codigo}`);
      for (const q of ids) (ganhadores[q] ??= []).push(codigo);
    }
  }
  return ganhadores;
}

// Soma as noites que faltam. Títulos antigos contam para o mesmo jogador, por isso a lista de redirecionamentos.
async function atualizarLeitura({ leitura, universo, dumps, linhasDaNoite, hoje, avisar }) {
  const faltam = noitesAte(hoje).filter((n) => !leitura.noites.includes(n));
  if (faltam.length === 0) return leitura;
  const idPorTitulo = new Map([...universo].filter(([, u]) => u.titulo).map(([q, u]) => [u.titulo, q]));
  for (const [antigo, atual] of await dumps.pt.apontamPara([...idPorTitulo.keys()])) if (!idPorTitulo.has(antigo)) idPorTitulo.set(antigo, idPorTitulo.get(atual));
  for (const noite of faltam) {
    const contagem = await somarNoite(await linhasDaNoite(noite), idPorTitulo);
    avisar(`Leitura ${noite}: ${contagem.size} jogadores`);
    // Há arquivos vazios na origem: a noite fica marcada, sem contar como "ninguém leu".
    if (contagem.size === 0) leitura.noites.push(noite);
    else acrescentar(leitura, noite, contagem);
  }
  return leitura;
}

// Quem entrou em campo pelos clubes do Escalações, partida a partida (dados/brutos/, coletado pelo outro robô).
export function lerEscalacoes(raiz) {
  const escalacoes = [];
  for (const { sigla, nome, espn } of CLUBES) {
    const pasta = join(raiz, 'dados', 'brutos', sigla);
    if (!existsSync(pasta)) continue;
    for (const arquivo of readdirSync(pasta).filter((f) => /^\d{4}\.json$/.test(f))) {
      const { ano, partidas } = JSON.parse(readFileSync(join(pasta, arquivo), 'utf8'));
      const jogos = Object.values(partidas).map(({ data, jogadores }) => ({ data, emCampo: jogadores.filter((j) => j.tit || (j.ent ?? null) !== null) }));
      escalacoes.push({
        clube: `bra.1 ${espn}`, nome, ano,
        partidas: jogos.map(({ data, emCampo }) => ({ data, atletas: emCampo.map((j) => j.id) })),
        nomes: Object.fromEntries(jogos.flatMap(({ emCampo }) => emCampo.map((j) => [j.id, j.nome]))),
      });
    }
  }
  return escalacoes;
}

const comNomeRepetido = (jogadores) => [...Map.groupBy(Object.entries(jogadores), ([, j]) => normalizar(j.n)).values()].filter((g) => g.length > 1).flat().map(([q]) => q);

// Um registro por linha: o arquivo continua compacto e o git mostra só quem mudou.
const emLinhas = (obj) => `{\n${Object.entries(obj).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}`;
const lista = (itens) => `[\n${itens.map((i) => JSON.stringify(i)).join(',\n')}\n]`;
const ordenado = (obj) => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : 1)));

/**
 * @param {Object} o
 * @param {string} o.raiz  pasta do projeto
 * @param {Object} o.fontes  { wikidata, dumps: { pt, en }, linhasDaNoite, espn, premios }
 * @param {string} o.hoje  'AAAA-MM-DD'
 */
export async function atualizarCarreiras({ raiz, fontes, hoje, minimoDoUniverso = MINIMO_DO_UNIVERSO, avisar = () => {} }) {
  const pasta = join(raiz, 'dados', 'carreiras');
  const ler = (nome, padrao) => (existsSync(join(pasta, nome)) ? JSON.parse(readFileSync(join(pasta, nome), 'utf8')) : padrao);
  const { wikidata, dumps, linhasDaNoite, espn, premios } = fontes;
  const excecoes = lerExcecoes(existsSync(join(pasta, 'excecoes.csv')) ? readFileSync(join(pasta, 'excecoes.csv'), 'utf8') : '');

  const universo = await wikidata.universo();
  if (universo.size < minimoDoUniverso) throw new Error(`Wikidata devolveu só ${universo.size} jogadores; nada foi gravado`);
  avisar(`Universo: ${universo.size} jogadores`);

  const ganhadores = await coletarPremios({ wikidata, dumps, premios });
  const { brasil, campeoes } = await wikidata.convocados();
  for (const q of brasil) (ganhadores[q] ??= []).push(COPA_BRASIL);
  for (const q of campeoes) (ganhadores[q] ??= []).push(CAMPEAO_DO_MUNDO);
  for (const q of [...Object.keys(ganhadores), ...excecoes.incluir]) if (!universo.has(q)) universo.set(q, { titulo: null, idiomas: 0 });
  avisar(`Premiados: ${Object.keys(ganhadores).length}`);

  const leitura = await atualizarLeitura({ leitura: ler('leitura.json', leituraVazia()), universo, dumps, linhasDaNoite, hoje, avisar });

  const ids = [...universo.keys()];
  const perfis = await wikidata.perfis(ids);
  const passagens = await wikidata.passagens(ids);
  const brasileiros = await wikidata.brasileiros();
  const { fichas, nomes } = await coletarFichas({ wikidata, dumps, universo, avisar });
  const comFicha = [...fichas.values()].filter((f) => f.en.length || f.pt.length).length;
  if (comFicha < universo.size / 2) throw new Error(`Só ${comFicha} de ${universo.size} jogadores com ficha na Wikipédia; nada foi gravado`);
  const torneios = await wikidata.torneios(ids);
  const times = await wikidata.times([...new Set([...passagens.values(), ...[...fichas.values()].flatMap((f) => [f.en, f.pt])].flat().map((s) => s.time))]);
  const anotados = await wikidata.idsEspn();
  avisar(`${comFicha} jogadores com ficha, ${times.size} times`);

  const espnDir = join(pasta, 'espn');
  const guardados = { elencos: {}, atletas: ler('espn/atletas.json', {}) };
  if (existsSync(espnDir)) for (const f of readdirSync(espnDir)) if (f !== 'atletas.json' && f.endsWith('.json')) guardados.elencos[f.slice(0, -5)] = ler(`espn/${f}`, {});
  const { elencos, atletas } = await coletarElencos({ cliente: espn, guardados, ligas: LIGAS_ESPN, torneios: TORNEIOS_ESPN, anoAtual: Number(hoje.slice(0, 4)), avisar });

  const dados = { hoje, universo, perfis, fichas, nomes, brasileiros, escalacoes: lerEscalacoes(raiz), passagens, torneios, times, apelidos: new Map(), edicoes: await wikidata.edicoes(), leitura, premios: ganhadores, elencos, atletas, anotados, excecoes };
  const primeira = montarPool(dados);
  const daPool = primeira.pool.jogadores.map((j) => j.id);
  dados.apelidos = await wikidata.apelidos(daPool);
  dados.goleiros = await wikidata.goleiros(daPool);
  const { nomes: registro, paises } = await wikidata.registros(comNomeRepetido(primeira.jogadores.jogadores));
  Object.assign(dados, { registro, paises });
  const { pool, jogadores, times: timesPublicados, jogos, torneios: nomesDosTorneios } = montarPool(dados);

  const antes = ler('pool.json', { jogadores: [] }).jogadores.length;
  if (pool.jogadores.length < antes * (1 - QUEDA_MAXIMA)) throw new Error(`A pool encolheu de ${antes} para ${pool.jogadores.length} jogadores; nada foi gravado`);

  mkdirSync(espnDir, { recursive: true });
  const arquivos = {
    'leitura.json': `{"noites":${JSON.stringify(leitura.noites)},"jogadores":${emLinhas(ordenado(leitura.jogadores))}}`,
    'pool.json': `{"atualizado_em":${JSON.stringify(pool.atualizado_em)},"jogadores":${lista(pool.jogadores)}}`,
    'jogadores.json': `{"atualizado_em":${JSON.stringify(jogadores.atualizado_em)},"separados":${JSON.stringify(jogadores.separados)},"jogadores":${emLinhas(jogadores.jogadores)}}`,
    'times.json': emLinhas(timesPublicados),
    'jogos.json': `{"atualizado_em":${JSON.stringify(jogos.atualizado_em)},"jogadores":${emLinhas(jogos.jogadores)}}`,
    'torneios.json': emLinhas(nomesDosTorneios),
    'espn/atletas.json': emLinhas(atletas),
    ...Object.fromEntries(Object.entries(elencos).map(([slug, t]) => [`espn/${slug}.json`, emLinhas(t)])),
  };
  for (const [nome, texto] of Object.entries(arquivos)) writeFileSync(join(pasta, `${nome}.tmp`), `${texto}\n`);
  for (const nome of Object.keys(arquivos)) renameSync(join(pasta, `${nome}.tmp`), join(pasta, nome));
  return { pool: pool.jogadores.length, jogadores: Object.keys(jogadores.jogadores).length };
}

export function fontesReais({ pastaTemporaria, hoje }) {
  const pedir = criarPedido();
  return {
    wikidata: criarWikidata(),
    dumps: { pt: criarDump({ wiki: 'ptwiki', pasta: pastaTemporaria }), en: criarDump({ wiki: 'enwiki', pasta: pastaTemporaria }) },
    // O arquivo da hora tem todos os idiomas: guarda só as linhas em português.
    linhasDaNoite: (noite) => pedir(enderecoDaNoite(noite), null, async (r) => {
      const linhas = [];
      const fluxo = pipeline(Readable.fromWeb(r.body), createGunzip(), () => {}); // se a conexão cair, o erro chega a quem lê
      await cadaLinha(fluxo, (l) => { if (l.startsWith('pt ') || l.startsWith('pt.m ')) linhas.push(l); });
      return linhas;
    }),
    espn: criarCliente(),
    premios: listaDePremios(Number(hoje.slice(0, 4))),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pastaTemporaria = mkdtempSync(join(tmpdir(), 'carreiras-'));
  try {
    const hoje = new Date().toISOString().slice(0, 10);
    const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
    const r = await atualizarCarreiras({ raiz, fontes: fontesReais({ pastaTemporaria, hoje }), hoje, avisar: (m) => console.log(m) });
    console.log(`Pool: ${r.pool} jogadores; publicados: ${r.jogadores}.`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    rmSync(pastaTemporaria, { recursive: true, force: true });
  }
}
