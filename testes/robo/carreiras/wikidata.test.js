import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarWikidata } from '../../../robo/carreiras/wikidata.js';

const v = (o) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, { value: String(x) }]));
const Q = (id) => `http://www.wikidata.org/entity/${id}`;
const resposta = (linhas, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify({ results: { bindings: linhas.map(v) } }) });
function fonte(respostas) {
  const pedidos = [];
  const esperas = [];
  const buscar = async (url, opcoes) => { pedidos.push({ url, consulta: new URLSearchParams(opcoes.body).get('query'), opcoes }); return typeof respostas === 'function' ? respostas(pedidos.length, pedidos.at(-1).consulta) : respostas.shift(); };
  return { wd: criarWikidata({ buscar, esperar: async (ms) => { esperas.push(ms); } }), pedidos, esperas };
}

test('passagens: ano, mês só com precisão, jogos; valor desconhecido é descartado', async () => {
  const { wd, pedidos } = fonte([resposta([
    { q: Q('Q1'), t: Q('T1'), i: '2003-07-19T00:00:00Z', pi: 11, f: '2008-01-01T00:00:00Z', pf: 9, j: 145 },
    { q: Q('Q1'), t: Q('T2'), i: '2008-07-01T00:00:00Z', pi: 10 },
    { q: Q('Q1'), t: 'http://www.wikidata.org/.well-known/genid/abc', i: '2010-01-01T00:00:00Z', pi: 9 },
    { q: Q('Q1'), t: Q('T3'), i: 'http://www.wikidata.org/.well-known/genid/x', pi: 9, j: 'http://www.wikidata.org/.well-known/genid/y' },
    { q: Q('Q1'), t: Q('T4'), i: '1990-01-01T00:00:00Z', pi: 8, j: 12 },
  ])]);
  const m = await wd.passagens(['Q1', 'Q2']);
  assert.deepEqual(m.get('Q1'), [
    { time: 'T1', ini: 2003, fim: 2008, mesIni: 7, mesFim: null, jogos: 145 },
    { time: 'T2', ini: 2008, fim: null, mesIni: 7, mesFim: null, jogos: null },
    { time: 'T3', ini: null, fim: null, mesIni: null, mesFim: null, jogos: null },
    { time: 'T4', ini: null, fim: null, mesIni: null, mesFim: null, jogos: 12 },
  ]);
  assert.deepEqual(m.get('Q2'), []);
  assert.equal(pedidos[0].opcoes.method, 'POST');
  assert.equal(pedidos[0].opcoes.headers['User-Agent'], 'robo-escalacoes/1.0');
});
test('passagem repetida pela mesma declaração conta uma vez', async () => {
  const linha = { q: Q('Q1'), t: Q('T1'), i: '2003-01-01T00:00:00Z', pi: 9, f: '2008-01-01T00:00:00Z', pf: 9, j: 145 };
  assert.equal((await fonte([resposta([linha, linha])]).wd.passagens(['Q1'])).get('Q1').length, 1);
});
test('lotes de 250 ids', async () => {
  const { wd, pedidos } = fonte(() => resposta([]));
  await wd.passagens(Array.from({ length: 501 }, (_, k) => `Q${k}`));
  assert.equal(pedidos.length, 3);
});
test('429 e resposta cortada esperam e tentam de novo', async () => {
  const { wd, esperas } = fonte([resposta([], 429), { ok: true, status: 200, text: async () => '{"results":{"bindings":[{"q"' }, resposta([])]);
  await wd.passagens(['Q1']);
  assert.equal(esperas.length, 2);
});
test('desiste depois de 5 tentativas, dizendo o quê e por quê', async () => {
  const { wd, pedidos } = fonte(() => resposta([], 503));
  await assert.rejects(wd.passagens(['Q1']), /Wikidata falhou \(passagens\): 503/);
  assert.equal(pedidos.length, 5);
});
test('erro da consulta (400) não adianta repetir', async () => {
  const { wd, pedidos } = fonte(() => resposta([], 400));
  await assert.rejects(wd.passagens(['Q1']), /400/);
  assert.equal(pedidos.length, 1);
});
test('universo: junta quem tem artigo em português e os mais traduzidos', async () => {
  const { wd } = fonte((_, c) => resposta(c.includes('pt.wikipedia.org')
    ? (c.includes('>= 0 ') ? [{ q: Q('Q1'), f: 3, a: 'https://pt.wikipedia.org/wiki/Fred_%28futebolista%29' }] : [])
    : (c.includes('>= 25 ') ? [{ q: Q('Q1'), f: 3 }, { q: Q('Q2'), f: 40 }] : [])));
  assert.deepEqual([...await wd.universo()], [['Q1', { titulo: 'Fred (futebolista)', idiomas: 3 }], ['Q2', { titulo: null, idiomas: 40 }]]);
});
test('perfis: nomes e nascimento; data só com o ano não serve para casar', async () => {
  const { wd } = fonte([resposta([
    { q: Q('Q1'), n: '1983-10-03T00:00:00Z', pn: 11, ptbr: 'Fred', en: 'Fred' },
    { q: Q('Q2'), n: '1950-01-01T00:00:00Z', pn: 9, en: 'Someone' }])]);
  assert.deepEqual([...await wd.perfis(['Q1', 'Q2'])], [
    ['Q1', { ptbr: 'Fred', pt: null, en: 'Fred', ano: 1983, nascimento: '1983-10-03' }],
    ['Q2', { ptbr: null, pt: null, en: 'Someone', ano: 1950, nascimento: null }]]);
});
test('títulos da Wikipédia viram ids, com aspas e apóstrofos', async () => {
  const { wd, pedidos } = fonte([resposta([{ n: "Samuel Eto'o", q: Q('Q1') }])]);
  assert.deepEqual([...await wd.porTitulos('en', ["Samuel Eto'o", 'O "Rei"'])], [["Samuel Eto'o", 'Q1']]);
  assert.match(pedidos[0].consulta, /"O \\"Rei\\""@en/);
  assert.match(pedidos[0].consulta, /<https:\/\/en\.wikipedia\.org\/>/);
});
test('jogador que virou técnico (profissão preferida: treinador) continua sendo achado', async () => {
  const { wd, pedidos } = fonte(() => resposta([]));
  await wd.universo();
  await wd.porTitulos('en', ['Lothar Matthäus']);
  assert.ok(pedidos.every((p) => p.consulta.includes('p:P106/ps:P106 wd:Q937857') && !p.consulta.includes('wdt:P106')));
});
test('times: nomes, país e que tipo de coisa cada item é', async () => {
  const { wd } = fonte((_n, consulta) => resposta(consulta.includes('P641')
    ? [{ t: Q('Q1'), tipo: 'association football club' }, { t: Q('Q1'), esporte: 'association football' }, { t: Q('Q2'), tipo: 'human' }]
    : [{ t: Q('Q1'), pt: 'Clube Um', en: 'Club One', pais: Q('Q155'), nomeDoPais: 'Brasil' }, { t: Q('Q2'), pt: 'Vasco da Gama' }]));
  const m = await wd.times(['Q1', 'Q2']);
  assert.deepEqual(m.get('Q1'), { ptbr: null, pt: 'Clube Um', en: 'Club One', pais: 'Q155', nomeDoPais: 'Brasil', tipos: ['association football club'], esportes: ['association football'] });
  assert.deepEqual([m.get('Q2').tipos, m.get('Q2').esportes], [['human'], []]);
});
test('edições de torneio: o ano do nome vale mais que o da data', async () => {
  const { wd } = fonte([resposta([
    { e: Q('Q1'), c: Q('Q83145'), n: '2021 Africa Cup of Nations', d: '2022-01-09T00:00:00Z' },
    { e: Q('Q2'), c: Q('Q178750'), n: 'Copa América Centenario', d: '2016-06-03T00:00:00Z' },
    { e: Q('Q3'), c: Q('Q19317'), n: 'FIFA World Cup' },
  ])]);
  assert.deepEqual([...await wd.edicoes()], [['Q1', { torneio: 'Q83145', ano: 2021 }], ['Q2', { torneio: 'Q178750', ano: 2016 }]]);
});
test('goleiros: só os que o Wikidata marca', async () => {
  const { wd, pedidos } = fonte([resposta([{ q: Q('Q2') }])]);
  assert.deepEqual(await wd.goleiros(['Q1', 'Q2']), new Set(['Q2']));
  assert.match(pedidos[0].consulta, /wdt:P413 wd:Q201330/);
});
