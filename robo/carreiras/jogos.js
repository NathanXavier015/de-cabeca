// Quantos jogos um jogador fez por um time em cada temporada. A partir disso se calcula quantos dois jogadores fizeram
// juntos (js/comum/juntos.js).
import { lerPresenca } from '../../js/comum/companheiros.js';

const LIGA_SOBRE_TOTAL = 0.7; // a ficha em português soma todas as competições; a inglesa, só a liga
const MAXIMO_NA_TEMPORADA = 45;

const comNumero = (passagens, time) => (passagens ?? []).filter((s) => s.time === time && s.jogos !== null && s.ini !== null);
const arredondar = (n) => Math.round(n * 10) / 10;
const mascara = (partidas) => partidas.reduce((m, n) => m | (1n << BigInt(n)), 0n).toString(16);

/**
 * Temporada -> jogos. Número: estimativa. Texto: as partidas em que ele entrou em campo, em hexadecimal, um bit para cada
 * partida do clube naquele ano (dois jogadores se comparam bit a bit). Temporada sem nenhuma fonte fica de fora.
 * @param {{ q: string, time: string, presenca: string, fichas: { en: Object[], pt: Object[], wikidata: Object[] },
 *   brasileiro: boolean, provas: { jogosDe: Map, emCampo: Map, reais: Set }, hoje: number }} o
 */
export function jogosNoClube({ q, time, presenca, fichas, brasileiro, provas, hoje }) {
  const lados = [[fichas.en, 1], [fichas.pt, LIGA_SOBRE_TOTAL]];
  if (brasileiro) lados.reverse();
  lados.push([fichas.wikidata, 1]);
  const [passagens, fator] = lados.map(([lista, f]) => [comNumero(lista, time), f]).find(([lista]) => lista.length) ?? [[], 1];
  const presencas = lerPresenca(presenca);
  const fim = (s) => s.fim ?? hoje;

  function daFicha(ano) {
    const s = passagens.find((x) => x.ini <= ano && fim(x) >= ano) ?? passagens.find((x) => x.ini <= ano + 1 && fim(x) >= ano);
    if (!s) return null;
    let pesos = 0;
    for (const [a, peso] of presencas) if (a >= s.ini - 1 && a <= fim(s)) pesos += peso;
    return Math.min(MAXIMO_NA_TEMPORADA, (s.jogos * fator * presencas.get(ano)) / pesos);
  }

  const saida = {};
  for (const ano of presencas.keys()) {
    const chave = `${q} ${time} ${ano}`;
    const emCampo = provas.reais.has(`${time} ${ano}`) ? provas.emCampo.get(chave) : null;
    const jogos = provas.jogosDe.get(chave) || daFicha(ano);
    if (emCampo) saida[ano] = mascara(emCampo.partidas);
    else if (jogos !== null) saida[ano] = arredondar(jogos);
  }
  return saida;
}

/** Média de jogos por ano na seleção, ou null se ninguém informa. */
export function jogosPorAnoNaSelecao({ time, fichas, hoje }) {
  const minhas = [fichas.en, fichas.pt, fichas.wikidata].map((l) => comNumero(l, time)).find((l) => l.length);
  if (!minhas) return null;
  const de = Math.min(...minhas.map((s) => s.ini));
  const ate = Math.max(...minhas.map((s) => s.fim ?? hoje));
  return arredondar(minhas.reduce((soma, s) => soma + s.jogos, 0) / (ate - de + 1));
}
