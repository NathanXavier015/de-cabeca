import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerAjustes } from '../../../robo/companheiros/ajustes.js';

test('marcar e trocar; comentário e linha vazia não contam', () => {
  const a = lerAjustes('# exemplo\nacao;data;jogador;motivo\n\nmarcar;2027-01-29;Q178649;aniversário do Romário\ntrocar;2027-02-03;Q1;pista errada\ntrocar;2027-02-03;Q2;');
  assert.deepEqual([...a.marcar], [['2027-01-29', 'Q178649']]);
  assert.deepEqual([...a.trocar], [['2027-02-03', new Set(['Q1', 'Q2'])]]);
});
test('linha errada diz onde está o erro', () => {
  for (const ruim of ['marca;2027-01-29;Q1;', 'marcar;2027-02-30;Q1;', 'marcar;29/01/2027;Q1;', 'marcar;2027-01-29;Romário;', 'marcar;2027-01-29']) {
    assert.throws(() => lerAjustes(`acao;data;jogador;motivo\n${ruim}`), /ajustes\.csv, linha 2 inválida/, ruim);
  }
});
