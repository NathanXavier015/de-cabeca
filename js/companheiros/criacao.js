// Regras da criação de desafios, sobre os arquivos de dados/companheiros/times/. Roda no navegador e no Node.
import { conviveram, lerSelecao } from '../comum/companheiros.js';
import { formatarTemporadas } from '../comum/formato.js';
import { criarJuntos } from '../comum/juntos.js';

export const NIVEIS = ['', 'Muito difícil', 'Difícil', 'Médio', 'Fácil', 'Muito fácil'];

const FAMOSO = 2;
const [NOME, NASC, PRESENCA, JOGOS, FAMA, DETALHE, FOTO] = [0, 1, 2, 3, 4, 5, 6];

const pessoaDe = (id, j) => ({ id, nome: j[NOME], nasc: j[NASC], ...(j[DETALHE] && { detalhe: j[DETALHE] }), ...(j[FOTO] && { foto: j[FOTO] }) });
const conhecido = (j) => j[FAMA] & 3;
const goleiro = (j) => Boolean(j[FAMA] & 4);

const separados = (a, b, time) => (time.separados ?? []).some((par) => par === `${a}|${b}` || par === `${b}|${a}`);

/** Jogaram juntos neste time? Dois goleiros nunca estão em campo ao mesmo tempo. */
function foramCompanheiros(a, b, time) {
  const [ja, jb] = [time.jogadores[a], time.jogadores[b]];
  return a !== b && conviveram(ja[PRESENCA], jb[PRESENCA]) && !(goleiro(ja) && goleiro(jb)) && !separados(a, b, time);
}

function contarJuntos(a, b, id, time) {
  const campo = (k) => Object.fromEntries([a, b].map((q) => [q, time.jogadores[q][k]]));
  const [presencas, jogos] = [campo(PRESENCA), campo(JOGOS)];
  const porTime = (valores, embrulho) => Object.fromEntries(Object.entries(valores).map(([q, v]) => [q, embrulho({ [id]: v ?? undefined })]));
  return criarJuntos({ base: { jogadores: porTime(presencas, (p) => ({ p })) }, jogos: { jogadores: porTime(jogos, (j) => j) }, times: { [id]: time } })(a, b, id);
}

/** @returns {{ n: number|null, exato: boolean, temporadas: number[] }|null}  null = a base não confirma que jogaram juntos neste time */
export function juntosNoTime(a, b, { id, ...time }) {
  if (!time.jogadores[a] || !time.jogadores[b] || !foramCompanheiros(a, b, time)) return null;
  const juntos = contarJuntos(a, b, id, time);
  return juntos.temporadas.length || time.selecao ? juntos : null; // no clube, sem temporada = nunca entraram na mesma partida
}

/** Dois goleiros, ou uma dupla separada à mão: com certeza não jogaram juntos. */
export function nuncaJuntos(a, b, time) {
  return [a, b].every((q) => goleiro(time.jogadores[q])) || separados(a, b, time);
}

function torneiosEmComum(a, b, time) {
  if (!time.selecao) return [];
  const [ta, tb] = [a, b].map((q) => lerSelecao(time.jogadores[q][PRESENCA]).torneios);
  const ano = (nome) => Number(nome.slice(-4));
  return [...new Set([...ta].filter((t) => tb.has(t)).map((t) => time.torneios[t]).filter(Boolean))].sort((x, y) => ano(x) - ano(y));
}

/** 0 = sem nível; 1 (muito difícil) a 5 (muito fácil). `conhecido`: 0 fora da pool, 1 na pool, 2 famoso. */
export function nivelDaPista({ n, selecao, conhecido: fama }) {
  if (n === null) return 0;
  const [pouco, medio, muito] = selecao ? [2, 10, 20] : [3, 20, 40];
  const jogos = Math.round(n);
  if (jogos < pouco) return 0;
  if (!fama) return jogos < medio ? 1 : 0;
  if (jogos < medio) return 2;
  if (jogos < muito) return 3;
  return fama === FAMOSO ? 5 : 4;
}

/**
 * Quem jogou com o misterioso num time, do que mais jogou ao que menos; sem número, no fim.
 * @param {string} misterioso
 * @param {Object} time  o arquivo do time, com o id dele junto
 */
export function companheirosNoTime(misterioso, time) {
  if (!time.jogadores[misterioso]) return [];
  return Object.entries(time.jogadores).flatMap(([q, j]) => {
    const juntos = juntosNoTime(misterioso, q, time);
    if (!juntos) return [];
    const { n, exato, temporadas } = juntos;
    return [{ ...pessoaDe(q, j), n, exato, temporadas, torneios: torneiosEmComum(misterioso, q, time), nivel: nivelDaPista({ n, selecao: time.selecao, conhecido: conhecido(j) }) }];
  }).sort((a, b) => (b.n ?? -1) - (a.n ?? -1) || a.nome.localeCompare(b.nome));
}

/** Anota em cada companheiro os outros times em que ele também jogou com o misterioso (`tambem`). */
export function marcarRepetidos(times) {
  const onde = new Map();
  for (const t of times) for (const c of t.companheiros) onde.set(c.id, [...(onde.get(c.id) ?? []), t.id]);
  for (const t of times) for (const c of t.companheiros) c.tambem = onde.get(c.id).filter((id) => id !== t.id);
}

/**
 * Do código ao desafio completo, no mesmo formato do diário.
 * @param {{ modo: string, resposta: string, pistas: { id: string, time: string }[] }} codigo  lerCodigo()
 * @param {Map<string, Object>} times  arquivos dos times das pistas
 */
export function montarDesafio({ modo, resposta, pistas }, times) {
  const existe = pistas.every((p) => times.get(p.time)?.jogadores[resposta] && times.get(p.time).jogadores[p.id]);
  if (!existe) throw new Error('fora da base');
  return {
    modo,
    resposta: pessoaDe(resposta, times.get(pistas[0].time).jogadores[resposta]),
    pistas: pistas.map(({ id, time: idTime }) => {
      const time = times.get(idTime);
      const juntos = foramCompanheiros(resposta, id, time) ? contarJuntos(resposta, id, idTime, time) : null;
      const periodo = juntos ? formatarTemporadas(juntos.temporadas, time.calendario) || torneiosEmComum(resposta, id, time).join(', ') : '';
      return { ...pessoaDe(id, time.jogadores[id]), idTime, time: time.nome, periodo, jogos: juntos?.n == null ? null : Math.round(juntos.n), exato: juntos?.exato ?? false };
    }),
  };
}

/** Outros jogadores (que dá para chutar) que jogaram com todas as pistas nesses mesmos times. */
export function outrasRespostas({ resposta, pistas }, times) {
  const fora = new Set([resposta, ...pistas.map((p) => p.id)]);
  const servem = pistas.map(({ id, time: idTime }) => {
    const time = times.get(idTime);
    return new Map(Object.entries(time.jogadores).filter(([q, j]) => conhecido(j) && !fora.has(q) && foramCompanheiros(q, id, time)));
  });
  return [...servem[0]].filter(([q]) => servem.every((m) => m.has(q))).map(([q, j]) => pessoaDe(q, j));
}
