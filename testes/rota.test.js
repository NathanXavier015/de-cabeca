// testes/rota.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerHash, escreverHash } from '../js/escalacoes/rota.js';
import { indiceDeTeste } from './apoio/clube.js';

const ind = indiceDeTeste();
test('lê o desafio do #', () => {
  assert.deepEqual(lerHash('#clube=CAM&de=2016&ate=2018', ind), { clube: 'CAM', de: 2016, ate: 2018 });
  assert.deepEqual(lerHash('#clube=CAM', ind), { clube: 'CAM', de: 2017, ate: 2018 });
});
test('parâmetros ruins viram valores válidos', () => {
  assert.deepEqual(lerHash('#clube=cam&de=1990&ate=2099', ind), { clube: 'CAM', de: 2016, ate: 2018 });
  assert.deepEqual(lerHash('#clube=CAM&de=2018&ate=2016', ind), { clube: 'CAM', de: 2016, ate: 2018 });
  assert.deepEqual(lerHash('#clube=CAM&de=abc&ate=', ind), { clube: 'CAM', de: 2017, ate: 2018 });
  assert.deepEqual(lerHash('#clube=XYZ&de=2016', ind), { clube: null, de: null, ate: null });
  assert.deepEqual(lerHash('', ind), { clube: null, de: null, ate: null });
});
test('escreve o #', () => {
  assert.equal(escreverHash({ clube: 'CAM', de: 2016, ate: 2018 }), '#clube=CAM&de=2016&ate=2018');
});
