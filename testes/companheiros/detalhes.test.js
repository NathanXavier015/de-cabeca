import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passosDaPartida, textoDosCreditos } from '../../js/companheiros/detalhes.js';

const desafio = (n) => ({ resposta: { id: 'R' }, pistas: Array.from({ length: n }, (_, k) => ({ id: `P${k}` })) });
const resumo = (passos) => passos.map(({ tipo, n, id, quantos }) => [tipo, n ?? quantos, id].filter((x) => x !== undefined).join(' '));

test('uma pista por vez: o número é o da pista aberta na hora, e o pulo conta', () => {
  assert.deepEqual(resumo(passosDaPartida({ lances: ['A', null, 'R'], desafio: desafio(5), modo: 'uma' })), ['chute 1 A', 'pulo 2', 'acerto 3 R']);
});
test('a última chance vem depois do aviso de que os clubes apareceram', () => {
  assert.deepEqual(resumo(passosDaPartida({ lances: ['A', 'B', 'C', 'R'], desafio: desafio(3), modo: 'uma' })), ['chute 1 A', 'chute 2 B', 'chute 3 C', 'clubes', 'acerto 4 R']);
  assert.deepEqual(resumo(passosDaPartida({ lances: ['A', 'B', 'C', null], desafio: desafio(3), modo: 'uma' })), ['chute 1 A', 'chute 2 B', 'chute 3 C', 'clubes', 'pulo 4']);
});
test('tudo aberto: só os chutes têm número; o primeiro pulo mostra os clubes, e o segundo desiste', () => {
  assert.deepEqual(resumo(passosDaPartida({ lances: ['A', 'B', null, 'R'], desafio: desafio(5), modo: 'todas' })), ['chute 1 A', 'chute 2 B', 'clubes', 'acerto 3 R']);
  assert.deepEqual(resumo(passosDaPartida({ lances: ['A', null, null], desafio: desafio(5), modo: 'todas' })), ['chute 1 A', 'clubes', 'desistiu']);
});
test('chutes demais: ficam os 24 últimos passos, com os números certos', () => {
  const lances = [...Array.from({ length: 30 }, (_, k) => `A${k}`), 'R'];
  const passos = resumo(passosDaPartida({ lances, desafio: desafio(5), modo: 'todas' }));
  assert.deepEqual([passos.length, passos[0], passos[1], passos.at(-1)], [25, 'antes 7', 'chute 8 A7', 'acerto 31 R']);
});
test('créditos das fotos: autor e licença, uma vez cada; sem autor, de quem é a foto; domínio público não precisa', () => {
  assert.equal(textoDosCreditos([
    { nome: 'Lingard', autor: 'Explicit', licenca: 'CC BY-SA 4.0' }, { nome: 'Blind', autor: null, licenca: 'CC BY-SA 3.0' },
    { nome: 'Depay', autor: 'Explicit', licenca: 'CC BY-SA 4.0' }, { nome: 'Mertens', autor: 'Fulano', licenca: 'CC0' }, { nome: 'Strootman', autor: null, licenca: null },
  ]), 'Fotos do Wikimedia Commons: Explicit (CC BY-SA 4.0); a de Blind (CC BY-SA 3.0); a de Strootman');
  assert.equal(textoDosCreditos([{ nome: 'Mertens', autor: 'Fulano', licenca: 'CC0' }]), 'Fotos do Wikimedia Commons');
  assert.equal(textoDosCreditos([]), '');
});
