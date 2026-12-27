import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barra, comoFui, linkDaMontagem, partesDaManchete, textoCompartilhar, textoDoConvite } from '../../js/mix/compartilhar.js';

const r = { achados: 9, total: 11, erros: 3, dica: false, completo: false, desistiu: false };

test('barra: proporção, e cheia só para quem achou todos', () => {
  assert.deepEqual([[9, 11], [11, 11], [15, 16], [1, 16], [0, 8]].map(([a, t]) => barra(a, t)), [8, 10, 9, 1, 0]);
});
test('texto não entrega times nem total', () => {
  assert.equal(
    textoCompartilhar({ n: 12, data: '2027-01-20', resultado: r }),
    'De Cabeça · Mix de escudos nº 12\n🟩🟩🟩🟩🟩🟩🟩🟩⬜⬜ 3 erros, sem dica\nhttps://nathanxavier015.github.io/de-cabeca/mix/#dia=2027-01-20',
  );
  assert.match(
    textoCompartilhar({ n: 1, data: '2027-01-09', resultado: { ...r, achados: 11, erros: 0, dica: true, completo: true } }),
    /\nCompletei o mix! 🟩{10} nenhum erro, com dica\n/u,
  );
  assert.equal(comoFui({ ...r, erros: 1 }), '1 erro, sem dica');
});
test('a frase do ingresso', () => {
  assert.deepEqual(partesDaManchete(r), ['Joguei o mix e tive', '3 erros', 'sem dica']);
  assert.deepEqual(partesDaManchete({ ...r, erros: 0, completo: true, dica: true }), ['Completei o mix com', 'nenhum erro', 'com dica']);
});
test('mix criado: o texto leva o código, e nem ele nem o convite dizem quantos são', () => {
  assert.equal(
    textoCompartilhar({ codigo: 'aB3', resultado: r }),
    'De Cabeça · Mix de um amigo\n🟩🟩🟩🟩🟩🟩🟩🟩⬜⬜ 3 erros, sem dica\nhttps://nathanxavier015.github.io/de-cabeca/mix/#desafio=aB3',
  );
  assert.equal(textoDoConvite('aB3'), 'De Cabeça · Mix de escudos\nMontei um escudo com partes de vários times. Descubra quais são:\nhttps://nathanxavier015.github.io/de-cabeca/mix/#desafio=aB3');
});
test('o link de continuar é só o endereço, para colar na barra, e abre a tela de criar', () => {
  assert.equal(linkDaMontagem('aB3'), 'https://nathanxavier015.github.io/de-cabeca/mix/criar.html#montagem=aB3');
});
