import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAVE, assinatura, criarHistoricoDoMix, resumir, situacao } from '../../js/mix/historico.js';

const reg = (o = {}, r = {}) => ({
  mix: 'A+B', chutes: ['A'], dica: null, desistiu: false, noDia: true, ...o,
  resultado: { achados: 1, total: 2, erros: 6, dica: false, completo: false, desistiu: false, ...r },
});

test('sequência: jogado até o fim no próprio dia, com pelo menos um chute', () => {
  const dias = {
    '2027-01-03': reg(),
    '2027-01-04': reg({}, { achados: 2, completo: true }),
    '2027-01-05': reg({}, { achados: 2, completo: true, dica: true }),
  };
  assert.deepEqual(resumir(dias, '2027-01-05'), { sequencia: 3, melhor: 3, completos: 2, semDica: 1, media: 83 });
  assert.equal(resumir({ ...dias, '2027-01-05': reg({ chutes: [] }) }, '2027-01-05').sequencia, 0, 'desistir sem tentar');
  assert.equal(resumir({ ...dias, '2027-01-04': reg({ noDia: false }) }, '2027-01-05').sequencia, 1);
  assert.equal(resumir(dias, '2027-01-06').sequencia, 3, 'ainda dá tempo hoje');
  assert.deepEqual(resumir({}, '2027-01-06'), { sequencia: 0, melhor: 0, completos: 0, semDica: 0, media: 0 });
});
test('partida pela metade não entra nas contas', () => {
  assert.deepEqual(resumir({ '2027-01-05': { ...reg(), resultado: null } }, '2027-01-05'), { sequencia: 0, melhor: 0, completos: 0, semDica: 0, media: 0 });
});
test('a mesma assinatura em qualquer ordem', () => {
  assert.equal(assinatura(['Q2', 'Q10', 'Q1']), 'Q1+Q10+Q2');
});
test('registro estragado é ignorado', () => {
  const bom = reg();
  const guardado = { a: bom, b: { ...bom, chutes: 'A' }, c: reg({}, { total: '2' }), d: { ...bom, resultado: null }, e: { ...bom, dica: 3 } };
  const lidos = [];
  const h = criarHistoricoDoMix({ getItem: (chave) => { lidos.push(chave); return JSON.stringify(guardado); }, setItem() {} });
  assert.deepEqual(Object.keys(h.todos()), ['a', 'd']);
  assert.deepEqual([CHAVE, lidos[0]], ['decabeca:mix', 'decabeca:mix']);
});
test('a lista de anteriores diz como foi', () => {
  assert.deepEqual(situacao(undefined), ['Não jogou', '']);
  assert.deepEqual(situacao({ ...reg(), resultado: null }), ['Começou', 'meio']);
  assert.deepEqual(situacao(reg()), ['Achou 1 de 2', 'erro']);
  assert.deepEqual(situacao(reg({}, { achados: 2, completo: true })), ['Completou', 'acerto']);
});
