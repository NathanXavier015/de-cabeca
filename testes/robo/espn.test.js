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
test('URL do placar anual e 404 vira lista vazia', async () => {
  const f = falso([resposta(200, { events: [1] }), resposta(404)]);
  const c = criarCliente({ buscar: f.buscar, pausaMs: 0 });
  assert.deepEqual(await c.placar('bra.1', 2021), { events: [1] });
  assert.deepEqual(await c.placar('bra.1', 2022), { events: [] });
  assert.equal(f.urls[0], 'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard?dates=2021&limit=1000');
  assert.equal(f.urls.length, 2); // o 404 não gera nova tentativa
});
test('envia o User-Agent do robô', async () => {
  const cab = [];
  const c = criarCliente({ buscar: async (_u, o) => { cab.push(o?.headers); return resposta(200, {}); }, pausaMs: 0 });
  await c.placar('bra.1', 2021);
  assert.equal(cab[0]['User-Agent'], 'robo-escalacoes/1.0');
});
test('placar: o mesmo (liga, ano) é pedido uma vez só por execução', async () => {
  const f = falso([resposta(200, { events: [1] })]);
  const c = criarCliente({ buscar: f.buscar, pausaMs: 0 });
  assert.deepEqual(await c.placar('bra.1', 2021), { events: [1] });
  assert.deepEqual(await c.placar('bra.1', 2021), { events: [1] });
  assert.equal(f.urls.length, 1);
});
test('placar: a falha também fica memorizada (não repete as tentativas na mesma execução)', async () => {
  const f = falso(Array.from({ length: 6 }, () => resposta(502)));
  const c = criarCliente({ buscar: f.buscar, pausaMs: 0, esperar: async () => {} });
  await assert.rejects(c.placar('bra.1', 2021), /ESPN falhou: 502/);
  await assert.rejects(c.placar('bra.1', 2021), /ESPN falhou: 502/);
  assert.equal(f.urls.length, 6);
});

test('atleta: URL da ESPN com lang=pt, User-Agent do robô e 404 devolve null', async () => {
  const cabecalhos = [];
  const f = falso([resposta(200, { dateOfBirth: '2000-12-21T08:00Z' }), resposta(404)]);
  const c = criarCliente({ buscar: async (url, o) => { cabecalhos.push(o.headers); return f.buscar(url); }, pausaMs: 0 });
  assert.deepEqual(await c.atleta('301819'), { dateOfBirth: '2000-12-21T08:00Z' });
  assert.equal(await c.atleta('1'), null);
  assert.deepEqual(f.urls, ['https://sports.core.api.espn.com/v2/sports/soccer/athletes/301819?lang=pt', 'https://sports.core.api.espn.com/v2/sports/soccer/athletes/1?lang=pt']);
  assert.deepEqual(cabecalhos.map((h) => h['User-Agent']), ['robo-escalacoes/1.0', 'robo-escalacoes/1.0']);
});

test('tabela: URL da classificação da temporada e 404 devolve null', async () => {
  const f = falso([resposta(200, { children: [] }), resposta(404)]);
  const c = criarCliente({ buscar: f.buscar, pausaMs: 0 });
  assert.deepEqual(await c.tabela('bra.1', 2026), { children: [] });
  assert.equal(await c.tabela('bra.1', 1990), null);
  assert.deepEqual(f.urls, ['https://site.api.espn.com/apis/v2/sports/soccer/bra.1/standings?season=2026',
    'https://site.api.espn.com/apis/v2/sports/soccer/bra.1/standings?season=1990']);
});
