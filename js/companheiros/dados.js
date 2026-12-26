// Leitura dos arquivos de dados/companheiros/.
import { desembaralhar } from '../comum/embaralho.js';
import { pastaDoCredito } from './fotos.js';

const BASE = '../dados/companheiros/';

async function ler(url, buscar) {
  const resposta = await buscar(url);
  if (!resposta.ok) throw new Error('dados indisponíveis');
  return resposta.json();
}

/** @returns {Promise<{ primeiro: string, ultimo: string }>} */
export const carregarIndice = (buscar = fetch, base = BASE) => ler(`${base}indice.json`, buscar);

export const carregarNomes = async (buscar = fetch, base = BASE) => (await ler(`${base}nomes.json`, buscar)).jogadores;

/** Os times que têm imagem em img/times/. Sem a lista, o jogo segue só com os nomes. */
export const carregarEscudos = (buscar = fetch, base = BASE) => ler(`${base}escudos.json`, buscar).catch(() => []);

/** A foto de cada um que dá para chutar: { Q: código } (ver fotos.js). Sem a lista, aparecem silhuetas. */
export const carregarFotos = (buscar = fetch, base = BASE) => ler(`${base}fotos.json`, buscar).catch(() => ({}));

/** De quem é a foto do jogador e com que licença; null = só a página dela no Commons diz. */
export async function carregarCredito(id, buscar = fetch, base = BASE) {
  const creditos = await ler(`${base}creditos/${pastaDoCredito(id)}.json`, buscar).catch(() => ({}));
  const [autor, licenca] = creditos[id] ?? [null, null];
  return { autor, licenca };
}

/** O desafio de um dia: { n, data, resposta, pistas } */
export const carregarDia = async (data, buscar = fetch, base = BASE) => desembaralhar((await ler(`${base}dias/${data}.json`, buscar)).d);

/** Os times de cada jogador da pool: { Q: [time] }. Só a tela de criar precisa. */
export const carregarCarreiras = (buscar = fetch, base = BASE) => ler(`${base}carreiras.json`, buscar);

/** Os arquivos dos times pedidos, por id. Time que saiu da base (404) fica de fora. */
export async function carregarTimes(ids, buscar = fetch, base = BASE) {
  const pares = await Promise.all([...new Set(ids)].map(async (id) => {
    const resposta = await buscar(`${base}times/${id}.json`);
    if (resposta.status === 404) return null;
    if (!resposta.ok) throw new Error('dados indisponíveis');
    return [id, await resposta.json()];
  }));
  return new Map(pares.filter(Boolean));
}
