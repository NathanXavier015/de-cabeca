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
test('índice com lacunas: anos inexistentes viram anos que existem', () => {
  const lacunas = { clubes: { CAM: { anos: [2008, 2009, 2012, 2013, 2014], ano_confiavel: 2010 } } };
  assert.deepEqual(lerHash('#clube=CAM&de=2010&ate=2011', lacunas), { clube: 'CAM', de: 2009, ate: 2012 });
  assert.deepEqual(lerHash('#clube=CAM&de=2009&ate=2025', lacunas), { clube: 'CAM', de: 2009, ate: 2014 });
  assert.deepEqual(lerHash('#clube=CAM&de=2011&ate=2013', lacunas), { clube: 'CAM', de: 2012, ate: 2013 });
  assert.deepEqual(lerHash('#clube=CAM', lacunas), { clube: 'CAM', de: 2012, ate: 2014 }); // ano_confiavel 2010 não existe
  const buraco = { clubes: { CAP: { anos: [2007, 2011, 2014], ano_confiavel: 2008 } } };
  assert.deepEqual(lerHash('#clube=CAP&de=2012&ate=2013', buraco), { clube: 'CAP', de: 2011, ate: 2014 });
});
test('escreve o #', () => {
  assert.equal(escreverHash({ clube: 'CAM', de: 2016, ate: 2018 }), '#clube=CAM&de=2016&ate=2018');
});
