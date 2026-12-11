// Cliente da ESPN: pausa entre pedidos, limite de 30 s por requisição e até 6 tentativas (espera crescente) em falhas temporárias.
const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

export function criarCliente({
  buscar = fetch,
  pausaMs = 150,
  tentativas = 6,
  esperasMs = [2000, 5000, 15000, 30000, 30000],
  timeoutMs = 30000,
  esperar = (ms) => new Promise((r) => setTimeout(r, ms)),
} = {}) {
  async function pedir(url, { aceitar404 = false } = {}) {
    let falha;
    for (let k = 1; k <= tentativas; k++) {
      if (pausaMs > 0) await esperar(pausaMs);
      let status = null;
      try {
        const r = await buscar(url, { signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': 'robo-escalacoes/1.0' } });
        status = r.status;
        if (r.ok) return await r.json();
        if (status === 404 && aceitar404) return null;
        falha = status;
        if (status !== 429 && status < 500) break;
      } catch (e) {
        falha = e.message;
      }
      if (k < tentativas) await esperar(esperasMs[Math.min(k, esperasMs.length) - 1]);
    }
    throw new Error(`ESPN falhou: ${falha} ${url}`);
  }

  return {
    agenda: (liga, idTime, temporada) => pedir(`${BASE}/${liga}/teams/${idTime}/schedule?season=${temporada}`),
    placar: async (liga, ano) => (await pedir(`${BASE}/${liga}/scoreboard?dates=${ano}&limit=1000`, { aceitar404: true })) ?? { events: [] },
    resumo: (liga, idEvento) => pedir(`${BASE}/${liga}/summary?event=${idEvento}`, { aceitar404: true }),
  };
}
