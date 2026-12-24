import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataPorExtenso, dataValida, diasEntre, hojeEmBrasilia, numeroDoDia, PRIMEIRO_DIA, somarDias } from '../../js/companheiros/dias.js';

test('o dia vira à meia-noite de Brasília, em qualquer fuso', () => {
  assert.equal(hojeEmBrasilia(new Date('2027-01-05T02:59:00Z')), '2027-01-04');
  assert.equal(hojeEmBrasilia(new Date('2027-01-05T03:00:00Z')), '2027-01-05');
});
test('números e contas de dias', () => {
  assert.equal(PRIMEIRO_DIA, '2026-12-01');
  assert.equal(numeroDoDia('2026-12-01'), 1);
  assert.equal(numeroDoDia('2027-01-05'), 36);
  assert.equal(somarDias('2027-02-28', 1), '2027-03-01');
  assert.equal(somarDias('2027-01-01', -1), '2026-12-31');
  assert.equal(diasEntre('2026-12-31', '2027-01-02'), 2);
});
test('só vale data que existe, escrita por inteiro', () => {
  assert.equal(dataValida('2027-02-28'), true);
  for (const ruim of ['2027-02-30', '2027-2-3', '2027-13-01', '', null, 'ontem']) assert.equal(dataValida(ruim), false, String(ruim));
});
test('por extenso', () => {
  assert.equal(dataPorExtenso('2027-01-05'), '5 de janeiro de 2027');
  assert.equal(dataPorExtenso('2027-03-01'), '1º de março de 2027');
});
