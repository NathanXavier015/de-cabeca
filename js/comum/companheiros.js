// Quem jogou com quem: a regra que o robô de carreiras e o site compartilham.
// Roda no navegador e no Node (sem APIs exclusivas do Node).
//
// Presença num clube: temporadas separadas por vírgula, "2003-2007" (inteira), "2010*" (parte da temporada) e "2009?"
// (pode ter sido essa ou a vizinha). Numa seleção: "s1999-2013:Q47735,Q37285" (anos em campo e torneios disputados).

const INTEIRA = 2;
const PARCIAL = 1;
const DUVIDA = 0.5;
const ANOS_EM_COMUM_NA_SELECAO = 3;

/** @returns {Map<number, number>} temporada -> 2 (inteira), 1 (parcial) ou 0.5 (dúvida) */
export function lerPresenca(texto) {
  const mapa = new Map();
  for (const parte of texto.split(',')) {
    const m = /^(\d{4})(?:-(\d{4}))?([*?]?)$/.exec(parte);
    if (!m) continue;
    const peso = m[3] === '*' ? PARCIAL : m[3] === '?' ? DUVIDA : INTEIRA;
    for (let ano = Number(m[1]); ano <= Number(m[2] ?? m[1]); ano++) mapa.set(ano, peso);
  }
  return mapa;
}

const ehSelecao = (texto) => texto.startsWith('s');

export function lerSelecao(texto) {
  const m = /^s(?:(\d{4})-(\d{4}))?:(.*)$/.exec(texto);
  return {
    de: m?.[1] ? Number(m[1]) : null,
    ate: m?.[2] ? Number(m[2]) : null,
    torneios: new Set((m?.[3] ?? '').split(',').filter(Boolean)),
  };
}

function conviveramNaSelecao(a, b) {
  for (const t of a.torneios) if (b.torneios.has(t)) return true;
  if (a.de === null || b.de === null) return false;
  return Math.min(a.ate, b.ate) - Math.max(a.de, b.de) + 1 >= ANOS_EM_COMUM_NA_SELECAO;
}

function conviveramNoClube(a, b) {
  let duvidas = 0;
  for (const [ano, x] of a) {
    const y = b.get(ano);
    if (y === undefined || Math.max(x, y) < INTEIRA) continue;
    if (Math.min(x, y) >= PARCIAL) return true;
    duvidas++;
  }
  return duvidas >= 2; // a passagem foi numa das duas temporadas, e o outro esteve em ambas
}

// O mesmo texto se repete em milhares de pares: guarda a leitura.
const lidas = new Map();
function ler(texto) {
  let v = lidas.get(texto);
  if (!v) lidas.set(texto, (v = ehSelecao(texto) ? lerSelecao(texto) : lerPresenca(texto)));
  return v;
}

/** As duas presenças (no mesmo time) coincidem? */
export function conviveram(textoA, textoB) {
  if (ehSelecao(textoA) !== ehSelecao(textoB)) return false;
  return ehSelecao(textoA) ? conviveramNaSelecao(ler(textoA), ler(textoB)) : conviveramNoClube(ler(textoA), ler(textoB));
}

/** Estiveram no time em alguma temporada em comum, mesmo que a regra não garanta que jogaram juntos? Na seleção, sem os anos, pode ser. */
export function mesmaEpoca(textoA, textoB) {
  const [a, b] = [ler(textoA), ler(textoB)];
  if (!ehSelecao(textoA)) return [...a.keys()].some((ano) => b.has(ano));
  return a.de === null || b.de === null || Math.min(a.ate, b.ate) >= Math.max(a.de, b.de);
}

/** time -> ids de quem tem presença nele */
export function criarElencos(jogadores) {
  const elencos = new Map();
  for (const [id, j] of Object.entries(jogadores)) {
    for (const time of Object.keys(j.p)) {
      const ids = elencos.get(time);
      if (ids) ids.push(id);
      else elencos.set(time, [id]);
    }
  }
  return elencos;
}

/**
 * Companheiros de um jogador, por time (só times com algum), do mais famoso ao menos famoso.
 * @param {string} id
 * @param {{ jogadores: Object, separados?: string[] }} base  dados/carreiras/jogadores.json
 * @param {Map<string, string[]>} [elencos]  criarElencos(base.jogadores), para não refazer a cada consulta
 * @returns {{ time: string, ids: string[] }[]}
 */
export function companheirosDe(id, base, elencos = criarElencos(base.jogadores)) {
  const eu = base.jogadores[id];
  if (!eu) return [];
  const separados = new Set(base.separados ?? []);
  const fama = (x) => base.jogadores[x].f ?? Infinity;
  const porTime = [];
  for (const [time, texto] of Object.entries(eu.p)) {
    const ids = (elencos.get(time) ?? []).filter((x) => x !== id && conviveram(texto, base.jogadores[x].p[time])
      && !separados.has(`${id}|${x}`) && !separados.has(`${x}|${id}`));
    if (ids.length) porTime.push({ time, ids: ids.sort((a, b) => (fama(a) === fama(b) ? a.localeCompare(b) : fama(a) - fama(b))) });
  }
  return porTime;
}

/** Quantos times conseguem, ao mesmo tempo, um representante próprio (ninguém representa dois times). */
export function maximoDePistas(porTime) {
  const dono = new Map(); // pessoa -> posição do time que ela representa
  const tentar = (k, vistos) => {
    for (const id of porTime[k].ids) {
      if (vistos.has(id)) continue;
      vistos.add(id);
      if (!dono.has(id) || tentar(dono.get(id), vistos)) {
        dono.set(id, k);
        return true;
      }
    }
    return false;
  };
  return porTime.filter((_, k) => tentar(k, new Set())).length;
}
