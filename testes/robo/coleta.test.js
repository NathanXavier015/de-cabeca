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
    placar: async () => ({ events: [] }),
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

// --- placar anual da liga ---
const evp = (id, data, ano, times = ['7632', '999'], state = 'post') => ({ id, date: `${data}T19:00Z`, season: { year: ano },
  competitions: [{ status: { type: { state, completed: state === 'post' } }, competitors: times.map((t) => ({ team: { id: t } })) }] });
const placar = (...events) => ({ events });
function clienteComPlacar({ placares = {}, agendas = {}, resumos = {} } = {}) {
  const c = clienteFalso({ agendas, resumos });
  c.placar = async (liga, ano) => { c.pedidos.push(`placar ${liga} ${ano}`); return placares[`${liga} ${ano}`] ?? { events: [] }; };
  return c;
}
test('evento do placar ausente da agenda entra e o resumo dele é pedido', async () => {
  const cliente = clienteComPlacar({ agendas: { 'bra.1 2024': { events: [ev('a', '2024-05-01')] } },
    placares: { 'bra.1 2024': placar(evp('a', '2024-05-01', 2024), evp('p1', '2024-06-01', 2024)) }, resumos: { p1: ler('sum_699610.json') } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null });
  assert.deepEqual(b.ligas['bra.1'], [
    { id: 'a', data: '2024-05-01', estado: 'post', concluido: true },
    { id: 'p1', data: '2024-06-01', estado: 'post', concluido: true },
  ]);
  assert.ok(cliente.pedidos.includes('resumo p1') && b.partidas.p1);
});
test('liga nacional: evento do placar com season.year diferente não entra; consulta ANO e ANO+1', async () => {
  const cliente = clienteComPlacar({ placares: {
    'bra.1 2024': placar(evp('de-2023', '2024-01-20', 2023), evp('ok', '2024-05-01', 2024)),
    'bra.1 2025': placar(evp('avancou', '2025-02-01', 2024), evp('de-2025', '2025-04-01', 2025)) } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null, hoje: '2026-01-01' });
  assert.deepEqual(b.ligas['bra.1'].map((e) => e.id), ['ok', 'avancou']);
  assert.ok(cliente.pedidos.includes('placar bra.1 2025'));
});
test('não consulta o placar de ANO+1 quando é depois de hoje', async () => {
  const cliente = clienteComPlacar();
  await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null, hoje: '2024-12-20' });
  assert.ok(cliente.pedidos.includes('placar bra.1 2024') && !cliente.pedidos.includes('placar bra.1 2025'));
});
test('continental: o evento entra pela data, consultando só dates=ANO', async () => {
  const fla = clubePorSigla('FLA');
  const cliente = clienteComPlacar({ placares: { 'conmebol.libertadores 2006': placar(
    evp('lib1', '2006-03-01', 2005, ['819', '5']), evp('lib2', '2007-02-01', 2006, ['819', '5'])) } });
  const b = await coletarAno({ cliente, clube: fla, ano: 2006, brutos: null, hoje: '2026-01-01' });
  assert.deepEqual(b.ligas['conmebol.libertadores'].map((e) => e.id), ['lib1']);
  assert.ok(!cliente.pedidos.includes('placar conmebol.libertadores 2007') && !cliente.pedidos.includes('placar conmebol.libertadores 2005'));
});
test('evento de outro clube não entra (vale o id do time, não o nome)', async () => {
  const cliente = clienteComPlacar({ placares: { 'bra.1 2024': placar(evp('outro', '2024-05-01', 2024, ['1', '2'])) } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null });
  assert.deepEqual(b.ligas['bra.1'], []);
});
test('a agenda vence o placar em id repetido', async () => {
  const cliente = clienteComPlacar({ agendas: { 'bra.1 2024': { events: [ev('a', '2024-05-01', 'post')] } },
    placares: { 'bra.1 2024': placar(evp('a', '2024-05-02', 2024)) } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null });
  assert.deepEqual(b.ligas['bra.1'], [{ id: 'a', data: '2024-05-01', estado: 'post', concluido: true }]);
});
test('id já presente nos brutos do ano vizinho não entra', async () => {
  const cliente = clienteComPlacar({ placares: { 'bra.1 2024': placar(evp('viz', '2024-05-01', 2024), evp('novo', '2024-05-02', 2024)) } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null, idsVizinhos: new Set(['viz']) });
  assert.deepEqual(b.ligas['bra.1'].map((e) => e.id), ['novo']);
  assert.ok(!cliente.pedidos.includes('resumo viz'));
});
test('cliente sem placar funciona', async () => {
  const cliente = clienteFalso({ agendas: { 'bra.1 2024': { events: [ev('a', '2024-05-01')] } } });
  delete cliente.placar;
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null });
  assert.deepEqual(b.ligas['bra.1'].map((e) => e.id), ['a']);
});
test('evento guardado como pré-jogo e que só o placar traz é atualizado na semana seguinte', async () => {
  const antes = { ano: 2024, ligas: { 'bra.1': [{ id: 'p', data: '2024-06-01', estado: 'pre', concluido: false }] }, partidas: {} };
  const cliente = clienteComPlacar({ placares: { 'bra.1 2024': placar(evp('p', '2024-06-01', 2024)) }, resumos: { p: ler('sum_699610.json') } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: antes });
  assert.deepEqual(b.ligas['bra.1'], [{ id: 'p', data: '2024-06-01', estado: 'post', concluido: true }]);
  assert.ok(cliente.pedidos.includes('resumo p') && b.partidas.p);
});
test('o placar não atualiza id que está em idsVizinhos nem o que veio da agenda', async () => {
  const antes = { ano: 2024, ligas: { 'bra.1': [{ id: 'viz', data: '2024-06-01', estado: 'pre', concluido: false }] }, partidas: {} };
  const cliente = clienteComPlacar({ agendas: { 'bra.1 2024': { events: [ev('a', '2024-05-01', 'pre')] } },
    placares: { 'bra.1 2024': placar(evp('viz', '2024-06-01', 2024), evp('a', '2024-05-01', 2024)) } });
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: antes, idsVizinhos: new Set(['viz']) });
  assert.deepEqual(b.ligas['bra.1'].map((e) => [e.id, e.estado]), [['a', 'pre'], ['viz', 'pre']]);
});
test('falha do placar vira lista vazia, é registrada e nada é apagado', async () => {
  const cliente = clienteComPlacar({ agendas: { 'bra.1 2024': { events: [ev('a', '2024-05-01')] } } });
  cliente.placar = async () => { throw new Error('ESPN falhou: 502 teste'); };
  const logs = [];
  const antes = { ano: 2024, ligas: { 'bra.1': [{ id: 'g', data: '2024-04-01', estado: 'post', concluido: true }] }, partidas: { g: { id: 'g', liga: 'bra.1', data: '2024-04-01', titulares: 11, jogadores: [] } } };
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: antes, log: (m) => logs.push(m) });
  assert.deepEqual(b.ligas['bra.1'].map((e) => e.id), ['g', 'a']);
  assert.ok(logs.some((m) => /placar/.test(m) && /502/.test(m)));
});
test('extras x placar: o placar, mais fresco, vale em id repetido', async () => {
  const cliente = clienteComPlacar({ placares: { 'bra.1 2024': placar(evp('x', '2024-05-02', 2024, ['7632', '9'], 'pre')) } });
  const extras = [{ sigla: 'CAM', ano: 2024, liga: 'bra.1', id: 'x', data: '2024-05-01' }];
  const b = await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null, extras });
  assert.deepEqual(b.ligas['bra.1'], [{ id: 'x', data: '2024-05-02', estado: 'pre', concluido: false }]);
});
test('sem hoje, não consulta o placar de ANO+1', async () => {
  const cliente = clienteComPlacar();
  await coletarAno({ cliente, clube: cam, ano: 2024, brutos: null });
  assert.ok(cliente.pedidos.includes('placar bra.1 2024') && !cliente.pedidos.includes('placar bra.1 2025'));
});

test('refazer: baixa de novo o jogo guardado e troca pela extração nova', async () => {
  const cru = clubePorSigla('CRU');
  const guardado = { id: '240876', liga: 'bra.1', data: '2008-07-13', titulares: 14, jogadores: [] };
  const brutos = { ano: 2008, ligas: { 'bra.1': [{ id: '240876', data: '2008-07-13', estado: 'post', concluido: true }] }, partidas: { '240876': guardado } };
  const agendas = { 'bra.1 2008': { events: [ev('240876', '2008-07-13')] } };
  const sem = clienteFalso({ agendas, resumos: { '240876': ler('sum_240876.json') } });
  const igual = await coletarAno({ cliente: sem, clube: cru, ano: 2008, brutos: structuredClone(brutos) });
  assert.ok(!sem.pedidos.includes('resumo 240876'));
  assert.equal(igual.partidas['240876'].titulares, 14);
  const com = clienteFalso({ agendas, resumos: { '240876': ler('sum_240876.json') } });
  const novo = await coletarAno({ cliente: com, clube: cru, ano: 2008, brutos: structuredClone(brutos), refazer: true });
  assert.ok(com.pedidos.includes('resumo 240876'));
  assert.deepEqual([novo.partidas['240876'].titulares, novo.partidas['240876'].jogadores.length], [11, 14]);
});
test('refazer: não troca jogo válido por inválido; sem resumo, fica o antigo', async () => {
  const guardado = { id: 'j', liga: 'bra.1', data: '2024-05-01', titulares: 11, jogadores: [{ id: 'velho', nome: 'Velho', pos: 'G', tit: true, ent: 0, sai: 90 }] };
  const brutos = { ano: 2024, ligas: { 'bra.1': [{ id: 'j', data: '2024-05-01', estado: 'post', concluido: true }] }, partidas: { j: guardado } };
  const agendas = { 'bra.1 2024': { events: [ev('j', '2024-05-01')] } };
  const doze = { header: { id: 'j', competitions: [{ date: '2024-05-01T19:00Z' }] },
    rosters: [{ team: { id: cam.espn }, roster: Array.from({ length: 12 }, (_, i) => ({ athlete: { id: `n${i}` }, starter: true })) }] };
  const pior = await coletarAno({ cliente: clienteFalso({ agendas, resumos: { j: doze } }), clube: cam, ano: 2024, brutos: structuredClone(brutos), refazer: true });
  assert.deepEqual(pior.partidas.j, guardado);
  const sumiu = await coletarAno({ cliente: clienteFalso({ agendas }), clube: cam, ano: 2024, brutos: structuredClone(brutos), refazer: true });
  assert.deepEqual(sumiu.partidas.j, guardado);
});
