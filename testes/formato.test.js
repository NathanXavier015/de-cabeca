import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatarMinutos, formatarAnos, formatarTemporadas } from '../js/comum/formato.js';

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
test('temporadas em palavras', () => {
  assert.equal(formatarTemporadas([2011, 2012], 'ano'), '2011 e 2012');
  assert.equal(formatarTemporadas([2011, 2012, 2013, 2014, 2015], 'ano'), '2011 a 2015');
  assert.equal(formatarTemporadas([2013, 2015, 2016], 'europa'), '2013/14, 2015/16 e 2016/17');
  assert.equal(formatarTemporadas([2003, 2004, 2005], 'europa'), '2003/04 a 2005/06');
  assert.equal(formatarTemporadas([2001, 2002, 2003, 2006], 'ano'), '2001 a 2003 e 2006');
  assert.equal(formatarTemporadas([1999], 'europa'), '1999/00');
  assert.equal(formatarTemporadas([], 'ano'), '');
});
