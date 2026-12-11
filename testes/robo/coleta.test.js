import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clubePorSigla } from '../../js/config.js';
import { coletarAno } from '../../robo/coleta.js';

const ler = (n) => JSON.parse(readFileSync(new URL(`../fixtures/espn/${n}`, import.meta.url), 'utf8'));
const ev = (id, data, state = 'post') => ({ id, date: `${data}T19:00Z`, competitions: [{ status: { type: { state, completed: state === 'post' } } }] });
function clienteFalso({ agendas = {}, resumos = {}, falhar = false } = {}) {
  const pedidos = [];
  return { pedidos,
    agenda: async (liga, _id, temporada) => { if (falhar) throw new Error('ESPN falhou: 503 teste'); pedidos.push(`agenda ${liga} ${temporada}`); return agendas[`${liga} ${temporada}`] ?? { events: [] }; },
    resumo: async (_liga, id) => { pedidos.push(`resumo ${id}`); return resumos[id] ?? null; } };
}
const cam = clubePorSigla('CAM');

test('busca resumo só de jogo concluído e ainda não guardado', async () => {
  const cliente = clienteFalso({ agendas: { 'bra.1 2024': { events: [ev('699610', '2024-09-22'), ev('2', '2024-12-20', 'pre')] } }, resumos: { '699610': ler('sum_699610.json') } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null });
  assert.deepEqual(b.ligas['bra.1'].map((e) => e.id), ['699610', '2']);
  assert.equal(b.partidas['699610'].titulares, 11);
  assert.ok(cliente.pedidos.includes('resumo 699610') && !cliente.pedidos.includes('resumo 2'));
  const de_novo = clienteFalso({ agendas: { 'bra.1 2024': { events: [ev('699610', '2024-09-22')] } } });
  await coletarAno({ cliente: de_novo, clube: cam, ano: 2024, brutos: b });
  assert.ok(!de_novo.pedidos.includes('resumo 699610'));
});
test('agenda vazia não apaga o que já estava guardado', async () => {
  const antes = { ano: 2024, ligas: { 'bra.1': [{ id: '699610', data: '2024-09-22', estado: 'post', concluido: true }] }, partidas: { '699610': { id: '699610', liga: 'bra.1', data: '2024-09-22', titulares: 11, jogadores: [] } } };
  const b = await coletarAno({ cliente: clienteFalso(), clube: cam, ano: 2024, brutos: structuredClone(antes) });
  assert.deepEqual(b.ligas['bra.1'], antes.ligas['bra.1']);
  assert.deepEqual(b.partidas, antes.partidas);
});
test('continental com temporada deslocada na ESPN', async () => {
  const cliente = clienteFalso({ agendas: {
    'conmebol.libertadores 2010': { events: [ev('a', '2011-02-01'), ev('b', '2011-03-01')] },
    'conmebol.libertadores 2009': { events: [ev('c', '2010-02-10'), ev('d', '2010-05-01')] } } });
  const b = await coletarAno({ cliente, clube: clubePorSigla('FLA'), ano: 2010, brutos: null });
  assert.deepEqual(b.ligas['conmebol.libertadores'].map((e) => e.id), ['c', 'd']);
});
test('resumo inexistente vira partida sem escalação', async () => {
  const cliente = clienteFalso({ agendas: { 'bra.1 2024': { events: [ev('x', '2024-05-01')] } } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null });
  assert.deepEqual(b.partidas.x, { id: 'x', liga: 'bra.1', data: '2024-05-01', titulares: 0, jogadores: [] });
});
test('resumo 404 de jogo dos últimos 7 dias não é gravado como definitivo', async () => {
  const cliente = clienteFalso({ agendas: { 'bra.1 2024': { events: [ev('velho', '2024-12-10'), ev('recente', '2024-12-15')] } } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null, hoje: '2024-12-20' });
  assert.ok(b.partidas.velho);
  assert.equal(b.partidas.recente, undefined);
  assert.deepEqual(b.ligas['bra.1'].map((e) => e.id), ['velho', 'recente']);
  const depois = clienteFalso({ agendas: { 'bra.1 2024': { events: [ev('recente', '2024-12-15')] } }, resumos: { recente: ler('sum_699610.json') } });
  const c = await coletarAno({ cliente: depois, clube: cam, ano: 2024, brutos: b, hoje: '2024-12-21' });
  assert.ok(depois.pedidos.includes('resumo recente') && c.partidas.recente);
});
test('erro da ESPN interrompe a coleta', async () => {
  await assert.rejects(coletarAno({ cliente: clienteFalso({ falhar: true }), clube: cam, ano: 2024, brutos: null }), /ESPN falhou: 503/);
});
test('eventos extras da liga somam à agenda; a agenda vence em id repetido', async () => {
  const cliente = clienteFalso({ agendas: { 'bra.1 2024': { events: [ev('699610', '2024-09-22')] } }, resumos: { x1: ler('sum_699610.json') } });
  const extras = [
    { sigla: 'CAM', ano: 2024, liga: 'bra.1', id: '699610', data: '2024-01-01' }, // repetido: vale a data da agenda
    { sigla: 'CAM', ano: 2024, liga: 'bra.1', id: 'x1', data: '2024-05-01' },
    { sigla: 'CAM', ano: 2023, liga: 'bra.1', id: 'outro-ano', data: '2023-05-01' },
    { sigla: 'FLA', ano: 2024, liga: 'bra.1', id: 'outro-clube', data: '2024-05-01' },
    { sigla: 'CAM', ano: 2024, liga: 'bra.2', id: 'outra-liga', data: '2024-05-01' },
  ];
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null, extras });
  assert.deepEqual(b.ligas['bra.1'], [
    { id: 'x1', data: '2024-05-01', estado: 'post', concluido: true },
    { id: '699610', data: '2024-09-22', estado: 'post', concluido: true },
  ]);
  assert.ok(b.partidas.x1 && !b.partidas['outro-ano'] && !b.partidas['outro-clube']);
  assert.deepEqual(b.ligas['bra.2'].map((e) => e.id), ['outra-liga']); // extra de outra liga fica na própria liga
  assert.equal(cliente.pedidos.filter((p) => p === 'resumo 699610').length, 1);
});
test('extra sem resumo recente segue a regra do 404 recente', async () => {
  const cliente = clienteFalso();
  const extras = [{ sigla: 'CAM', ano: 2024, liga: 'bra.2', id: 'r', data: '2024-12-18' }];
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null, extras, hoje: '2024-12-20' });
  assert.equal(b.partidas.r, undefined);
  assert.deepEqual(b.ligas['bra.2'].map((e) => e.id), ['r']);
});
