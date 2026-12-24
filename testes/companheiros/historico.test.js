import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comoComecou, criarHistorico, resumir } from '../../js/companheiros/historico.js';

const CHAVE = 'decabeca:companheiros';
const armazem = (inicial = {}) => {
  const m = new Map(Object.entries(inicial));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m };
};
const registro = (resultado = null, noDia = true) => ({ resposta: 'X', lances: ['A', null], resultado, noDia });
const acerto = (pista = 1, noDia = true) => registro({ acertou: true, pista, ajuda: pista === null, chutes: 1 }, noDia);
const erro = registro({ acertou: false, pista: null, ajuda: false, chutes: 3 });

test('guarda e lê por dia', () => {
  const a = armazem();
  criarHistorico(a).guardar('2027-01-05', registro());
  const h = criarHistorico(a);
  assert.deepEqual(h.ler('2027-01-05'), registro());
  assert.equal(h.ler('2027-01-04'), null);
  assert.deepEqual(h.todos(), { '2027-01-05': registro() });
});
test('dado estragado não derruba o jogo', () => {
  assert.deepEqual(criarHistorico(armazem({ [CHAVE]: '{oi' })).todos(), {});
  const ruins = { a: null, b: 'x', c: { lances: [] }, d: { ...registro(), lances: 'A' }, e: { ...registro(), lances: [1] }, f: { ...registro(), resultado: 'sim' } };
  const h = criarHistorico(armazem({ [CHAVE]: JSON.stringify({ ...ruins, ok: registro() }) }));
  assert.deepEqual(h.todos(), { ok: registro() });
});
test('sem armazenamento, vale a memória', () => {
  const lanca = { getItem() { throw new Error('não pode'); }, setItem() { throw new Error('cheio'); } };
  for (const a of [lanca, undefined]) {
    const h = criarHistorico(a);
    h.guardar('2027-01-05', registro());
    assert.deepEqual(h.ler('2027-01-05'), registro());
  }
});
test('duas abas: guardar um dia não apaga o que a outra guardou', () => {
  const a = armazem();
  const [x, y] = [criarHistorico(a), criarHistorico(a)];
  x.ler('2027-01-04');
  y.guardar('2027-01-04', acerto());
  x.guardar('2027-01-05', acerto());
  assert.deepEqual(Object.keys(criarHistorico(a).todos()), ['2027-01-04', '2027-01-05']);
});
test('sequência de dias seguidos com acerto', () => {
  const tres = { '2027-01-03': acerto(), '2027-01-04': acerto(null), '2027-01-05': acerto(4) };
  const seq = (r, hoje) => { const { sequencia, melhor } = resumir(r, hoje); return [sequencia, melhor]; };
  assert.deepEqual(seq(tres, '2027-01-05'), [3, 3]);
  assert.deepEqual(seq(tres, '2027-01-06'), [3, 3], 'ainda dá tempo de jogar hoje');
  assert.deepEqual(seq({ ...tres, '2027-01-06': registro() }, '2027-01-06'), [3, 3], 'começou e não terminou');
  assert.deepEqual(seq({ ...tres, '2027-01-06': erro }, '2027-01-06'), [0, 3]);
  assert.deepEqual(seq(tres, '2027-01-07'), [0, 3]);
  assert.deepEqual(seq({ ...tres, '2027-01-04': acerto(2, false) }, '2027-01-05'), [1, 1], 'jogado depois não conta');
  assert.deepEqual(seq({}, '2027-01-05'), [0, 0]);
});
test('quantas vezes acertou em cada pista', () => {
  const r = resumir({ '2026-12-01': acerto(1), '2026-12-03': acerto(3), '2026-12-05': acerto(3, false), '2026-12-07': acerto(null), '2026-12-09': erro, '2026-12-11': registro(), lixo: acerto(1) }, '2027-01-05');
  assert.deepEqual([r.porPista, r.ajuda, r.erros], [{ 1: 1, 2: 0, 3: 2, 4: 0, 5: 0 }, 1, 1]);
});
test('quem começou antes de o desafio ganhar uma pista continua com as de antes', () => {
  const pistas = ['T5', 'T1', 'T2', 'T3', 'T4'].map((idTime) => ({ idTime }));
  const ganhou = { resposta: { id: 'Q1' }, pistas, acrescentada: 'T5' };
  const times = (registro, desafio = ganhou) => comoComecou(desafio, registro).pistas.map((p) => p.idTime).join(' ');
  assert.equal(times(null), 'T5 T1 T2 T3 T4', 'quem chega agora joga com as cinco');
  assert.equal(times({ resposta: 'Q1', lances: ['Q9'] }), 'T1 T2 T3 T4', 'registro de antes da mudança');
  assert.equal(times({ resposta: 'Q1', lances: ['Q9'], pistas: 4 }), 'T1 T2 T3 T4');
  assert.equal(times({ resposta: 'Q1', lances: ['Q9'], pistas: 5 }), 'T5 T1 T2 T3 T4');
  assert.equal(times({ resposta: 'Q2', lances: ['Q9'] }), 'T5 T1 T2 T3 T4', 'era outro jogador');
  const { acrescentada, ...igual } = ganhou;
  assert.equal(times({ resposta: 'Q1', lances: ['Q9'] }, igual), 'T5 T1 T2 T3 T4', 'desafio que nunca mudou');
});
