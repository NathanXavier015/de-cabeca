import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida } from '../../js/companheiros/partida.js';

const desafio = (n = 5) => ({ resposta: { id: 'X' }, pistas: Array.from({ length: n }, (_, k) => ({ id: `P${k + 1}` })) });
const estado = (p) => [p.visiveis(), p.ultimaChance(), p.clubesVisiveis(), p.encerrada()];

test('cada erro ou pulo abre outra pista; a última chance mostra os clubes', () => {
  const p = criarPartida(desafio());
  assert.deepEqual([p.total, ...estado(p)], [5, 1, false, false, false]);
  assert.equal(p.chutar('A'), 'erro');
  assert.equal(p.pular(), true);
  assert.deepEqual(estado(p), [3, false, false, false]);
  for (const id of ['B', 'C']) p.chutar(id);
  assert.deepEqual(estado(p), [5, false, false, false]);
  p.chutar('D');
  assert.deepEqual(estado(p), [5, true, true, false]);
  assert.equal(p.resultado(), null);
  p.chutar('E');
  assert.deepEqual(estado(p), [5, false, true, true]);
  assert.deepEqual(p.resultado(), { acertou: false, pista: null, ajuda: false, chutes: 5 });
  assert.equal(p.chutar('X'), 'encerrada');
  assert.equal(p.pular(), false);
});
test('acerto: em que pista, ou com ajuda', () => {
  const p = criarPartida(desafio(), ['A', null]);
  assert.equal(p.chutar('X'), 'acerto');
  assert.deepEqual(p.resultado(), { acertou: true, pista: 3, ajuda: false, chutes: 2 });
  assert.equal(p.visiveis(), 3, 'as outras pistas só aparecem no fim');
  const q = criarPartida(desafio(4), ['A', 'B', 'C', 'D']);
  assert.ok(q.ultimaChance());
  q.chutar('X');
  assert.deepEqual(q.resultado(), { acertou: true, pista: null, ajuda: true, chutes: 5 });
});
test('chute repetido e chute numa pista aberta não gastam chance', () => {
  const p = criarPartida(desafio(), ['A']);
  assert.equal(p.chutar('A'), 'repetido');
  assert.equal(p.chutar('P2'), 'pista');
  assert.deepEqual(p.lances(), ['A']);
  assert.equal(p.chutar('P5'), 'erro', 'a pista 5 ainda está escondida: avisar entregaria o jogo');
});
test('recriar com os lances guardados dá o mesmo estado', () => {
  const p = criarPartida(desafio(), ['A', 'A', null, 'P1', 'B']);
  assert.deepEqual(p.lances(), ['A', null, 'B']);
  assert.deepEqual(estado(criarPartida(desafio(), p.lances())), estado(p));
  assert.deepEqual(criarPartida(desafio(), ['A', 'X', 'B']).lances(), ['A', 'X']);
});
test('todas abertas: chuta até acertar e conta os chutes', () => {
  const p = criarPartida(desafio(3), [], 'todas');
  assert.deepEqual(estado(p), [3, false, false, false]);
  for (let k = 0; k < 12; k++) assert.equal(p.chutar(`E${k}`), 'erro');
  assert.deepEqual(estado(p), [3, false, false, false]);
  p.chutar('X');
  assert.deepEqual(p.resultado(), { acertou: true, pista: null, ajuda: false, chutes: 13 });
});
test('todas abertas: o primeiro pulo mostra os clubes, o segundo desiste', () => {
  const p = criarPartida(desafio(3), ['A'], 'todas');
  p.pular();
  assert.deepEqual(estado(p), [3, true, true, false]);
  const q = criarPartida(desafio(3), p.lances(), 'todas');
  p.chutar('X');
  assert.deepEqual(p.resultado(), { acertou: true, pista: null, ajuda: true, chutes: 2 });
  q.pular();
  assert.deepEqual(q.resultado(), { acertou: false, pista: null, ajuda: false, chutes: 1 });
});
