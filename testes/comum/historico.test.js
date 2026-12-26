import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarHistorico } from '../../js/comum/historico.js';

test('só entra registro que o jogo reconhece', () => {
  const guardado = JSON.stringify({ a: { ok: true }, b: { ok: false }, c: null });
  const h = criarHistorico({ getItem: () => guardado, setItem() {} }, 'x', (r) => r?.ok === true);
  assert.deepEqual(h.todos(), { a: { ok: true } });
});
