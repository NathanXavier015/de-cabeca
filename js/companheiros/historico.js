// O que a pessoa já jogou, guardado no navegador. Sem armazenamento, ou com ele estragado, vale a memória da página.
import { localStoragePadrao } from '../comum/armazenamento.js';
import { dataValida, somarDias } from './dias.js';

export const CHAVE_DO_DIA = 'decabeca:companheiros';
export const CHAVE_DOS_CRIADOS = 'decabeca:companheiros:criados';

const objeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const registroValido = (r) => objeto(r) && typeof r.resposta === 'string'
  && Array.isArray(r.lances) && r.lances.every((l) => l === null || typeof l === 'string')
  && (r.resultado === null || (objeto(r.resultado) && typeof r.resultado.acertou === 'boolean'));

/**
 * Registros por chave: a data, no desafio diário; o código, nos criados.
 * Registro: { resposta, lances, resultado: Resultado|null, noDia: boolean, pistas?: number }  pistas: quantas o desafio tinha
 */
export function criarHistorico(armazenamento = localStoragePadrao(), chaveGeral = CHAVE_DO_DIA) {
  let memoria = {};

  // Lê sempre do armazenamento: outra aba pode ter guardado algo.
  function todos() {
    try {
      const dados = JSON.parse(armazenamento.getItem(chaveGeral) ?? '{}');
      return { ...memoria, ...(objeto(dados) ? Object.fromEntries(Object.entries(dados).filter(([, r]) => registroValido(r))) : {}) };
    } catch {
      return { ...memoria };
    }
  }

  return {
    todos,
    ler: (chave) => todos()[chave] ?? null,
    guardar(chave, registro) {
      const novos = { ...todos(), [chave]: registro };
      try {
        armazenamento.setItem(chaveGeral, JSON.stringify(novos));
        memoria = {};
      } catch {
        memoria = novos;
      }
    },
  };
}

/** O desafio como estava quando a pessoa começou: `acrescentada` é o time da pista que um dia já publicado ganhou depois. */
export function comoComecou(desafio, registro) {
  if (!desafio.acrescentada || registro?.resposta !== desafio.resposta.id) return desafio;
  const antes = desafio.pistas.filter((p) => p.idTime !== desafio.acrescentada);
  return (registro.pistas ?? antes.length) === antes.length ? { ...desafio, pistas: antes } : desafio;
}

/** Sequência atual, melhor sequência e em que pista costuma acertar. A sequência só conta desafio jogado no próprio dia. */
export function resumir(registros, hoje) {
  const noDia = (data) => registros[data]?.noDia && registros[data].resultado?.acertou;
  const tamanho = (data) => { let n = 0; for (let d = data; noDia(d); d = somarDias(d, -1)) n++; return n; };
  const porPista = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let [ajuda, erros, melhor] = [0, 0, 0];
  for (const [data, { resultado }] of Object.entries(registros)) {
    if (!resultado || !dataValida(data)) continue;
    if (!resultado.acertou) erros++;
    else if (resultado.pista in porPista) porPista[resultado.pista]++;
    else ajuda++;
    melhor = Math.max(melhor, tamanho(data));
  }
  return { sequencia: tamanho(registros[hoje]?.resultado ? hoje : somarDias(hoje, -1)), melhor, porPista, ajuda, erros };
}
