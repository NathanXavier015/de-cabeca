import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarioDe, presencasDoClube, escreverPresenca, presencaNaSelecao } from '../../../robo/carreiras/presenca.js';

const p = (time, ini, fim, extra = {}) => ({ time, ini, fim, mesIni: null, mesFim: null, jogos: 30, ...extra });
const clubes = new Set(['A', 'B', 'C']);
const presenca = (passagens, calendario = 'europa', extra = {}) => escreverPresenca(new Map(
  [...presencasDoClube(passagens, 'A', { calendario, clubes, hoje: 2026, nascimento: 1980, ...extra })].filter(([, v]) => v.peso > 0).map(([s, v]) => [s, v.peso])));

test('calendário: país com ano civil, europeu para o resto; a liga da ESPN manda', () => {
  assert.equal(calendarioDe({ pais: 'Q155' }), 'ano');
  assert.equal(calendarioDe({ pais: 'Q29' }), 'europa');
  assert.equal(calendarioDe({ pais: 'Q155', liga: 'europa' }), 'europa');
  assert.equal(calendarioDe({}), 'europa');
});
test('europeu: a saída no meio do ano fecha a temporada anterior', () => {
  assert.equal(presenca([p('A', 2003, 2008)]), '2003-2007');
  assert.equal(presenca([p('A', 2003, 2008), p('B', 2008, 2010)]), '2003-2007');
});
test('ano civil: no ano da troca de clube fica a dúvida; passagem de um ano só é certa, mas parcial', () => {
  assert.equal(presenca([p('A', 2012, 2014)], 'ano'), '2012-2014');
  assert.equal(presenca([p('A', 2012, 2014), p('B', 2014, 2016)], 'ano'), '2012-2013,2014?');
  assert.equal(presenca([p('B', 2010, 2012), p('A', 2012, 2014)], 'ano'), '2012?,2013-2014');
  assert.equal(presenca([p('A', 2012, 2012), p('B', 2012, 2012)], 'ano'), '2012*');
});
test('empréstimo tira do clube dono a temporada coberta', () => {
  assert.equal(presenca([p('A', 1999, 2005), p('B', 2003, 2004)]), '1999-2002,2004');
  assert.equal(presenca([p('A', 2010, 2015), p('B', 2011, 2013)], 'ano'), '2010,2011?,2014-2015');
  assert.equal(presenca([p('A', 2010, 2013), p('B', 2011, 2011)]), '2010-2011?,2012');
});
test('ano civil: emprestado e de volta no mesmo ano só conta se a conferência o vir em campo (peso 0)', () => {
  const pesos = (...outros) => Object.fromEntries([...presencasDoClube([p('A', 2010, 2013), ...outros], 'A', { calendario: 'ano', clubes, hoje: 2026, nascimento: 1980 })].map(([t, v]) => [t, v.peso]));
  assert.deepEqual(pesos(p('B', 2011, 2011)), { 2010: 2, 2011: 0, 2012: 2, 2013: 2 }, 'empréstimo de um ano só');
  assert.deepEqual(pesos(p('B', 2013, 2013)), { 2010: 2, 2011: 2, 2012: 2, 2013: 0 }, 'emprestado no último ano');
  assert.deepEqual(pesos(p('B', 2011, 2012)), { 2010: 2, 2011: 0.5, 2012: 0, 2013: 2 }, 'na ida, dúvida; na volta, não');
  assert.deepEqual(pesos(p('B', 2010, 2010)), { 2010: 0.5, 2011: 2, 2012: 2, 2013: 2 }, 'no ano da chegada, segue a dúvida');
});
test('quem recebe o empréstimo não perde nada para o clube dono', () => {
  assert.equal(presenca([p('B', 1999, 2005), p('A', 2003, 2004)]), '2003');
  assert.equal(presenca([p('B', 2010, 2015), p('A', 2012, 2012)], 'ano'), '2012');
  assert.equal(presenca([p('B', 2010, 2012), p('A', 2010, 2012, { emprestimo: true })]), '2010-2011');
  assert.equal(presenca([p('B', 2010, 2012, { emprestimo: true }), p('A', 2010, 2012)]), '');
});
test('venda antes do fim do contrato registrado (Riquelme no Barcelona)', () => {
  assert.equal(presenca([p('A', 2002, 2005), p('B', 2003, 2007)]), '2002');
});
test('europeu: um ano só pode ser de qualquer das duas temporadas', () => {
  assert.equal(presenca([p('A', 2009, 2009)]), '2008-2009?');
  assert.equal(presenca([p('A', 2009, 2009, { mesIni: 1, mesFim: 6 })]), '2008*');
  assert.equal(presenca([p('A', 2009, 2009, { mesIni: 7, mesFim: 12 })]), '2009*');
});
test('mês conhecido: chegada em janeiro e saída em dezembro contam em parte', () => {
  assert.equal(presenca([p('A', 2008, 2010, { mesIni: 7, mesFim: 12 })]), '2008-2009,2010*');
  assert.equal(presenca([p('A', 2008, 2010, { mesIni: 1, mesFim: 6 })]), '2007*,2008-2009');
  assert.equal(presenca([p('A', 2012, 2014, { mesFim: 2 })], 'ano'), '2012-2013');
  assert.equal(presenca([p('A', 2012, 2014, { mesFim: 7 }), p('B', 2014, 2016)], 'ano'), '2012-2013,2014*');
  assert.equal(presenca([p('A', 2012, 2014, { mesIni: 8, mesFim: 6 })], 'ano'), '2012*,2013,2014*');
});
test('sem data de saída: vai até o clube seguinte, até hoje se ainda joga, ou só a primeira temporada', () => {
  assert.equal(presenca([p('A', 2003, null), p('B', 2006, 2008)]), '2003-2005');
  assert.equal(presenca([p('A', 2020, null)], 'ano', { nascimento: 1995 }), '2020-2026');
  assert.equal(presenca([p('A', 1998, null)], 'ano', { nascimento: 1970 }), '1998');
  assert.equal(presenca([p('A', 2020, null)], 'ano', { nascimento: null }), '2020');
});
test('zero jogos não conta; número desconhecido segue marcado para a conferência', () => {
  assert.equal(presenca([p('A', 2003, 2005, { jogos: 0 })]), '');
  const m = presencasDoClube([p('A', 2003, 2005, { jogos: null })], 'A', { calendario: 'europa', clubes, hoje: 2026, nascimento: 1980 });
  assert.deepEqual([...m], [[2003, { peso: 2, jogos: null, continua: true }], [2004, { peso: 2, jogos: null, continua: false }]]);
});
test('duas passagens pelo mesmo clube somam', () => {
  assert.equal(presenca([p('A', 2003, 2005), p('B', 2005, 2008), p('A', 2008, 2010)]), '2003-2004,2008-2009');
});
test('categoria de base e datas invertidas são ignoradas', () => {
  assert.equal(presenca([p('A', 2003, 2008), p('A sub-20', 2003, 2005)]), '2003-2007');
  assert.equal(presenca([p('A', 2008, 2003)]), '');
});
test('seleção: anos só com 10 jogos ou mais; torneio sempre, menos com 0 jogos', () => {
  const s = (lista, torneios = []) => presencaNaSelecao(lista, 'A', { torneios, hoje: 2026, nascimento: 1980 });
  assert.equal(s([p('A', 1999, 2013)], ['Q1', 'Q2']), 's1999-2013:Q1,Q2');
  assert.equal(s([p('A', 1999, 2013, { jogos: 4 })], ['Q1']), 's:Q1');
  assert.equal(s([p('A', 1999, 2013, { jogos: 4 })]), '');
  assert.equal(s([p('A', 1999, 2013, { jogos: 0 })], ['Q1']), '');
  assert.equal(s([p('A', 1999, 2001, { jogos: null })], ['Q1']), 's:Q1');
});
test('seleção: quando as duas fichas discordam, valem só os anos em que concordam', () => {
  const zico = (outra) => presencaNaSelecao([p('S', 1976, 1989)], 'S', { hoje: 2026, nascimento: 1953, outrasFichas: [[p('X', 1990, 1999), ...outra]] });
  assert.equal(zico([p('S', 1976, 1986)]), 's1976-1986:', 'a ficha em português conta o jogo de despedida');
  assert.equal(zico([p('S', 1980, null)]), 's1980-1989:', 'sem data de saída, não corta');
  assert.equal(zico([p('S', 1990, 1992)]), 's1976-1989:', 'sem nenhum ano em comum, vale a ficha principal');
  assert.equal(zico([]), 's1976-1989:');
});
