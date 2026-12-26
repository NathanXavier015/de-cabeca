// O que a pessoa já jogou, guardado no navegador. Sem armazenamento, ou com ele estragado, vale a memória da página.
import { localStoragePadrao } from './armazenamento.js';

export const objeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/**
 * Registros por chave (a data ou o código do desafio), num item só do armazenamento.
 * @param {Storage|undefined} armazenamento
 * @param {string} chaveGeral
 * @param {(registro: any) => boolean} registroValido  o que não passar é ignorado
 */
export function criarHistorico(armazenamento = localStoragePadrao(), chaveGeral, registroValido) {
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
