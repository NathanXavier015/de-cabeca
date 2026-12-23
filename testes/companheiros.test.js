import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerPresenca, lerSelecao, conviveram, criarElencos, companheirosDe, maximoDePistas } from '../js/comum/companheiros.js';

test('presença: faixa inteira, parcial (*) e dúvida (?)', () => {
  assert.deepEqual([...lerPresenca('2003-2005,2010*,2012?')], [[2003, 2], [2004, 2], [2005, 2], [2010, 1], [2012, 0.5]]);
  assert.deepEqual([...lerPresenca('2003-2004*')], [[2003, 1], [2004, 1]]);
});
test('seleção: anos e torneios', () => {
  assert.deepEqual(lerSelecao('s1999-2013:Q1,Q2'), { de: 1999, ate: 2013, torneios: new Set(['Q1', 'Q2']) });
  assert.deepEqual(lerSelecao('s:Q1'), { de: null, ate: null, torneios: new Set(['Q1']) });
  assert.deepEqual(lerSelecao('s1999-2001:'), { de: 1999, ate: 2001, torneios: new Set() });
});
test('clube: uma temporada em que um esteve inteiro e o outro ao menos em parte', () => {
  assert.equal(conviveram('2003-2007', '2008-2022'), false);
  assert.equal(conviveram('2003-2007', '2007-2010'), true);
  assert.equal(conviveram('2003-2007', '2007*'), true);
  assert.equal(conviveram('2007*', '2007*'), false);
});
test('dúvida entre duas temporadas só vale com quem esteve nas duas', () => {
  assert.equal(conviveram('2008?,2009?', '2008-2011'), true);
  assert.equal(conviveram('2008?,2009?', '2009-2011'), false);
  assert.equal(conviveram('2008?,2009?', '2008?,2009?'), false);
});
test('seleção: mesmo torneio, ou pelo menos 3 anos em comum', () => {
  assert.equal(conviveram('s1999-2013:Q1', 's:Q1'), true);
  assert.equal(conviveram('s1999-2005:Q1', 's2004-2010:Q2'), false);
  assert.equal(conviveram('s1999-2005:Q1', 's2003-2010:Q2'), true);
  assert.equal(conviveram('s:Q1', 's:Q2'), false);
});

const base = {
  separados: ['Q1|Q4'],
  jogadores: {
    Q1: { n: 'A', a: 1980, f: 1, p: { T1: '2000-2003', T2: '2004', S: 's2000-2008:' } },
    Q2: { n: 'B', a: 1980, f: 9, p: { T1: '2003-2005' } },
    Q3: { n: 'C', a: 1980, f: 4, p: { T1: '2001*', T2: '2004' } },
    Q4: { n: 'D', a: 1980, f: 2, p: { T1: '2000-2003' } },
    Q5: { n: 'E', a: 1980, f: null, p: { T1: '2000-2003', S: 's2010-2014:' } },
  },
};
test('companheiros por time, do mais famoso ao menos; par separado some', () => {
  assert.deepEqual(companheirosDe('Q1', base), [{ time: 'T1', ids: ['Q3', 'Q2', 'Q5'] }, { time: 'T2', ids: ['Q3'] }]);
  assert.deepEqual(companheirosDe('Q4', base).map((t) => t.ids), [['Q3', 'Q2', 'Q5']]);
  assert.deepEqual(companheirosDe('Q99', base), []);
});
test('elencos prontos dão o mesmo resultado', () => {
  assert.deepEqual(companheirosDe('Q1', base, criarElencos(base.jogadores)), companheirosDe('Q1', base));
});
test('máximo de pistas: times diferentes com pessoas diferentes', () => {
  assert.equal(maximoDePistas([{ time: 'T1', ids: ['a'] }, { time: 'T2', ids: ['a'] }]), 1);
  assert.equal(maximoDePistas([{ time: 'T1', ids: ['a', 'b'] }, { time: 'T2', ids: ['a'] }, { time: 'T3', ids: ['b', 'c'] }]), 3);
  assert.equal(maximoDePistas([]), 0);
});
