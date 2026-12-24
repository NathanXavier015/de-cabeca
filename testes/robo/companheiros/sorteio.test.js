import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarAcaso, criarSorteio } from '../../../robo/companheiros/sorteio.js';
import { mundo } from './mundo.js';

const montar = (m, semente = 'a') => criarSorteio(m).montar('X', semente);
const varias = (m) => Array.from({ length: 60 }, (_, k) => montar(m, `s${k}`));
const ids = (d) => d.pistas.map((p) => p.id);

test('cinco pistas, uma por time, da que menos jogou com ele à que mais jogou', () => {
  for (const d of varias(mundo())) {
    assert.equal(d.resposta.id, 'X');
    assert.equal(d.pistas.length, 5);
    assert.equal(new Set(d.pistas.map((p) => p.idTime)).size, 5);
    assert.equal(new Set(ids(d)).size, 5);
    assert.deepEqual(d.pistas.map((p) => p.jogos), d.pistas.map((p) => p.jogos).sort((a, b) => a - b));
    assert.equal(ids(d).at(-1), 'F3', 'a última é o de mais jogos');
  }
  assert.ok(new Set(varias(mundo()).flatMap(ids)).size === 7, 'os outros times se revezam');
});
test('a pista traz time, período e jogos', () => {
  const pistas = new Map(varias(mundo()).flatMap((d) => d.pistas).map((p) => [p.id, p]));
  assert.deepEqual(pistas.get('F1'), { id: 'F1', nome: 'Jogador F1', nasc: 1980, idTime: 'T1', time: 'Time T1', periodo: '2000/01 e 2001/02', jogos: 42, exato: false });
  assert.deepEqual(pistas.get('F7'), { id: 'F7', nome: 'Jogador F7', nasc: 1980, idTime: 'S', time: 'Seleção', periodo: '2005 a 2009', jogos: 33, exato: false });
});
test('mesma semente, mesmo desafio', () => {
  assert.deepEqual(montar(mundo(), '2027-01-01'), montar(mundo(), '2027-01-01'));
  const [a, b] = [criarAcaso('x'), criarAcaso('x')];
  const tirados = Array.from({ length: 5 }, a);
  assert.deepEqual(tirados, Array.from({ length: 5 }, b));
  assert.ok(tirados.every((n) => n >= 0 && n < 1) && new Set(tirados).size === 5);
});
test('pista só de famoso, com 20 jogos no clube ou 10 na seleção', () => {
  const m = mundo();
  m.jogos.jogadores.X.T1 = { 2000: 'ffffffff' };
  m.por('SEM_FAMA', { T2: '2002-2003' }, { T2: { 2002: 38, 2003: 38 } }, { motivos: ['bola-de-prata'] });
  m.por('FORA', { T2: '2002-2003' }, { T2: { 2002: 38, 2003: 38 } }, { naPool: false });
  m.por('COM19', { T1: '2000' }, { T1: { 2000: '7ffff' } });
  m.por('COM20', { T1: '2000' }, { T1: { 2000: 'fffff' } });
  m.por('NOVE', { S: 's2006-2008:' }, { S: 2.9 }); // 9,57: abaixo de 10, mesmo que arredonde para 10
  const usados = new Set(varias(m).flatMap(ids));
  for (const id of ['SEM_FAMA', 'FORA', 'COM19', 'NOVE']) assert.ok(!usados.has(id), id);
  assert.ok(usados.has('COM20'));
});
test('goleiro não é pista de goleiro', () => {
  const m = mundo();
  m.pool.find((j) => j.id === 'F2').goleiro = true;
  assert.ok(varias(m).some((d) => ids(d).includes('F2')));
  m.pool.find((j) => j.id === 'X').goleiro = true;
  assert.ok(varias(m).every((d) => !ids(d).includes('F2')));
});
test('com quatro times, quatro pistas; com três, não dá', () => {
  assert.equal(montar(mundo({ clubes: 3 })).pistas.length, 4);
  assert.deepEqual(montar(mundo({ clubes: 3, selecao: false })), { erro: 'só 3 times com pista possível' });
});
// Quatro clubes na regra normal e, no T5, F5 com `porAno` jogos em cada um dos dois anos (7 dá 15 juntos).
function quaseCinco(porAno = 7, o = {}) {
  const m = mundo({ clubes: 5, selecao: false, ...o });
  m.jogos.jogadores.F5.T5 = { 2008: porAno, 2009: porAno };
  return m;
}
test('faltando a quinta, vale um famoso com 10 a 19 jogos juntos: o que tiver mais', () => {
  const m = quaseCinco();
  m.por('MENOS', { T5: '2008-2009' }, { T5: { 2008: 5, 2009: 5 } });
  m.por('SEM_FAMA', { T5: '2008-2009' }, { T5: { 2008: 8, 2009: 8 } }, { motivos: ['bola-de-prata'] });
  for (const d of varias(m)) {
    assert.deepEqual([ids(d)[0], ids(d).at(-1), d.pistas.length], ['F5', 'F3', 5]);
    assert.deepEqual([d.pistas[0].time, d.pistas[0].jogos], ['Time T5', 15]);
  }
  assert.equal(montar(quaseCinco(4)).pistas.length, 4, 'com 9 jogos, não');
  assert.deepEqual(montar(quaseCinco(7, { clubes: 5 })).pistas.map((p) => p.jogos >= 20), [false, true, true, true, true]);
});
test('a pista mais fraca só completa: não serve para chegar a quatro nem entra no lugar de outra', () => {
  const tres = quaseCinco();
  delete tres.base.jogadores.X.p.T1;
  assert.deepEqual(montar(tres), { erro: 'só 3 times com pista possível' });
  const seis = quaseCinco(7, { clubes: 6 });
  assert.ok(varias(seis).every((d) => d.pistas.length === 5 && !ids(d).includes('F5')));
});
test('completar um desafio pronto não mexe nas pistas que ele já tinha', () => {
  const antes = montar(quaseCinco(4));
  const s = criarSorteio(quaseCinco());
  const depois = s.completar(antes);
  assert.deepEqual(depois.pistas.slice(1), antes.pistas);
  assert.equal(depois.pistas[0].id, 'F5');
  assert.equal(s.completar(depois), depois, 'com cinco, fica como está');
  assert.equal(criarSorteio(quaseCinco(4)).completar(antes), antes, 'sem quinta possível, também');
});
test('desafio pronto com uma pista de 10 a 19 jogos vale; com duas, não', () => {
  const d = montar(quaseCinco());
  const vale = (m) => criarSorteio(m).vale(d);
  assert.equal(vale(quaseCinco()), true);
  assert.equal(vale(quaseCinco(4)), false, 'caiu para menos de 10');
  const outra = quaseCinco();
  outra.jogos.jogadores.F1.T1 = { 2000: 7, 2001: 7 };
  assert.equal(vale(outra), false);
  assert.equal(criarSorteio(outra).vale({ ...d, pistas: d.pistas.slice(1) }), false, 'com quatro, todas na regra normal');
});
test('outro jogador que serviria de resposta elimina a combinação', () => {
  const m = mundo();
  const { p } = m.base.jogadores.X;
  m.por('QUASE', { T1: p.T1, T3: p.T3, T4: p.T4, T5: p.T5, S: p.S }, {});
  for (const d of varias(m)) assert.ok(ids(d).some((id) => ['F2', 'F6'].includes(id)), 'uma pista que QUASE não tem');
  m.por('IGUAL', p, {});
  assert.deepEqual(montar(m), { erro: 'sem resposta única' });
});
test('nome repetido leva o apelido ou o sobrenome que a base traz', () => {
  const m = mundo();
  m.por('P1', {}, {}, { nome: 'Paulinho', nasc: 1988 });
  m.por('P2', {}, {}, { nome: 'Paulinho', nasc: 2000, naPool: false });
  m.base.jogadores.P1.c = 'José Bezerra';
  m.base.jogadores.P2.c = 'Paulo Sampaio';
  const s = criarSorteio(m);
  assert.deepEqual(s.pessoa('P1'), { id: 'P1', nome: 'Paulinho', nasc: 1988, detalhe: 'José Bezerra' });
  assert.deepEqual(s.pessoa('P2'), { id: 'P2', nome: 'Paulinho', nasc: 2000, detalhe: 'Paulo Sampaio' });
  assert.ok(!('detalhe' in s.pessoa('X')));
  assert.equal(s.pessoa('NINGUEM'), null);
});
test('quem pode ser o misterioso: os mais lidos no Brasil', () => {
  const m = mundo();
  m.por('MUNDO', {}, {}, { motivos: ['famoso-no-mundo'] });
  m.por('POUCOS', {}, {}, { pistas: 3 });
  const { misteriosos } = criarSorteio(m);
  assert.ok(misteriosos.includes('X') && !misteriosos.includes('MUNDO') && !misteriosos.includes('POUCOS'));
});
test('um desafio pronto deixa de valer se a base mudar', () => {
  const m = mundo();
  const d = montar(m);
  const vale = (x) => criarSorteio(x).vale(d);
  assert.equal(vale(m), true);
  const perdeuJogos = mundo();
  perdeuJogos.jogos.jogadores.F3.T3 = { 2004: 9, 2005: 9 };
  assert.equal(vale(perdeuJogos), false);
  const segunda = mundo();
  segunda.por('IGUAL', segunda.base.jogadores.X.p, {});
  assert.equal(vale(segunda), false);
  const sumiu = mundo();
  sumiu.pool.splice(sumiu.pool.findIndex((j) => j.id === 'X'), 1);
  assert.equal(vale(sumiu), false);
});
