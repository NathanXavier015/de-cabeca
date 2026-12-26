import test from 'node:test';
import assert from 'node:assert/strict';
import { abrir, fechar, lerNumeros, porNumero } from '../../js/comum/codigo.js';

test('números de qualquer tamanho vão e voltam em bytes', () => {
  const numeros = [0, 1, 127, 128, 300, 20855983 * 4, 78_000_000_000];
  const bytes = [];
  numeros.forEach((n) => porNumero(bytes, n));
  assert.deepEqual(lerNumeros(bytes), numeros);
  assert.equal(lerNumeros([...bytes, 200]), null); // o último número ficou pela metade
});

test('fechar e abrir: letras e números, com conferência', () => {
  const codigo = fechar([0, 5, 200, 0]);
  assert.match(codigo, /^[0-9A-Za-z]+$/);
  assert.deepEqual(abrir(codigo), [0, 5, 200, 0]);
  for (const ruim of ['', 'a', codigo.slice(1), codigo.slice(0, -1), `${codigo}0`]) assert.equal(abrir(ruim), null, ruim);
});
