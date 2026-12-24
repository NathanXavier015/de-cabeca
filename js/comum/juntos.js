// Quantos jogos dois jogadores fizeram juntos num time, e em que temporadas. Roda no navegador e no Node.
import { lerPresenca, lerSelecao } from './companheiros.js';

const AJUSTE = 1.1; // medido em 1.900 duplas com escalação completa: a conta simples dava 10% a menos
const PARTIDAS_NO_ANO = 38;
const PARTIDAS_NA_SELECAO = 13;
const NADA = { n: null, exato: false, temporadas: [] };

const partidasEmComum = (a, b) => {
  let resto = BigInt(`0x${a}`) & BigInt(`0x${b}`);
  let n = 0;
  for (; resto; resto &= resto - 1n) n++;
  return n;
};
const quantos = (jogos) => (typeof jogos === 'string' ? partidasEmComum(jogos, jogos) : (jogos ?? null));
const estimar = (a, b, partidas) => (a === null || b === null ? null : (AJUSTE * a * b) / Math.max(partidas, a, b));

function noClube(presencas, jogos) {
  const [a, b] = presencas.map(lerPresenca);
  const certas = [];
  const duvidas = [];
  for (const [ano, x] of a) {
    const y = b.get(ano);
    if (y === undefined) continue;
    const [ja, jb] = jogos.map((j) => j?.[ano]);
    if (typeof ja === 'string' && typeof jb === 'string') {
      const n = partidasEmComum(ja, jb);
      if (n) certas.push({ ano, n, exato: true });
    } else {
      const lista = Math.max(x, y) >= 2 && Math.min(x, y) >= 1 ? certas : duvidas;
      lista.push({ ano, n: estimar(quantos(ja), quantos(jb), PARTIDAS_NO_ANO), exato: false });
    }
  }
  const valem = certas.length ? certas : duvidas;
  if (!valem.length) return NADA;
  const temporadas = valem.map((t) => t.ano).sort((x, y) => x - y);
  if (valem.some((t) => t.n === null)) return { ...NADA, temporadas };
  return { n: valem.reduce((soma, t) => soma + t.n, 0), exato: valem.every((t) => t.exato), temporadas };
}

function naSelecao(presencas, jogos) {
  const [a, b] = presencas.map(lerSelecao);
  if (a.de === null || b.de === null) return NADA;
  const temporadas = [];
  for (let ano = Math.max(a.de, b.de); ano <= Math.min(a.ate, b.ate); ano++) temporadas.push(ano);
  const porAno = estimar(jogos[0] ?? null, jogos[1] ?? null, PARTIDAS_NA_SELECAO);
  return { n: temporadas.length && porAno !== null ? temporadas.length * porAno : null, exato: false, temporadas };
}

/**
 * @param {{ base: { jogadores: Object }, jogos: { jogadores: Object }, times: Object }} dados  os arquivos de dados/carreiras
 * @returns {(a: string, b: string, time: string) => { n: number|null, exato: boolean, temporadas: number[] }}
 *   n null = não dá para estimar (ou nunca entraram na mesma partida, e aí também não há temporadas)
 */
export function criarJuntos({ base, jogos, times }) {
  return (a, b, time) => {
    const presencas = [a, b].map((q) => base.jogadores[q]?.p[time]);
    if (!presencas[0] || !presencas[1]) return NADA;
    const contar = times[time].selecao ? naSelecao : noClube;
    return contar(presencas, [a, b].map((q) => jogos.jogadores[q]?.[time]));
  };
}
