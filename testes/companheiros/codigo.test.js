import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escreverCodigo, lerCodigo } from '../../js/companheiros/codigo.js';

const desafio = (n, modo = 'uma') => ({ modo, resposta: 'Q39444', pistas: [
  { id: 'Q312404', time: 'Q270995' }, { id: 'Q1', time: 'Q83459' }, { id: 'Q129999999', time: 'Q7156' }, { id: 'Q17515', time: 'Q1543' }, { id: 'Q42', time: 'Q17479' },
].slice(0, n) });

test('vai e volta, com 3 a 5 pistas, nos dois modos', () => {
  for (const n of [3, 4, 5]) for (const modo of ['uma', 'todas']) assert.deepEqual(lerCodigo(escreverCodigo(desafio(n, modo))), desafio(n, modo));
});
test('só letras e números, curto, e sem a resposta à mostra', () => {
  const codigo = escreverCodigo(desafio(5));
  assert.match(codigo, /^[0-9A-Za-z]{30,70}$/);
  assert.ok(!codigo.includes('39444'));
});
test('aceita o link inteiro, a mensagem inteira e espaços em volta', () => {
  const codigo = escreverCodigo(desafio(3));
  for (const texto of [`https://exemplo.com/companheiros/#desafio=${codigo}`, `De Cabeça · Companheiros\nhttps://exemplo.com/#desafio=${codigo}\n`, `  ${codigo} `]) assert.deepEqual(lerCodigo(texto), desafio(3));
});
test('letra trocada ou pedaço faltando: recusa', () => {
  const codigo = escreverCodigo(desafio(4));
  for (let k = 0; k < codigo.length; k++) assert.equal(lerCodigo(codigo.slice(0, k) + (codigo[k] === 'a' ? 'b' : 'a') + codigo.slice(k + 1)), null, `letra ${k}`);
  for (const ruim of ['', 'oi', codigo.slice(0, -1), codigo.slice(1), codigo + codigo, codigo.toLowerCase(), 'z'.repeat(5000), null, undefined, 'ção']) assert.equal(lerCodigo(ruim), null, String(ruim).slice(0, 20));
});
test('código bem escrito com desafio impossível também é recusado', () => {
  const com = (o) => lerCodigo(escreverCodigo({ ...desafio(3), ...o }));
  const [a, b, c] = desafio(3).pistas;
  assert.equal(com({ pistas: [a, b] }), null, 'poucas pistas');
  assert.equal(com({ pistas: [a, b, { ...c, time: a.time }] }), null, 'time repetido');
  assert.equal(com({ pistas: [a, b, { ...c, id: a.id }] }), null, 'pista repetida');
  assert.equal(com({ resposta: a.id }), null, 'a resposta não pode ser pista');
});
