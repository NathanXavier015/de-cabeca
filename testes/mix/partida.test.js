import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ERROS, criarPartida } from '../../js/mix/partida.js';

test('achar todos encerra na hora', () => {
  const p = criarPartida(['A', 'B', 'C']);
  assert.deepEqual(['B', 'X', 'X', 'B', 'A', 'C', 'Y'].map((t) => p.chutar(t)), ['certo', 'errado', 'repetido', 'repetido', 'certo', 'certo', 'encerrada']);
  assert.deepEqual(p.achados(), ['B', 'A', 'C']);
  assert.deepEqual(p.resultado(), { achados: 3, total: 3, erros: 1, dica: false, completo: true, desistiu: false });
});
test('o 6º erro encerra; desistir também', () => {
  assert.equal(MAX_ERROS, 6);
  const p = criarPartida(['A', 'B', 'C']);
  for (const t of ['1', '2', '3', '4', '5']) p.chutar(t);
  assert.deepEqual([p.encerrada(), p.resultado()], [false, null]);
  p.chutar('6');
  assert.deepEqual([p.encerrada(), p.resultado().completo, p.resultado().desistiu], [true, false, false]);
  assert.equal(p.usarDica('A'), 'encerrada');
  const q = criarPartida(['A', 'B', 'C']);
  q.desistir();
  assert.equal(q.resultado().desistiu, true);
});
test('desistir depois do fim não muda o resultado', () => {
  const p = criarPartida(['A']);
  p.chutar('A');
  p.desistir();
  assert.deepEqual([p.resultado().completo, p.resultado().desistiu], [true, false]);
});
test('o total só existe depois da dica', () => {
  const p = criarPartida(['A', 'B', 'C']);
  p.chutar('A');
  assert.equal(p.faltam(), null);
  assert.equal(p.usarDica('A'), 'achado');
  assert.equal(p.faltam(), null, 'peça de time já achado não gasta');
  assert.equal(p.usarDica('B'), 'ok');
  assert.deepEqual([p.dica(), p.faltam()], ['B', 2]);
  assert.equal(p.usarDica('C'), 'usada');
  p.chutar('B');
  assert.equal(p.faltam(), 1);
});
test('volta de onde parou, e o gabarito corrigido reconta os chutes', () => {
  const p = criarPartida(['A', 'B', 'C']);
  p.chutar('A');
  p.chutar('D');
  p.usarDica('B');
  assert.deepEqual(criarPartida(['A', 'B', 'C'], p.estado()).estado(), p.estado());
  const corrigida = criarPartida(['A', 'D', 'E'], p.estado());
  assert.deepEqual([corrigida.achados(), corrigida.erros(), corrigida.dica()], [['A', 'D'], 0, null], 'dica de um time que saiu é devolvida');
});
test('guarda depois de quantos chutes a dica foi pedida', () => {
  const p = criarPartida(['A', 'B', 'C']);
  assert.equal(p.estado().dicaApos, null);
  p.chutar('A'); p.chutar('X'); p.usarDica('B'); p.chutar('B');
  assert.equal(p.estado().dicaApos, 2);
  assert.equal(criarPartida(['A', 'B', 'C'], p.estado()).estado().dicaApos, 2, 'recarregar não perde');
  assert.equal(criarPartida(['A', 'B'], { chutes: ['A'], dica: 'B', desistiu: false }).estado().dicaApos, null, 'partida de antes');
  assert.equal(criarPartida(['A', 'D'], p.estado()).estado().dicaApos, null, 'a dica devolvida leva a hora junto');
});
