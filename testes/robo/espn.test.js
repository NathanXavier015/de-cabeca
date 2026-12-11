import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarCliente } from '../../robo/espn.js';

const resposta = (status, corpo = {}) => ({ ok: status < 400, status, json: async () => corpo });
function falso(respostas) {
  const urls = [];
  return { urls, buscar: async (url) => { urls.push(url); const r = respostas.shift(); if (r instanceof Error) throw r; return r; } };
}

test('URL da agenda e JSON devolvido', async () => {
  const f = falso([resposta(200, { events: [] })]);
  const c = criarCliente({ buscar: f.buscar, pausaMs: 0 });
  assert.deepEqual(await c.agenda('bra.1', '7632', 2024), { events: [] });
  assert.deepEqual(f.urls, ['https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/teams/7632/schedule?season=2024']);
});
test('erro 500: tenta 6 vezes, com espera crescente, e desiste com erro claro', async () => {
  const esperas = [];
  const f = falso(Array.from({ length: 6 }, () => resposta(500)));
  const c = criarCliente({ buscar: f.buscar, pausaMs: 0, esperar: async (ms) => esperas.push(ms) });
  await assert.rejects(c.agenda('bra.1', '7632', 2024), /ESPN falhou: 500/);
  assert.equal(f.urls.length, 6);
  assert.deepEqual(esperas, [2000, 5000, 15000, 30000, 30000]);
});
test('esperas entre tentativas podem ser trocadas (testes sem demora)', async () => {
  const esperas = [];
  const f = falso(Array.from({ length: 6 }, () => resposta(503)));
  const c = criarCliente({ buscar: f.buscar, pausaMs: 0, esperasMs: [0, 0, 0, 0, 0], esperar: async (ms) => esperas.push(ms) });
  await assert.rejects(c.agenda('bra.1', '7632', 2024), /ESPN falhou: 503/);
  assert.deepEqual(esperas, [0, 0, 0, 0, 0]);
});
test('cada requisição leva um limite de 30 s, e estourar o tempo é falha com nova tentativa', async () => {
  const sinais = [];
  const buscar = async (_url, opcoes) => {
    sinais.push(opcoes?.signal);
    if (sinais.length === 1) throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    return resposta(200, { events: [] });
  };
  const c = criarCliente({ buscar, pausaMs: 0, esperar: async () => {} });
  assert.deepEqual(await c.agenda('bra.1', '7632', 2024), { events: [] });
  assert.equal(sinais.length, 2);
  assert.ok(sinais.every((s) => s instanceof AbortSignal));
});
test('resumo 404 vira null, sem nova tentativa', async () => {
  const f = falso([resposta(404)]);
  const c = criarCliente({ buscar: f.buscar, pausaMs: 0 });
  assert.equal(await c.resumo('bra.1', '1'), null);
  assert.deepEqual(f.urls, ['https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/summary?event=1']);
});
test('erro de rede conta como tentativa', async () => {
  const f = falso([new Error('ECONNRESET'), resposta(200, { events: [] })]);
  const c = criarCliente({ buscar: f.buscar, pausaMs: 0, esperar: async () => {} });
  assert.deepEqual(await c.agenda('bra.1', '7632', 2024), { events: [] });
  assert.equal(f.urls.length, 2);
});
