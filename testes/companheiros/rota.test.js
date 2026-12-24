import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escreverRota, lerRota } from '../../js/companheiros/rota.js';

const dias = { hoje: '2027-01-05', primeiro: '2026-12-01' };
test('o dia do endereço, ou o de hoje se ele não serve', () => {
  assert.deepEqual(lerRota('#dia=2026-12-20', dias), { tela: 'dia', data: '2026-12-20' });
  for (const ruim of ['', '#', '#dia=2027-01-06', '#dia=2026-11-30', '#dia=2026-02-30', '#dia=', '#outra=1', undefined]) {
    assert.deepEqual(lerRota(ruim, dias), { tela: 'dia', data: '2027-01-05' }, String(ruim));
  }
});
test('anteriores e desafio criado', () => {
  assert.deepEqual(lerRota('#anteriores', dias), { tela: 'anteriores' });
  assert.deepEqual(lerRota('#desafio=aB-1_', dias), { tela: 'desafio', codigo: 'aB-1_' });
});
test('ida e volta', () => {
  for (const rota of [{ tela: 'dia', data: '2027-01-05' }, { tela: 'anteriores' }, { tela: 'desafio', codigo: 'aB-1_' }]) assert.deepEqual(lerRota(escreverRota(rota), dias), rota);
  assert.equal(escreverRota({ tela: 'dia', data: '2027-01-05' }), '#dia=2027-01-05');
});
