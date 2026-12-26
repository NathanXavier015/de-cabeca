// Leitura dos arquivos de dados/mix/.
import { desembaralhar } from '../comum/embaralho.js';
import { lerAreas } from './areas.js';
import { decodificar } from './grade.js';

const BASE = '../dados/mix/';

async function ler(url, buscar) {
  const resposta = await buscar(url);
  if (!resposta.ok) throw new Error('dados indisponíveis');
  return resposta.json();
}

/** @returns {Promise<{ primeiro: string, ultimo: string }>} */
export const carregarIndice = (buscar = fetch, base = BASE) => ler(`${base}indice.json`, buscar);

/** O que dá para chutar, por fama. @returns {Promise<{ clubes: [string, string, string[]][], selecoes: [string, string, string[]][] }>} */
export const carregarTimes = (buscar = fetch, base = BASE) => ler(`${base}times.json`, buscar);

/** Os times que têm escudo pequeno em img/times/. Sem a lista, o jogo segue só com os nomes. */
export const carregarEscudosPequenos = (buscar = fetch, base = '../dados/companheiros/') => ler(`${base}escudos.json`, buscar).catch(() => []);

/** O mix de um dia. @returns {Promise<{ n: number, tipo: 'clubes'|'selecoes', imagem: string, times: Object[], valores: Uint8Array, l: number, a: number }>} */
export async function carregarDia(data, buscar = fetch, base = BASE) {
  const { n, tipo, imagem, d } = await ler(`${base}dias/${data}.json`, buscar);
  const { times, grade } = desembaralhar(d);
  return { n, tipo, imagem, times, valores: decodificar(grade), l: grade.l, a: grade.a };
}

/** Os escudos oferecidos na tela de criar, por fama. @returns {Promise<string[]>} */
export const carregarParaCriar = (buscar = fetch, base = BASE) => ler(`${base}criar.json`, buscar);

/** As ligas e os elementos dos escudos oferecidos, para filtros.js. Sem eles, a tela segue só com a busca. */
export const carregarFiltros = (buscar = fetch, base = BASE) => ler(`${base}filtros.json`, buscar).catch(() => null);

/** O mapa de áreas de um escudo. @returns {Promise<import('./areas.js').Areas>} */
export const carregarAreas = async (escudo, buscar = fetch, base = BASE) => lerAreas(await ler(`${base}areas/${escudo}.json`, buscar));
