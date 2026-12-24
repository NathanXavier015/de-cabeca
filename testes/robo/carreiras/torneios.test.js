import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nomeDoTorneio } from '../../../robo/carreiras/torneios.js';

const edicoes = new Map([['Q47735', { torneio: 'Q19317', ano: 2002 }], ['Q1', { torneio: 'Q178750', ano: 2021 }], ['Q2', { torneio: 'Q999', ano: 1990 }]]);
test('a mesma edição tem o mesmo nome na ESPN e no Wikidata', () => {
  assert.equal(nomeDoTorneio('Q47735', edicoes), 'Copa do Mundo 2002');
  assert.equal(nomeDoTorneio('fifa.world-2006', edicoes), 'Copa do Mundo 2006');
  assert.equal(nomeDoTorneio('Q1', edicoes), 'Copa América 2021');
  assert.equal(nomeDoTorneio('conmebol.america-2020', edicoes), 'Copa América 2021', 'a ESPN guarda a de 2021 como 2020');
  assert.equal(nomeDoTorneio('caf.nations-2021', edicoes), 'Copa Africana 2021');
});
test('código desconhecido não ganha nome', () => {
  assert.equal(nomeDoTorneio('Q2', edicoes), null);
  assert.equal(nomeDoTorneio('Q3', edicoes), null);
  assert.equal(nomeDoTorneio('eng.1-2003', edicoes), null);
});
