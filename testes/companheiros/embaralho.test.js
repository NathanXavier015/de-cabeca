import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desembaralhar, embaralhar } from '../../js/companheiros/embaralho.js';

const desafio = { n: 1, resposta: { nome: 'Casemiro' }, pistas: [{ nome: 'Zé Müller' }, { nome: 'Hakan Şükür' }] };
test('vai e volta, com acento de qualquer língua', () => {
  assert.deepEqual(desembaralhar(embaralhar(desafio)), desafio);
});
test('a resposta não aparece para quem abre o arquivo', () => {
  const texto = embaralhar(desafio);
  assert.ok(!texto.includes('Casemiro'));
  for (let k = 0; k < 3; k++) assert.ok(!Buffer.from(texto.slice(k), 'base64').toString('latin1').includes('Casemiro'));
});
test('texto estragado é erro, não desafio esquisito', () => {
  assert.throws(() => desembaralhar('abc'));
  assert.throws(() => desembaralhar(undefined));
});
