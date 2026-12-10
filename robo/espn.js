// Cliente da ESPN: pausa entre pedidos e novas tentativas em falhas temporárias.
const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

export function criarCliente({
  buscar = fetch,
  pausaMs = 150,
  tentativas = 3,
  esperar = (ms) => new Promise((r) => setTimeout(r, ms)),
} = {}) {
  async function pedir(url, { aceitar404 = false } = {}) {
    let falha;
    for (let k = 1; k <= tentativas; k++) {
      if (pausaMs > 0) await esperar(pausaMs);
      let status = null;
      try {
        const r = await buscar(url);
        status = r.status;
        if (r.ok) return await r.json();
        if (status === 404 && aceitar404) return null;
        falha = status;
        if (status !== 429 && status < 500) break;
      } catch (e) {
        falha = e.message;
      }
      if (k < tentativas) await esperar(1000 * k);
    }
    throw new Error(`ESPN falhou: ${falha} ${url}`);
  }

  return {
    agenda: (liga, idTime, temporada) => pedir(`${BASE}/${liga}/teams/${idTime}/schedule?season=${temporada}`),
    resumo: (liga, idEvento) => pedir(`${BASE}/${liga}/summary?event=${idEvento}`, { aceitar404: true }),
  };
}
