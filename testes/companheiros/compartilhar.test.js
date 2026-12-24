import { test } from 'node:test';
import assert from 'node:assert/strict';
import { casas, manchete, sinaisDosLances, textoCompartilhar } from '../../js/companheiros/compartilhar.js';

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
test('bom palpite vira laranja; o que não se sabe fica vermelho', () => {
  assert.equal(linha(textoCompartilhar({ n: 36, data: '2027-01-05', total: 5, resultado: acerto({ pista: 4 }), sinais: ['quase', 'pulo'] }, 'exemplo.com')), 'Acertei na 4ª pista 🟧🟥🟥🟩⬜');
  assert.equal(linha(textoCompartilhar({ codigo: 'A', modo: 'todas', total: 3, resultado: acerto({ chutes: 3, ajuda: true }), sinais: ['erro', 'quase'] }, 'exemplo.com')), 'Acertei no 3º chute, com ajuda 🟥🟧🟨');
});
test('casas do resultado, uma por chance', () => {
  assert.deepEqual(casas(acerto({ pista: 3 }), 5, 'uma', ['pulo', 'quase']), ['pulo', 'quase', 'acerto', 'vazia', 'vazia']);
  assert.deepEqual(casas(acerto({ ajuda: true }), 2), ['erro', 'erro', 'ajuda']);
  assert.deepEqual(casas({ acertou: false, pista: null, ajuda: false, chutes: 1 }, 2, 'uma', ['erro', 'quase', 'pulo']), ['erro', 'quase', 'pulo']);
  assert.deepEqual(casas(acerto({ chutes: 1 }), 5, 'todas'), ['acerto']);
  assert.deepEqual(casas(acerto({ chutes: 11 }), 5, 'todas'), [], 'chutes demais para desenhar');
});
test('sinais dos lances: bom palpite, erro ou pulo', () => {
  const notas = new Map([['Q2', 'bom'], ['Q3', 'parte'], ['Q4', 'talvez']]);
  assert.deepEqual(sinaisDosLances(['Q2', null, 'Q3', 'Q4', 'Q9'], notas, 'uma'), ['quase', 'pulo', 'erro', 'erro', 'erro']);
  assert.deepEqual(sinaisDosLances(['Q2', null, 'Q3'], notas, 'todas'), ['quase', 'erro'], 'no modo "todas", só os chutes contam');
});
test('manchete do resultado', () => {
  assert.equal(manchete(acerto({ pista: 3 })), 'Acertei na 3ª pista');
  assert.equal(manchete(acerto({ ajuda: true })), 'Acertei com ajuda');
  assert.equal(manchete(acerto({ chutes: 2 }), 'todas'), 'Acertei no 2º chute');
});
