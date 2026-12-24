import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textoCompartilhar } from '../../js/companheiros/compartilhar.js';

const dia = (resultado, total = 5) => textoCompartilhar({ n: 36, data: '2027-01-05', total, resultado }, 'exemplo.com');
const linha = (texto) => texto.split('\n')[1];
const acerto = (o) => ({ acertou: true, pista: null, ajuda: false, chutes: 1, ...o });

test('desafio do dia', () => {
  assert.equal(dia(acerto({ pista: 3 })), 'De Cabeça · Companheiros nº 36\nAcertei na 3ª pista 🟥🟥🟩⬜⬜\nhttps://exemplo.com/companheiros/#dia=2027-01-05');
  assert.equal(linha(dia(acerto({ pista: 1 }), 4)), 'Acertei na 1ª pista 🟩⬜⬜⬜');
  assert.equal(linha(dia(acerto({ ajuda: true }))), 'Acertei com ajuda 🟥🟥🟥🟥🟥🟨');
  assert.equal(linha(dia({ acertou: false, pista: null, ajuda: false, chutes: 2 })), 'Não acertei 🟥🟥🟥🟥🟥🟥');
});
test('desafio criado: vai o código, e no modo "todas" contam os chutes', () => {
  const criado = (resultado, modo) => textoCompartilhar({ codigo: 'ABC-1_', total: 3, resultado, modo }, 'exemplo.com');
  assert.equal(criado(acerto({ pista: 2 }), 'uma'), 'De Cabeça · Companheiros, desafio de um amigo\nAcertei na 2ª pista 🟥🟩⬜\nhttps://exemplo.com/companheiros/#desafio=ABC-1_');
  assert.equal(linha(criado(acerto({ chutes: 4 }), 'todas')), 'Acertei no 4º chute 🟥🟥🟥🟩');
  assert.equal(linha(criado(acerto({ chutes: 2, ajuda: true }), 'todas')), 'Acertei no 2º chute, com ajuda 🟥🟨');
  assert.equal(linha(criado(acerto({ chutes: 11 }), 'todas')), 'Acertei no 11º chute');
  assert.equal(linha(criado({ acertou: false, pista: null, ajuda: false, chutes: 3 }, 'todas')), 'Não acertei em 3 chutes 🟥🟥🟥');
  assert.equal(linha(criado({ acertou: false, pista: null, ajuda: false, chutes: 1 }, 'todas')), 'Não acertei em 1 chute 🟥');
  assert.equal(linha(criado({ acertou: false, pista: null, ajuda: false, chutes: 0 }, 'todas')), 'Não acertei');
});
