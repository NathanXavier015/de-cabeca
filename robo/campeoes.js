// Time dos campeões brasileiros: lista de campeões (dados/campeoes.csv), campeão pela tabela da ESPN e o time de cada
// ano, montado com os brutos do clube campeão (já corrigidos) e só com os jogos do Brasileirão.
import { CAMPEOES, clubePorSigla } from '../js/config.js';
import { montarTemporada } from './temporada.js';
import { anoConfiavel } from './qualidade.js';
import { anotarDetalhes } from './homonimos.js';
import { prepararBrutos } from './publicar.js';

const CABECALHO = 'ano;sigla';
const LIGA = 'bra.1';

/** @returns {Map<number, string>} ano -> sigla do campeão, na ordem do arquivo. Erro com o número da linha se algo não fecha. */
export function lerCampeoes(texto) {
  const mapa = new Map();
  texto.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((bruta, i) => {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#') || linha === CABECALHO) return;
    const [ano, sigla, ...resto] = linha.split(';').map((p) => p.trim());
    if (!/^\d{4}$/.test(ano ?? '') || resto.length) throw new Error(`campeoes.csv, linha ${i + 1}: esperado "ano;sigla": ${linha}`);
    if (!clubePorSigla(sigla)) throw new Error(`campeoes.csv, linha ${i + 1}: clube desconhecido ${sigla}`);
    if (mapa.has(Number(ano))) throw new Error(`campeoes.csv, linha ${i + 1}: ano repetido ${ano}`);
    mapa.set(Number(ano), sigla);
  });
  return mapa;
}

/** Texto do arquivo, com cabeçalho e anos em ordem. */
export function escreverCampeoes(mapa) {
  return [CABECALHO, ...[...mapa].sort(([a], [b]) => a - b).map(([ano, sigla]) => `${ano};${sigla}`)].join('\n') + '\n';
}

const estatistica = (entrada, nome) => entrada?.stats?.find((s) => s.name === nome)?.value;

/**
 * Campeão segundo a tabela da ESPN (resposta de .../standings?season=ANO): o time com rank 1, e se a tabela está completa
 * (todos os times com 2 × (n − 1) jogos, isto é, turno e returno inteiros).
 * @returns {{ completa: boolean, idEspn: string|null, nome: string|null }}
 */
export function campeaoDaTabela(resposta) {
  const entradas = resposta?.children?.[0]?.standings?.entries ?? [];
  const lider = entradas.find((e) => estatistica(e, 'rank') === 1) ?? null;
  const esperado = 2 * (entradas.length - 1);
  const completa = entradas.length > 1 && lider !== null && entradas.every((e) => estatistica(e, 'gamesPlayed') === esperado);
  return { completa, idEspn: lider?.team?.id ?? null, nome: lider?.team?.displayName ?? null };
}

// Brasileirão do ano ainda com jogo por jogar ou em andamento.
const emAndamento = (brutos) => (brutos.ligas[LIGA] ?? []).some((e) => e.estado === 'pre' || e.estado === 'in');

/**
 * Monta o arquivo do time dos campeões (mesmo formato de um clube; cada temporada leva `clube`, a sigla do campeão).
 * @param {{ campeoes: Map<number, string>, entradas: { clube: Object, brutosPorAno: Map<number, Object> }[], hoje: string,
 *   publicados: Set<number>, apelidos: Object, wikidata: Object, correcoes?: Object[], nascimentos?: Object, primeiras?: Map }} o
 * @returns {Object|null} null se nenhum ano tem jogos válidos suficientes
 */
export function publicarCampeoes({ campeoes, entradas, publicados, apelidos, wikidata, correcoes = [], nascimentos = {}, primeiras = new Map() }) {
  const preparados = new Map();
  const preparar = (sigla) => {
    if (!preparados.has(sigla)) {
      const e = entradas.find((x) => x.clube.sigla === sigla);
      preparados.set(sigla, e ? prepararBrutos({ clube: e.clube, brutosPorAno: e.brutosPorAno, apelidos, wikidata, correcoes, nascimentos, primeiras }) : null);
    }
    return preparados.get(sigla);
  };

  const temporadas = [];
  const origem = new Map(); // id -> sigla do campeão mais recente em que ele está no time (para o nome)
  for (const [ano, sigla] of [...campeoes].sort(([a], [b]) => a - b)) {
    const brutos = preparar(sigla)?.brutosPorAno.get(ano);
    if (!brutos || (emAndamento(brutos) && !publicados.has(ano))) continue;
    // Sem estadual: os avisos falam só do Brasileirão.
    const t = montarTemporada({ ...clubePorSigla(sigla), estadual: null }, ano, brutos, [], [LIGA]);
    if (!t) continue;
    temporadas.push({ ano, clube: sigla, competicoes: t.competicoes, time: t.time, avisos: t.avisos });
    for (const v of t.time) origem.set(v.id, sigla);
  }
  if (temporadas.length === 0) return null;

  const jogadores = {};
  const plausiveis = {};
  for (const [id, sigla] of [...origem].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const p = preparar(sigla);
    jogadores[id] = p.nomes.get(id) ?? { nome: id, outros: [] };
    if (p.nascimentos[id]) plausiveis[id] = p.nascimentos[id];
  }
  return {
    sigla: CAMPEOES.sigla,
    nome: CAMPEOES.nome,
    ano_confiavel: anoConfiavel(CAMPEOES, temporadas),
    nota: CAMPEOES.nota,
    temporadas,
    jogadores: anotarDetalhes(jogadores, temporadas, plausiveis, { sufixoDosAnos: '' }),
  };
}
