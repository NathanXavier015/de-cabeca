import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatarMinutos, formatarAnos } from '../js/comum/formato.js';

test('minutos em pt-BR', () => {
  assert.equal(formatarMinutos(13500), '13.500 min');
  assert.equal(formatarMinutos(900), '900 min');
});
test('listas de anos', () => {
  assert.equal(formatarAnos([2016, 2017, 2018]), '2016–2018');
  assert.equal(formatarAnos([2016, 2018]), '2016 e 2018');
  assert.equal(formatarAnos([2016, 2017, 2019]), '2016–2017 e 2019');
  assert.equal(formatarAnos([2010, 2012, 2014]), '2010, 2012 e 2014');
  assert.equal(formatarAnos([2018]), '2018');
});
