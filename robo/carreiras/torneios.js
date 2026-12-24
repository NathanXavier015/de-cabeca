// Nome das competições de seleções. A mesma edição pode chegar pelo Wikidata (Q47735) e pela ESPN (fifa.world-2002).
export const COMPETICOES = { Q19317: 'Copa do Mundo', Q260858: 'Eurocopa', Q178750: 'Copa América', Q171789: 'Copa das Confederações', Q83145: 'Copa Africana', Q157894: 'Copa da Ásia', Q189327: 'Copa Ouro', Q159821: 'Olimpíada' };
const NA_ESPN = { 'fifa.world': 'Copa do Mundo', 'uefa.euro': 'Eurocopa', 'conmebol.america': 'Copa América', 'fifa.confederations': 'Copa das Confederações', 'caf.nations': 'Copa Africana', 'afc.asian.cup': 'Copa da Ásia', 'concacaf.gold': 'Copa Ouro' };
const ANO_CERTO = { 'conmebol.america-2020': 2021 }; // adiada, e a ESPN manteve o ano original

/**
 * @param {string} codigo  como aparece na presença: 'Q47735' ou 'fifa.world-2006'
 * @param {Map<string, { torneio: string, ano: number }>} edicoes  wikidata.edicoes()
 * @returns {string|null}
 */
export function nomeDoTorneio(codigo, edicoes) {
  const [, slug, ano] = /^(.+)-(\d{4})$/.exec(codigo) ?? [];
  if (slug) return NA_ESPN[slug] ? `${NA_ESPN[slug]} ${ANO_CERTO[codigo] ?? ano}` : null;
  const edicao = edicoes.get(codigo);
  return edicao && COMPETICOES[edicao.torneio] ? `${COMPETICOES[edicao.torneio]} ${edicao.ano}` : null;
}
