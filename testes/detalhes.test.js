// testes/detalhes.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colunasDe, ordemDosAcertos, tentativas } from '../js/escalacoes/detalhes.js';
import { comSpoiler } from '../js/comum/compartilhar.js';
import { jogoPadrao } from './apoio/jogo.js';

test('a ordem em que cada um foi lembrado não conta os errados', () => {
  assert.deepEqual([...ordemDosAcertos([{ ids: ['7'] }, { texto: 'Pelé' }, { ids: ['3', '4'] }, { ids: ['9'] }])], [['7', 1], ['3', 2], ['4', 2], ['9', 3]]);
  const { resultado } = jogoPadrao(2016, 2018, ['Fred', 'Pelé', 'Victor']);
  assert.deepEqual([...ordemDosAcertos(resultado.lances).values()], [1, 2]);
});
test('o que tentou e não estava: sem repetir, com maiúsculas e sem frase comprida', () => {
  const de = (...textos) => tentativas(textos.map((texto) => ({ texto })));
  assert.deepEqual(de('neto berola', 'Neto  Berola', 'Jô', 'RONALDO', 'ronaldinho gaúcho'), { nomes: ['Neto Berola', 'Jô', 'RONALDO', 'Ronaldinho Gaúcho'], mais: 0 });
  assert.equal(de('a'.repeat(60)).nomes[0].length, 30);
  const muitos = de(...Array.from({ length: 34 }, (_, k) => `nome${k}`));
  assert.deepEqual([muitos.nomes.length, muitos.mais], [30, 4]);
});
test('mais temporadas, mais colunas', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 9, 10, 24].map(colunasDe), [1, 2, 3, 2, 3, 3, 4, 4]);
});
test('o texto que vai com a imagem avisa do spoiler antes do link', () => {
  assert.equal(comSpoiler('De Cabeça · Companheiros nº 7\nAcertei na 3ª pista\nhttps://x'), 'De Cabeça · Companheiros nº 7\nTem spoiler: a imagem mostra a resposta.\nAcertei na 3ª pista\nhttps://x');
});
