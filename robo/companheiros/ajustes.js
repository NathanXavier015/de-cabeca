// Ajustes manuais do desafio diário (dados/companheiros/ajustes.csv).
import { dataValida } from '../../js/companheiros/dias.js';

const CABECALHO = 'acao;data;jogador;motivo';

/** @returns {{ marcar: Map<string, string>, trocar: Map<string, Set<string>> }}  data -> jogador(es) */
export function lerAjustes(texto) {
  const ajustes = { marcar: new Map(), trocar: new Map() };
  texto.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((bruta, k) => {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#') || linha === CABECALHO) return;
    const [acao, data, jogador] = linha.split(';').map((p) => p.trim());
    if (!(acao in ajustes) || !dataValida(data) || !/^Q\d+$/.test(jogador ?? '')) throw new Error(`ajustes.csv, linha ${k + 1} inválida: ${linha}`);
    if (acao === 'marcar') ajustes.marcar.set(data, jogador);
    else ajustes.trocar.set(data, (ajustes.trocar.get(data) ?? new Set()).add(jogador));
  });
  return ajustes;
}
