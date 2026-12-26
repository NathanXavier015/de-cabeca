import test from 'node:test';
import assert from 'node:assert/strict';
import { listarParaCriar } from '../../../ferramentas/mix/preparar-criar.mjs';

const clubes = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'].map((q) => [q, q, []]);

test('os mais conhecidos e os que já têm escudo grande, por fama; seleção e recorte ruim ficam fora', () => {
  assert.deepEqual(listarParaCriar({ clubes, quantos: 2, imagens: ['Q4', 'Q99'], fora: ['Q2'] }), ['Q1', 'Q4']);
});
test('do clube com mais de um escudo, o mais novo', () => {
  assert.deepEqual(listarParaCriar({ clubes, quantos: 1, imagens: ['Q1', 'Q1-2', 'Q1-3'], fora: ['Q1-3'] }), ['Q1-2']);
});
