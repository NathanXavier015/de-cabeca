// Cliente da ESPN: pausa entre pedidos, limite de 30 s por requisição e até 6 tentativas (espera crescente) em falhas temporárias.
const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const BASE_ATLETAS = 'https://sports.core.api.espn.com/v2/sports/soccer/athletes';
const BASE_LIGAS = 'https://sports.core.api.espn.com/v2/sports/soccer/leagues';
const BASE_TABELAS = 'https://site.api.espn.com/apis/v2/sports/soccer';

// A API central lista endereços ("…/teams/83?lang=en"); interessa só o id.
const finaisDosEnderecos = (r, tipo) => (r?.items ?? []).map((i) => new RegExp(`/${tipo}/(\\d+)`).exec(i.$ref)?.[1]).filter(Boolean);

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

  // O placar anual é pedido por vários clubes e anos na mesma execução: guarda a promessa (inclusive a falha) por liga e ano.
  const placares = new Map();
  const placar = (liga, ano) => {
    const chave = `${liga} ${ano}`;
    if (!placares.has(chave)) {
      placares.set(chave, pedir(`${BASE}/${liga}/scoreboard?dates=${ano}&limit=1000`, { aceitar404: true }).then((r) => r ?? { events: [] }));
    }
    return placares.get(chave);
  };

  return {
    agenda: (liga, idTime, temporada) => pedir(`${BASE}/${liga}/teams/${idTime}/schedule?season=${temporada}`),
    placar,
    atleta: (id) => pedir(`${BASE_ATLETAS}/${encodeURIComponent(id)}?lang=pt`, { aceitar404: true }),
    temporadas: async (liga) => finaisDosEnderecos(await pedir(`${BASE_LIGAS}/${liga}/seasons?limit=200`), 'seasons').map(Number).sort((a, b) => a - b),
    timesDaTemporada: async (liga, ano) => finaisDosEnderecos(await pedir(`${BASE_LIGAS}/${liga}/seasons/${ano}/teams?limit=200`, { aceitar404: true }), 'teams'),
    elenco: async (liga, idTime, ano) => {
      const r = await pedir(`${BASE}/${liga}/teams/${idTime}/roster?season=${ano}`, { aceitar404: true });
      return { nome: r?.team?.displayName ?? null, atletas: r?.athletes ?? [] };
    },
    // Classificação da temporada (o campeão do Brasileirão sai daqui); 404 vira null.
    tabela: (liga, ano) => pedir(`${BASE_TABELAS}/${liga}/standings?season=${ano}`, { aceitar404: true }),
    resumo: (liga, idEvento) => pedir(`${BASE}/${liga}/summary?event=${idEvento}`, { aceitar404: true }),
  };
}
