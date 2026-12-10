// Correções de ids da ESPN (dados/correcoes-ids.csv): a ESPN às vezes dá dois ids ao mesmo
// jogador (fusão: id_origem -> id principal) ou um id a dois jogadores (separação:
// id_origem -> id novo, como "113878-FLA"). ano "*" vale para todas as temporadas do clube.
const CABECALHO = 'sigla;ano;id_origem;id_destino';

export function lerCorrecoes(texto) {
  const correcoes = [];
  for (const bruta of texto.replace(/^﻿/, '').split(/\r?\n/)) {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#') || linha === CABECALHO) continue;
    const partes = linha.split(';').map((p) => p.trim());
    if (partes.length !== 4 || partes.some((p) => !p)) continue;
    const [sigla, ano, origem, destino] = partes;
    if (ano !== '*' && !/^\d{4}$/.test(ano)) continue;
    correcoes.push({ sigla, ano: ano === '*' ? '*' : Number(ano), origem, destino });
  }
  return correcoes;
}

// Devolve uma cópia dos brutos com os ids reescritos (o jogador reescrito guarda o id antigo em "origem"). Numa partida em que origem e destino
// aparecem juntos (ou duas origens do mesmo destino), nada é reescrito: são jogadores diferentes.
export function aplicarCorrecoes(sigla, ano, brutos, correcoes = []) {
  const troca = new Map();
  for (const c of correcoes) if (c.sigla === sigla && (c.ano === '*' || c.ano === ano)) troca.set(c.origem, c.destino);
  if (troca.size === 0) return brutos;
  const partidas = {};
  let mudou = false;
  for (const [chave, p] of Object.entries(brutos.partidas)) {
    // Um id só é reescrito se o destino não colide com outro jogador da mesma partida.
    const usos = new Map();
    for (const j of p.jogadores) {
      for (const alvo of new Set([j.id, troca.get(j.id) ?? j.id])) usos.set(alvo, (usos.get(alvo) ?? 0) + 1);
    }
    const novoId = (id) => (troca.has(id) && usos.get(troca.get(id)) === 1 ? troca.get(id) : id);
    if (!p.jogadores.some((j) => novoId(j.id) !== j.id)) {
      partidas[chave] = p;
      continue;
    }
    mudou = true;
    partidas[chave] = { ...p, jogadores: p.jogadores.map((j) => (novoId(j.id) === j.id ? j : { ...j, id: novoId(j.id), origem: j.id })) };
  }
  return mudou ? { ...brutos, partidas } : brutos;
}

// Ids criados por separação (com hífen) não existem na ESPN nem no Wikidata.
export const idSeparado = (id) => String(id).includes('-');
