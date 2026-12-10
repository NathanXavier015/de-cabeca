import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarRecordes } from '../js/comum/armazenamento.js';

const memoria = (inicial = null) => { const m = new Map(inicial ? [['decabeca:recordes', inicial]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const r = (acertos, tempoMs, de = 2016) => ({ sigla: 'CAM', de, ate: 2018, acertos, total: 33, tempoMs, motivo: 'tempo', temporadas: [] });
const hoje = () => '2026-12-15';

test('primeiro resultado vira recorde', () => {
  const rec = criarRecordes(memoria(), hoje);
  assert.deepEqual(rec.registrar(r(12, 95000)), { novo: true, anterior: null });
  assert.deepEqual(rec.ler('CAM', 2016, 2018), { acertos: 12, total: 33, tempoMs: 95000, data: '2026-12-15' });
});
test('mais acertos, ou o mesmo placar em menos tempo', () => {
  const rec = criarRecordes(memoria(), hoje);
  rec.registrar(r(12, 95000));
  assert.equal(rec.registrar(r(10, 50000)).novo, false);
  assert.deepEqual(rec.registrar(r(12, 90000)), { novo: true, anterior: { acertos: 12, total: 33, tempoMs: 95000, data: '2026-12-15' } });
  assert.equal(rec.registrar(r(12, 90000)).novo, false);
});
test('períodos diferentes têm recordes diferentes', () => {
  const rec = criarRecordes(memoria(), hoje);
  rec.registrar(r(12, 95000));
  assert.equal(rec.ler('CAM', 2017, 2018), null);
});
test('sem localStorage: o jogo segue sem recorde', () => {
  const quebrado = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceededError'); } };
  for (const rec of [criarRecordes(quebrado, hoje), criarRecordes(undefined, hoje)]) {
    assert.equal(rec.ler('CAM', 2016, 2018), null);
    assert.deepEqual(rec.registrar(r(12, 95000)), { novo: false, anterior: null });
  }
});
test('dado corrompido é ignorado', () => {
  const rec = criarRecordes(memoria('{oops'), hoje);
  assert.equal(rec.ler('CAM', 2016, 2018), null);
  assert.equal(rec.registrar(r(12, 95000)).novo, true);
});
