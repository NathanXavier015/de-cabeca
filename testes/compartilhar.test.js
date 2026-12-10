import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textoCompartilhar, linkDoDesafio } from '../js/escalacoes/compartilhar.js';
import { formatarTempo } from '../js/comum/formato.js';
import { jogoPadrao } from './apoio/jogo.js';

test('tempo m:ss', () => {
  assert.deepEqual([0, 95000, 135000, 600000, 59999].map(formatarTempo), ['0:00', '1:35', '2:15', '10:00', '0:59']);
});
test('texto com grade por temporada e link do desafio', () => {
  const { resultado } = jogoPadrao();
  assert.equal(textoCompartilhar(resultado, { nome: 'Atlético-MG' }), [
    'De Cabeça · Escalações',
    'Atlético-MG 2016–2018 · 12/33 (36%) · 1:35',
    '2016 🟩⬜⬜⬜⬜⬜🟩⬜🟩🟩⬜',
    '2017 🟩⬜⬜⬜⬜🟩🟩⬜🟩🟩⬜',
    '2018 🟩⬜⬜⬜⬜🟩🟩⬜⬜⬜⬜',
    'https://nathanxavier015.github.io/de-cabeca/escalacoes/#clube=CAM&de=2016&ate=2018',
  ].join('\n'));
  assert.match(textoCompartilhar(jogoPadrao(2018, 2018).resultado, { nome: 'Atlético-MG' }).split('\n')[1], /^Atlético-MG 2018 · /);
});
test('link do desafio', () => {
  assert.equal(linkDoDesafio({ sigla: 'FLA', de: 2019, ate: 2025 }), 'https://nathanxavier015.github.io/de-cabeca/escalacoes/#clube=FLA&de=2019&ate=2025');
});
