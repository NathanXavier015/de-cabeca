// Ajustes manuais da base de carreiras (dados/carreiras/excecoes.csv).
const CABECALHO = 'acao;jogador;valor;motivo';

export function lerExcecoes(texto) {
  const e = { incluir: new Set(), excluir: new Set(), ignorar: new Set(), nomes: new Map(), apelidos: new Map(), times: new Map(), separados: [] };
  texto.replace(/^﻿/, '').split(/\r?\n/).forEach((bruta, k) => {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#') || linha === CABECALHO) return;
    const [acao, jogador, valor = ''] = linha.split(';').map((p) => p.trim());
    if (acao === 'incluir' && jogador) e.incluir.add(jogador);
    else if (acao === 'excluir' && jogador) e.excluir.add(jogador);
    else if (acao === 'ignorar' && jogador) e.ignorar.add(jogador);
    else if (acao === 'renomear' && jogador && valor) e.nomes.set(jogador, valor);
    else if (acao === 'apelido' && jogador && valor) e.apelidos.set(jogador, valor);
    else if (acao === 'juntar' && jogador && valor) e.times.set(jogador, valor);
    else if (acao === 'separar' && jogador && valor) e.separados.push(`${jogador}|${valor}`);
    else throw new Error(`excecoes.csv, linha ${k + 1} inválida: ${linha}`);
  });
  return e;
}
