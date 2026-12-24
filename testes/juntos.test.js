import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarJuntos } from '../js/comum/juntos.js';

// Dois jogadores, A e B, num time só. Clube: presença e jogos por temporada. Seleção: presença e média de jogos por ano.
const par = (presencas, jogos, selecao = false) => criarJuntos({
  base: { jogadores: { A: { p: { T: presencas[0] } }, B: { p: { T: presencas[1] } } } },
  jogos: { jogadores: { A: { T: jogos[0] }, B: { T: jogos[1] } } },
  times: { T: { selecao } },
})('A', 'B', 'T');
const em2003 = (a, b) => par(['2003', '2003'], [{ 2003: a }, { 2003: b }]);
const perto = (r, n) => assert.ok(Math.abs(r.n - n) < 1e-9, `${r.n} em vez de ${n}`);

test('com as escalações dos dois, conta as partidas em comum', () => {
  assert.deepEqual(em2003('f', '3'), { n: 2, exato: true, temporadas: [2003] });
  assert.deepEqual(em2003('f', 'f0'), { n: null, exato: false, temporadas: [] }, 'no elenco, mas nunca na mesma partida');
  assert.equal(em2003('80000000000000001', '80000000000000000').n, 1, 'mais de 64 partidas no ano');
});
test('sem elas, estima pelos jogos de cada um', () => {
  perto(em2003(38, 19), 1.1 * 19);
  perto(em2003(50, 19), (1.1 * 50 * 19) / 50);
  assert.equal(em2003(38, 19).exato, false);
  perto(em2003('ff', 19), (1.1 * 8 * 19) / 38);
});
test('temporada em dúvida só conta se não houver uma certa', () => {
  const jogos = [{ 2003: 38, 2004: 38 }, { 2003: 10, 2004: 10 }];
  assert.deepEqual(par(['2003-2004', '2003,2004?'], jogos).temporadas, [2003]);
  assert.deepEqual(par(['2003-2004', '2003?,2004?'], jogos).temporadas, [2003, 2004]);
  assert.deepEqual(par(['2003-2004', '2003,2004*'], jogos).temporadas, [2003, 2004]);
});
test('falta o número de uma temporada: há período, não há jogos', () => {
  assert.deepEqual(par(['2003-2004', '2003-2004'], [{ 2003: 38, 2004: 38 }, { 2003: 10 }]), { n: null, exato: false, temporadas: [2003, 2004] });
  assert.deepEqual(par(['2003', '2003'], [{ 2003: 38 }, undefined]), { n: null, exato: false, temporadas: [2003] });
});
test('seleção: anos em comum vezes a média de cada um', () => {
  const r = par(['s2000-2010:', 's2006-2014:'], [9, 6], true);
  assert.deepEqual(r.temporadas, [2006, 2007, 2008, 2009, 2010]);
  perto(r, (1.1 * 5 * 9 * 6) / 13);
  assert.deepEqual(par(['s:Q1', 's2006-2014:Q1'], [9, 6], true), { n: null, exato: false, temporadas: [] });
  assert.equal(par(['s2000-2010:', 's2006-2014:'], [9, undefined], true).n, null);
});
test('time que um dos dois não tem', () => {
  const juntos = criarJuntos({ base: { jogadores: { A: { p: { T: '2003' } }, B: { p: {} } } }, jogos: { jogadores: {} }, times: { T: { selecao: false } } });
  assert.deepEqual(juntos('A', 'B', 'T'), { n: null, exato: false, temporadas: [] });
});
