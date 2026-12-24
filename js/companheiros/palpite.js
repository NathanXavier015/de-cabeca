// O chute foi condizente? Cruza quem foi chutado com as pistas abertas naquela hora. Roda no navegador e no Node.
//
// Marca de cada pista: 'sim' (jogaram juntos), 'nao' (nunca) ou 'talvez' (no mesmo time, na mesma
// época, sem a base confirmar; vale também para dois goleiros, que nunca estão em campo ao mesmo tempo).
import { mesmaEpoca } from '../comum/companheiros.js';
import { juntosNoTime, separados } from './criacao.js';

const PRESENCA = 2;
const NOMES_NA_FRASE = 3;

/** Quantas pistas estavam abertas no lance de número `k` (o primeiro é 0). */
export const abertasNoLance = (k, total, modo) => (modo === 'todas' ? total : Math.min(total, k + 1));

/**
 * @param {Object[]} times  os times do chute, cada um com o seu id
 * @returns {{ v: 'sim'|'talvez'|'nao', idTime?: string, time?: string }}
 */
export function cruzar(chute, pista, times) {
  const comuns = times.filter((t) => t.jogadores[chute] && t.jogadores[pista]);
  const certo = comuns.find((t) => juntosNoTime(chute, pista, t));
  if (certo) return { v: 'sim', idTime: certo.id, time: certo.nome };
  const naDuvida = comuns.some((t) => !separados(chute, pista, t) && mesmaEpoca(t.jogadores[chute][PRESENCA], t.jogadores[pista][PRESENCA]));
  return { v: naDuvida ? 'talvez' : 'nao' };
}

/**
 * Baixa só os times que o chute e as pistas têm em comum, uma vez cada.
 * @param {{ carreiras: () => Promise<Object>, times: (ids: string[]) => Promise<Map<string, Object>> }} dados
 * @returns {(chute: string, pistas: { id: string }[]) => Promise<Object[]|null>}  uma marca por pista; null = sem os dados
 */
export function criarAvaliador({ carreiras, times }) {
  let lista = null;
  const guardados = new Map();
  const pedirTimes = async (ids) => {
    const faltam = ids.filter((id) => !guardados.has(id));
    if (faltam.length) for (const [id, t] of await times(faltam)) guardados.set(id, { id, ...t });
    return ids.map((id) => guardados.get(id)).filter(Boolean);
  };
  return async (chute, pistas) => {
    try {
      const todas = await (lista ??= carreiras());
      const doChute = todas[chute] ?? [];
      const interessam = doChute.filter((t) => pistas.some((p) => !todas[p.id] || todas[p.id].includes(t)));
      const abertos = await pedirTimes(interessam);
      return pistas.map((p) => cruzar(chute, p.id, abertos));
    } catch {
      lista = null; // na próxima, tenta de novo
      return null;
    }
  };
}

/** As marcas de cada chute errado, contra as pistas que estavam abertas quando ele foi feito. @returns {Promise<Map<string, Object[]|null>>} */
export async function avaliarLances({ lances, desafio, modo }, avaliar) {
  const { resposta, pistas } = desafio;
  const pares = lances.map((id, k) => [id, pistas.slice(0, abertasNoLance(k, pistas.length, modo))]).filter(([id]) => id !== null && id !== resposta.id);
  return new Map(await Promise.all(pares.map(async ([id, abertas]) => [id, await avaliar(id, abertas)])));
}

const contar = (marcas) => Object.fromEntries(['sim', 'talvez', 'nao'].map((v) => [v, marcas.filter((m) => m.v === v).length]));

/** @returns {'bom'|'parte'|'nada'|'talvez'|null} */
export function notaDe(marcas) {
  if (!marcas) return null;
  const { sim, talvez, nao } = contar(marcas);
  if (!nao) return sim ? 'bom' : 'talvez';
  return sim || talvez ? 'parte' : 'nada';
}

/** O veredito curto, para a lista de chutes. */
export function resumoDaNota(marcas) {
  if (!marcas) return '';
  const { sim, talvez } = contar(marcas);
  const uma = marcas.length === 1;
  return {
    bom: 'Bom palpite',
    parte: sim ? `Bate com ${sim} de ${marcas.length}` : `Talvez bata com ${talvez} de ${marcas.length}`,
    nada: uma ? 'Nunca jogou com ele' : 'Nunca jogou com nenhum deles',
    talvez: `Talvez tenha jogado com ${uma ? 'ele' : 'eles'}`,
  }[notaDe(marcas)];
}

/** A frase completa, para o recado logo depois do chute. @param {string[]} pistas  os nomes; as fechadas, depois das abertas, não contam */
export function fraseDoPalpite(nome, pistas, marcas) {
  if (!marcas) return `${nome} não é ele.`;
  const quais = (v) => pistas.filter((_, k) => marcas[k]?.v === v);
  const [sim, talvez, nao] = [quais('sim'), quais('talvez'), quais('nao')];
  const poucas = marcas.length <= NOMES_NA_FRASE;
  const negar = nao.length > 2 ? 'nunca jogou com nenhum deles' : `nunca jogou com ${nao.join(' nem com ')}`;
  switch (notaDe(marcas)) {
    case 'bom': return `Bom palpite! ${nome} jogou com ${sim.length > 2 && !talvez.length ? 'todos eles' : listar(sim)}, mas não é ele.`;
    case 'talvez': return `${nome} não é ele, mas talvez tenha jogado com ${talvez.length === 1 ? talvez[0] : 'eles'}.`;
    case 'nada': return `${nome} não é ele: ${negar}.`;
    default:
      if (!poucas) return `${nome} não é ele: ${sim.length ? 'bate' : 'talvez bata'} com ${sim.length || talvez.length} das ${marcas.length} pistas.`;
      return `${nome} não é ele: ${sim.length ? `jogou com ${listar(sim)}, mas nunca com ${nao.join(' nem com ')}` : negar}.`;
  }
}

const listar = (nomes) => (nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0]);
