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
test('outro jogador que serviria de resposta elimina a combinação', () => {
  const m = mundo();
  const { p } = m.base.jogadores.X;
  m.por('QUASE', { T1: p.T1, T3: p.T3, T4: p.T4, T5: p.T5, S: p.S }, {});
  for (const d of varias(m)) assert.ok(ids(d).some((id) => ['F2', 'F6'].includes(id)), 'uma pista que QUASE não tem');
  m.por('IGUAL', p, {});
  assert.deepEqual(montar(m), { erro: 'sem resposta única' });
});
test('mesmo nome e mesmo ano: entra o nome completo', () => {
  const m = mundo();
  m.por('P1', {}, {}, { nome: 'Paulinho', nasc: 1988, outros: ['Zé Paulinho', 'José Paulo Bezerra'] });
  m.por('P2', {}, {}, { nome: 'Paulinho', nasc: 1988, outros: ['Paulo Henrique'] });
  m.por('P3', {}, {}, { nome: 'Paulinho', nasc: 2000, outros: ['Paulo de Tal'] });
  const s = criarSorteio(m);
  assert.deepEqual(s.pessoa('P1'), { id: 'P1', nome: 'Paulinho', nasc: 1988, detalhe: 'José Paulo Bezerra' });
  assert.equal(s.pessoa('P2').detalhe, 'Paulo Henrique');
  assert.ok(!('detalhe' in s.pessoa('P3')));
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
