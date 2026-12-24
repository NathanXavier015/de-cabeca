// Recorde pessoal por clube e período, guardado no localStorage. Sem armazenamento (modo privado, cota cheia,
// dado corrompido), o jogo segue sem recorde. Roda no navegador (sem APIs exclusivas do Node).

const CHAVE = 'decabeca:recordes';

// Em alguns navegadores, só ler `localStorage` já lança (SecurityError).
export function localStoragePadrao() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Melhor: mais acertos; com o mesmo placar, menos tempo. */
const melhorQue = (a, b) => a.acertos > b.acertos || (a.acertos === b.acertos && a.tempoMs < b.tempoMs);

/**
 * @param {Storage|undefined} armazenamento
 * @param {() => string} hoje  Data de hoje em 'AAAA-MM-DD'
 */
export function criarRecordes(armazenamento = localStoragePadrao(), hoje = () => new Date().toISOString().slice(0, 10)) {
  const chaveDe = (sigla, de, ate) => `${sigla}:${de}-${ate}`;

  // null quando não há armazenamento usável; {} quando há, mas sem recorde (ou com dado corrompido).
  function lerTodos() {
    if (!armazenamento) return null;
    let texto;
    try {
      texto = armazenamento.getItem(CHAVE);
    } catch {
      return null;
    }
    if (texto == null) return {};
    try {
      const dados = JSON.parse(texto);
      return dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {};
    } catch {
      return {};
    }
  }

  // Recorde guardado -> { acertos, total, tempoMs, data }, ou null se faltar ou estiver estragado.
  const limpar = (r) => (r && typeof r === 'object' && Number.isFinite(r.acertos) && Number.isFinite(r.total) && Number.isFinite(r.tempoMs)
    ? { acertos: r.acertos, total: r.total, tempoMs: r.tempoMs, data: r.data ?? null } : null);

  function ler(sigla, de, ate) {
    return limpar(lerTodos()?.[chaveDe(sigla, de, ate)]);
  }

  function registrar(resultado) {
    const todos = lerTodos();
    if (!todos) return { novo: false, anterior: null };
    const chave = chaveDe(resultado.sigla, resultado.de, resultado.ate);
    const anterior = limpar(todos[chave]);
    if (anterior && !melhorQue(resultado, anterior)) return { novo: false, anterior };
    todos[chave] = { acertos: resultado.acertos, total: resultado.total, tempoMs: resultado.tempoMs, data: hoje() };
    try {
      armazenamento.setItem(CHAVE, JSON.stringify(todos));
    } catch {
      return { novo: false, anterior: null };
    }
    return { novo: true, anterior };
  }

  return { ler, registrar };
}
