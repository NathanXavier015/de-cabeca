import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frasesDaDica, passosDoMix } from '../../js/mix/detalhes.js';

const times = [{ id: 'A', nome: 'Flamengo', pecas: 'a base' }, { id: 'B', nome: 'Benfica', pecas: 'a águia' }, { id: 'C', nome: 'Porto', pecas: 'o dragão' }];
const partes = (o) => { const { passos, faltou } = passosDoMix({ times, dica: null, dicaApos: null, ...o }); return [passos.map((p) => [p.tipo, p.n ?? p.faltavam, p.time?.id ?? p.id].filter((x) => x !== undefined).join(' ')), faltou.map((t) => t.id)]; };

test('os chutes em ordem, certos e errados, e quem faltou', () => {
  assert.deepEqual(partes({ chutes: ['B', 'X', 'A'] }), [['certo 1 B', 'errado 2 X', 'certo 3 A'], ['C']]);
});
test('a dica entra na hora em que foi pedida, com quantos faltavam ali', () => {
  assert.deepEqual(partes({ chutes: ['B', 'X', 'A'], dica: 'A', dicaApos: 2 }), [['certo 1 B', 'errado 2 X', 'dica 2 A', 'certo 3 A'], ['C']]);
  assert.deepEqual(partes({ chutes: [], dica: 'A', dicaApos: 0 }), [['dica 3 A'], ['A', 'B', 'C']]);
  assert.deepEqual(partes({ chutes: ['B'], dica: 'A', dicaApos: 1 })[0], ['certo 1 B', 'dica 2 A'], 'a última coisa que fez');
});
test('partida antiga não sabe a hora da dica: fica sem a linha', () => {
  assert.deepEqual(partes({ chutes: ['B'], dica: 'A' })[0], ['certo 1 B']);
});
test('a frase da dica; no mix criado não há descrição das peças', () => {
  assert.equal(frasesDaDica({ faltavam: 3, time: times[1] }), 'Pedi a dica: faltavam 3. Peça acesa: a águia');
  assert.equal(frasesDaDica({ faltavam: 1, time: { nome: 'Porto' } }), 'Pedi a dica: faltava 1. Peça acesa: Porto');
});
