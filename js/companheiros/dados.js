// Leitura dos arquivos de dados/companheiros/.
import { desembaralhar } from './embaralho.js';

const BASE = '../dados/companheiros/';

async function ler(url, buscar) {
  const resposta = await buscar(url);
  if (!resposta.ok) throw new Error('dados indisponíveis');
  return resposta.json();
}

/** @returns {Promise<{ primeiro: string, ultimo: string }>} */
export const carregarIndice = (buscar = fetch, base = BASE) => ler(`${base}indice.json`, buscar);

export const carregarNomes = async (buscar = fetch, base = BASE) => (await ler(`${base}nomes.json`, buscar)).jogadores;

/** O desafio de um dia: { n, data, resposta, pistas } */
export const carregarDia = async (data, buscar = fetch, base = BASE) => desembaralhar((await ler(`${base}dias/${data}.json`, buscar)).d);
