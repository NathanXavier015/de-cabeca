import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizar, criarIndiceDeChutes, resolverChute } from '../js/comum/nomes.js';

const jogadores = {
  '1': { nome: 'Igor Gomes', outros: [] }, '2': { nome: 'Igor Rabello', outros: [] },
  '3': { nome: 'Éverson', outros: ['Everson Felipe Marques Pires'] },
  '4': { nome: 'Juninho', outros: [] }, '5': { nome: 'Juninho', outros: ['Juninho Pernambucano'] },
  '6': { nome: "D'Alessandro", outros: ['Andrés D’Alessandro'] }, '7': { nome: 'Zé Roberto', outros: [] },
  '8': { nome: 'Robinho', outros: ['Robson de Souza'] }, '9': { nome: 'Fred', outros: [] }, '10': { nome: 'Fred Silva', outros: [] },
};
const indice = criarIndiceDeChutes(jogadores, Object.keys(jogadores));
const r = (t) => resolverChute(indice, t);

test('normalização', () => {
  assert.equal(normalizar('  Éverson  '), 'everson');
  assert.equal(normalizar('JÚNIOR   ALONSO'), 'junior alonso');
  assert.equal(normalizar("D'Alessandro"), 'd alessandro');
  assert.equal(normalizar('Jean-Pierre'), 'jean pierre');
});
test('nome exato ou nome alternativo', () => {
  assert.deepEqual(r('everson'), { tipo: 'exato', ids: ['3'] });
  assert.deepEqual(r('Everson Felipe Marques Pires'), { tipo: 'exato', ids: ['3'] });
  assert.deepEqual(r('robson de souza'), { tipo: 'exato', ids: ['8'] });
});
test('nome exato repetido preenche todos', () => {
  assert.deepEqual(r('JUNINHO'), { tipo: 'exato', ids: ['4', '5'] });
});
test('exato ganha da parte de outro nome', () => {
  assert.deepEqual(r('fred'), { tipo: 'exato', ids: ['9'] });
});
test('parte única do nome', () => {
  assert.deepEqual(r('rabello'), { tipo: 'parcial', ids: ['2'] });
  assert.deepEqual(r('pernambucano'), { tipo: 'parcial', ids: ['5'] });
  assert.deepEqual(r('souza'), { tipo: 'parcial', ids: ['8'] });
  assert.deepEqual(r('alessandro'), { tipo: 'parcial', ids: ['6'] });
  assert.deepEqual(r('roberto'), { tipo: 'parcial', ids: ['7'] });
});
test('parte ambígua pede mais', () => {
  assert.deepEqual(r('igor'), { tipo: 'ambiguo', ids: ['1', '2'] });
});
test('apóstrofo, hífen e espaço não atrapalham', () => {
  assert.deepEqual(r('dalessandro'), { tipo: 'exato', ids: ['6'] });
  assert.deepEqual(r('d alessandro'), { tipo: 'exato', ids: ['6'] });
  assert.deepEqual(r('zeroberto'), { tipo: 'exato', ids: ['7'] });
});
test('nenhum e vazio', () => {
  assert.deepEqual(r('Pelé'), { tipo: 'nenhum', ids: [] });
  assert.deepEqual(r('ig'), { tipo: 'nenhum', ids: [] });
  assert.deepEqual(r('de'), { tipo: 'nenhum', ids: [] });
  assert.deepEqual(r('   '), { tipo: 'vazio', ids: [] });
});
test('só jogadores do período escolhido', () => {
  const so1 = criarIndiceDeChutes(jogadores, ['1']);
  assert.deepEqual(resolverChute(so1, 'igor'), { tipo: 'parcial', ids: ['1'] });
  assert.deepEqual(resolverChute(so1, 'rabello'), { tipo: 'nenhum', ids: [] });
});
