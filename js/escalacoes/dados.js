// Leitura dos dados publicados em dados/ (índice e um arquivo por clube).

/** Busca um JSON; resposta sem ok vira Error('dados indisponíveis'). */
async function buscarJson(url, buscar) {
  const resposta = await buscar(url);
  if (!resposta.ok) throw new Error('dados indisponíveis');
  return resposta.json();
}

/** @returns {Promise<Object>} dados/indice.json (Indice) */
export function carregarIndice(buscar = fetch, base = '../dados/') {
  return buscarJson(`${base}indice.json`, buscar);
}

// Clubes já pedidos, por endereço. Uma falha sai do cache, para a próxima tentativa buscar de novo.
const clubes = new Map();

/** @returns {Promise<Object>} dados/clubes/<SIGLA>.json (ClubeDados), guardado na memória */
export function carregarClube(sigla, buscar = fetch, base = '../dados/') {
  const url = `${base}clubes/${sigla}.json`;
  if (!clubes.has(url)) {
    const pedido = buscarJson(url, buscar);
    clubes.set(url, pedido);
    pedido.catch(() => clubes.delete(url));
  }
  return clubes.get(url);
}
