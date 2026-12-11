// testes/robo/homonimos.test.js — fusão de ids da mesma pessoa e detalhe dos homônimos (sem rede).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clubePorSigla } from '../../js/config.js';
import { atualizar, conferirTemporadas } from '../../robo/atualizar.js';
import { consultarNascimentos } from '../../robo/atletas.js';
import { lerCorrecoes } from '../../robo/correcoes.js';
import { anotarDetalhes, candidatosDeNascimento, fusoesAutomaticas, idsHomonimos, nascimentosPlausiveis, primeirasAparicoes } from '../../robo/homonimos.js';
import { publicarClube } from '../../robo/publicar.js';

const gre = clubePorSigla('GRE');
const ONZE = ['g', 'd1', 'd2', 'd3', 'd4', 'm1', 'm2', 'm3', 'm4', 'a1', 'a2'];
const POS = { g: 'G', d: 'CD', m: 'CM', a: 'CF' };

// 20 jogos de 11 titulares. "a2" vira `quemA2(i)`; com `juntos`, "m4" vira "x2" em todos os jogos (x e x2 sempre juntos).
function brutos({ quemA2, juntos = false, ano = 2007 }) {
  const eventos = [], partidas = {};
  for (let i = 0; i < 20; i++) {
    const id = `e${i}`, data = `${ano}-05-${String(1 + i).padStart(2, '0')}`;
    eventos.push({ id, data, estado: 'post', concluido: true });
    const quem = ONZE.map((j) => (j === 'a2' ? quemA2(i) : juntos && j === 'm4' ? 'x2' : j));
    const jogadores = quem.map((j) => ({ id: j, nome: j === 'x' || j === 'x2' ? 'Patricio' : j.toUpperCase(), pos: j === 'x2' && juntos ? 'CM' : POS[j[0]] ?? 'CF', tit: true, ent: 0, sai: 90 }));
    partidas[id] = { id, liga: 'bra.1', data, titulares: 11, jogadores };
  }
  return { ano, ligas: { 'bra.1': eventos }, partidas };
}
// x joga 2007 e x2 joga 2008 (cada temporada tem só um dos dois no time).
const doisAnos = () => new Map([[2007, brutos({ quemA2: () => 'x', ano: 2007 })], [2008, brutos({ quemA2: () => 'x2', ano: 2008 })]]);
const trocaDeId = () => brutos({ quemA2: (i) => (i < 12 ? 'x' : 'x2') }); // x: 12 jogos, x2: 8
const nasc = (o) => Object.fromEntries(Object.entries(o).map(([id, n]) => [id, { nascimento: n }]));
const nomes = new Map([['x', { nome: 'Patrício' }], ['x2', { nome: 'Patricio' }], ['x2-GRE', { nome: 'Patricio' }], ['g', { nome: 'G' }]]);
const fusoes = (b, nascimentos, correcoes = []) => fusoesAutomaticas({ sigla: 'GRE', brutosPorAno: new Map([[2007, b]]), nomes, nascimentos: nasc(nascimentos), correcoes });

test('fusão: mesmo nome normalizado, mesmo nascimento e nunca no mesmo jogo; destino é o id com mais jogos', () => {
  assert.deepEqual(fusoes(trocaDeId(), { x: '1990-05-05', x2: '1990-05-05' }), [{ sigla: 'GRE', ano: '*', origem: 'x2', destino: 'x' }]);
});
test('sem fusão: nascimento diferente, nulo ou ausente', () => {
  assert.deepEqual(fusoes(trocaDeId(), { x: '1990-05-05', x2: '1991-05-05' }), []);
  assert.deepEqual(fusoes(trocaDeId(), { x: '1990-05-05', x2: null }), []);
  assert.deepEqual(fusoes(trocaDeId(), { x: null, x2: null }), []);
  assert.deepEqual(fusoes(trocaDeId(), { x: '1990-05-05' }), []);
});
test('sem fusão: os dois aparecem no mesmo jogo', () => {
  assert.deepEqual(fusoes(brutos({ quemA2: () => 'x', juntos: true }), { x: '1990-05-05', x2: '1990-05-05' }), []);
});
test('sem fusão: nomes diferentes com o mesmo nascimento', () => {
  const n = new Map([['x', { nome: 'Patrício' }], ['x2', { nome: 'Outro Nome' }]]);
  const f = fusoesAutomaticas({ sigla: 'GRE', brutosPorAno: new Map([[2007, trocaDeId()]]), nomes: n, nascimentos: nasc({ x: '1990-05-05', x2: '1990-05-05' }), correcoes: [] });
  assert.deepEqual(f, []);
});
test('o CSV explícito vence: nada de fusão que o contrarie, nem com id separado', () => {
  const n = { x: '1990-05-05', x2: '1990-05-05' };
  assert.deepEqual(fusoes(trocaDeId(), n, lerCorrecoes('GRE;2007;x2;outro\n')), []);
  assert.deepEqual(fusoes(trocaDeId(), n, lerCorrecoes('GRE;2007;x;x-GRE\n')), []);
  // linha do CSV no mesmo sentido não atrapalha (vale a de um ano; a automática cobre os outros anos)
  assert.deepEqual(fusoes(trocaDeId(), n, lerCorrecoes('GRE;2007;x2;x\n')), [{ sigla: 'GRE', ano: '*', origem: 'x2', destino: 'x' }]);
  // CSV em sentido contrário: o destino do CSV continua sendo o destino
  assert.deepEqual(fusoes(trocaDeId(), n, lerCorrecoes('GRE;2007;x;x2\n')), [{ sigla: 'GRE', ano: '*', origem: 'x', destino: 'x2' }]);
  assert.equal(fusoes(trocaDeId(), n, lerCorrecoes('FLA;2007;x2;outro\n')).length, 1); // linha de outro clube não vale
  const b = trocaDeId();
  for (const p of Object.values(b.partidas)) for (const j of p.jogadores) if (j.id === 'x2') j.id = 'x2-GRE';
  assert.deepEqual(fusoes(b, { x: '1990-05-05', 'x2-GRE': '1990-05-05' }), []);
});

const publicar = (b, nascimentos) => publicarClube({ clube: gre, brutosPorAno: b instanceof Map ? b : new Map([[2007, b]]), hoje: '2009-03-01', publicados: new Set(),
  apelidos: new Map(), wikidata: {}, nascimentos: nasc(nascimentos) });
test('publicar funde os ids antes de somar os minutos e é determinístico', () => {
  const n = { x: '1990-05-05', x2: '1990-05-05' };
  const a = publicar(doisAnos(), n);
  assert.deepEqual(a.temporadas.map((t) => t.time.filter((v) => v.pos === 'ATA').map((v) => v.id).sort()), [['a1', 'x'], ['a1', 'x']]);
  assert.equal(a.temporadas[1].time.find((v) => v.id === 'x').min, 20 * 90);
  assert.equal(a.jogadores.x2, undefined);
  assert.equal(a.jogadores.x.detalhe, undefined);
  assert.deepEqual(publicar(doisAnos(), n), a);
  assert.deepEqual(publicar(doisAnos(), { x: '1990-05-05', x2: '1991-05-05' }).temporadas[1].time.map((v) => v.id).includes('x2'), true);
});
test('publicar sem a mesma data não funde e distingue os homônimos com detalhe', () => {
  const c = publicar(brutos({ quemA2: () => 'x', juntos: true }), { x: '1990-05-05', x2: '1991-01-02' });
  assert.equal(c.jogadores.x.detalhe, 'atacante, n. 1990');
  assert.equal(c.jogadores.x2.detalhe, 'meia, n. 1991');
  assert.equal(c.jogadores.g.detalhe, undefined);
});

const T = (ano, ...ids) => ({ ano, time: ids.map(([id, pos, min = 1000]) => ({ id, pos, min })) });
const J = (...ids) => Object.fromEntries(ids.map((id) => [id, { nome: 'Matheus Pereira', outros: [] }]));
test('detalhe: só homônimos; com data usa o ano de nascimento e a posição mais frequente', () => {
  const jogadores = { ...J('a', 'b'), c: { nome: 'Cássio', outros: [] } };
  const temporadas = [T(2021, ['a', 'DEF'], ['c', 'GOL']), T(2023, ['b', 'MEI']), T(2024, ['b', 'MEI'])];
  const r = anotarDetalhes(jogadores, temporadas, nasc({ a: '2000-12-21T08:00Z'.slice(0, 10), b: '1996-05-05' }));
  assert.equal(r.a.detalhe, 'defensor, n. 2000');
  assert.equal(r.b.detalhe, 'meia, n. 1996');
  assert.equal(r.c.detalhe, undefined);
  assert.deepEqual(jogadores.a, { nome: 'Matheus Pereira', outros: [] }); // não altera a entrada
});
test('detalhe sem data: anos no clube, intervalo se contínuo', () => {
  const jogadores = J('a', 'b', 'c');
  const temporadas = [T(2008, ['a', 'GOL']), T(2009, ['a', 'GOL']), T(2010, ['a', 'GOL']), T(2021, ['b', 'ATA']), T(2012, ['c', 'MEI']), T(2014, ['c', 'MEI'])];
  const r = anotarDetalhes(jogadores, temporadas, {});
  assert.equal(r.a.detalhe, 'goleiro, 2008–2010 no clube');
  assert.equal(r.b.detalhe, 'atacante, 2021 no clube');
  assert.equal(r.c.detalhe, 'meia, 2012, 2014 no clube');
  assert.equal(anotarDetalhes(J('a', 'b'), [T(2021, ['a', 'DEF']), T(2022, ['b', 'DEF'])], nasc({ a: null, b: null })).a.detalhe, 'defensor, 2021 no clube');
});
test('detalhe: se dois homônimos ficariam iguais, acrescenta os anos no clube', () => {
  const r = anotarDetalhes(J('a', 'b'), [T(2015, ['a', 'DEF']), T(2020, ['b', 'DEF'])], nasc({ a: '1990-01-01', b: '1990-06-06' }));
  assert.equal(r.a.detalhe, 'defensor, n. 1990, 2015 no clube');
  assert.equal(r.b.detalhe, 'defensor, n. 1990, 2020 no clube');
});
test('detalhe: grupo de três ids com a mesma posição, cada um com o seu texto', () => {
  const r = anotarDetalhes(J('a', 'b', 'c'), [T(2010, ['a', 'DEF']), T(2011, ['b', 'DEF']), T(2012, ['c', 'DEF'])], nasc({ a: '1983-01-01', b: '1984-01-01', c: null }));
  assert.deepEqual([r.a.detalhe, r.b.detalhe, r.c.detalhe], ['defensor, n. 1983', 'defensor, n. 1984', 'defensor, 2012 no clube']);
});

test('ids homônimos: nome igual depois de normalizar', () => {
  const j = { a: { nome: 'Matheus Pereira' }, b: { nome: 'matheus  PEREIRA' }, c: { nome: 'Outro' } };
  assert.deepEqual(idsHomonimos(j), ['a', 'b']);
});

const todos = (b) => new Map([[2007, b]]);
test('candidatos a consulta: homônimos que nunca jogam juntos e dividem uma temporada, mesmo fora do XI', () => {
  assert.deepEqual(candidatosDeNascimento({ brutosPorAno: todos(trocaDeId()), nomes }), ['x', 'x2']);
  assert.deepEqual(candidatosDeNascimento({ brutosPorAno: todos(brutos({ quemA2: () => 'x', juntos: true })), nomes }), []); // jogam juntos
  assert.deepEqual(candidatosDeNascimento({ brutosPorAno: doisAnos(), nomes: new Map([...nomes, ['x2', { nome: 'Outro' }]]) }), []); // nomes diferentes
  assert.deepEqual(candidatosDeNascimento({ brutosPorAno: doisAnos(), nomes }), []); // x e x2 em temporadas diferentes: não muda XI
  const hifen = trocaDeId();
  for (const p of Object.values(hifen.partidas)) for (const j of p.jogadores) if (j.id === 'x2') j.id = 'x2-GRE';
  assert.deepEqual(candidatosDeNascimento({ brutosPorAno: todos(hifen), nomes: new Map([...nomes, ['x2-GRE', { nome: 'Patricio' }]]) }), []);
});

test('nascimento impossível (menos de 15 anos na primeira aparição no clube) vale como desconhecido', () => {
  const b = todos(trocaDeId()); // primeira partida: 2007-05-01
  const r = nascimentosPlausiveis(b, nasc({ x: '1993-01-01', x2: '1992-05-01', g: '1991-12-31' }));
  assert.deepEqual(r, { x: { nascimento: null }, x2: { nascimento: '1992-05-01' }, g: { nascimento: '1991-12-31' } });
  const dois = publicar(trocaDeId(), { x: '1993-01-01', x2: '1993-01-01' }); // data impossível: não funde
  assert.equal(dois.temporadas[0].time.find((v) => v.id === 'x').min, 12 * 90);
  const c = publicar(brutos({ quemA2: () => 'x', juntos: true }), { x: '1993-01-01', x2: '1980-01-01' });
  assert.equal(c.jogadores.x.detalhe, 'atacante, 2007 no clube');
  assert.equal(c.jogadores.x2.detalhe, 'meia, n. 1980');
});

test('nascimento impossível também pela primeira aparição em qualquer clube (id compartilhado entre brutos)', () => {
  const b = todos(trocaDeId()); // neste clube o id x só aparece em 2007
  const outro = new Map([[2006, { ano: 2006, ligas: {}, partidas: { z: { id: 'z', data: '2006-03-01', jogadores: [{ id: 'x' }] } } }]]);
  const primeiras = primeirasAparicoes([b, outro]);
  assert.equal(primeiras.get('x'), '2006-03-01');
  assert.equal(nascimentosPlausiveis(b, nasc({ x: '1991-08-04' }), primeiras).x.nascimento, null); // 14 anos em 2006
  assert.equal(nascimentosPlausiveis(b, nasc({ x: '1991-08-04' })).x.nascimento, '1991-08-04'); // sem os outros clubes, parecia ok
  const c = publicarClube({ clube: gre, brutosPorAno: b, hoje: '2008-03-01', publicados: new Set(), apelidos: new Map(), wikidata: {}, nascimentos: nasc({ x: '1991-08-04' }), primeiras });
  assert.ok(c.temporadas.length === 1);
});
test('fusão de três ids: as duas origens também não podem ter jogado juntas', () => {
  // a: 10 jogos, b: 6, c: 5; b e c dividem o jogo e1 (então c não entra) e nenhum dos dois joga com a
  const b = { ano: 2007, ligas: {}, partidas: {} };
  const jog = (id) => ({ id, nome: 'Patricio' });
  for (let i = 0; i < 10; i++) b.partidas[`a${i}`] = { jogadores: [jog('a')] };
  for (let i = 0; i < 6; i++) b.partidas[`b${i}`] = { jogadores: [jog('b')] };
  for (let i = 0; i < 5; i++) b.partidas[`c${i}`] = { jogadores: [jog('c')] };
  b.partidas.b0.jogadores.push(jog('c'));
  const n = new Map([['a', { nome: 'Patricio' }], ['b', { nome: 'Patricio' }], ['c', { nome: 'Patricio' }]]);
  const f = fusoesAutomaticas({ sigla: 'GRE', brutosPorAno: new Map([[2007, b]]), nomes: n, nascimentos: nasc({ a: '1990-01-01', b: '1990-01-01', c: '1990-01-01' }), correcoes: [] });
  assert.deepEqual(f, [{ sigla: 'GRE', ano: '*', origem: 'b', destino: 'a' }]);
  delete b.partidas.b0.jogadores[1]; b.partidas.b0.jogadores.length = 1; // sem o jogo comum, os três viram um
  assert.deepEqual(fusoesAutomaticas({ sigla: 'GRE', brutosPorAno: new Map([[2007, b]]), nomes: n, nascimentos: nasc({ a: '1990-01-01', b: '1990-01-01', c: '1990-01-01' }), correcoes: [] })
    .map((x) => `${x.origem}>${x.destino}`), ['b>a', 'c>a']);
});

test('consultar nascimentos: data, sem data e 404 (sem rede real)', async () => {
  const pedidos = [];
  const cliente = { atleta: async (id) => { pedidos.push(id); return id === '1' ? { dateOfBirth: '2000-12-21T08:00Z' } : id === '2' ? {} : null; } };
  assert.deepEqual(await consultarNascimentos(['1', '2', '3'], cliente), { 1: { nascimento: '2000-12-21' }, 2: { nascimento: null }, 3: { nascimento: null } });
  assert.deepEqual(pedidos, ['1', '2', '3']);
});
test('consultar nascimentos: id que falha é pulado e não vai para o cache; o resto segue', async () => {
  const cliente = { atleta: async (id) => { if (id === '2') throw new Error('ESPN falhou: 503'); return { dateOfBirth: '1990-01-01T00:00Z' }; } };
  const avisos = [];
  assert.deepEqual(await consultarNascimentos(['1', '2', '3'], cliente, { log: (m) => avisos.push(m) }), { 1: { nascimento: '1990-01-01' }, 3: { nascimento: '1990-01-01' } });
  assert.equal(avisos.length, 1);
});
test('consultar nascimentos: para depois de 5 falhas seguidas; um sucesso zera a conta', async () => {
  const pedidos = [];
  const ids = ['1', '2', '3', '4', '5', '6', '7', '8'];
  const sempre = { atleta: async (id) => { pedidos.push(id); throw new Error('ESPN falhou: 503'); } };
  assert.deepEqual(await consultarNascimentos(ids, sempre), {});
  assert.deepEqual(pedidos, ['1', '2', '3', '4', '5']);
  pedidos.length = 0;
  const alterna = { atleta: async (id) => { pedidos.push(id); if (Number(id) % 5 !== 0) throw new Error('x'); return {}; } };
  const r = await consultarNascimentos(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], alterna);
  assert.deepEqual(Object.keys(r), ['5', '10']);
  assert.equal(pedidos.length, 11);
});
test('conferir temporadas: aborta se uma temporada publicada sumiu', () => {
  const clube = { sigla: 'GRE' };
  assert.throws(() => conferirTemporadas([{ clube, publicados: new Set([2007]), novo: { temporadas: [{ ano: 2008 }] } }]), /temporada publicada sem dados brutos: GRE 2007/);
  assert.throws(() => conferirTemporadas([{ clube, publicados: new Set([2007]), novo: null }]), /GRE 2007/);
  conferirTemporadas([{ clube, publicados: new Set([2007]), novo: { temporadas: [{ ano: 2007 }] } }]);
});

// Integração: brutos já gravados, sem coleta, cliente falso.
const wikidataVazio = async () => ({ ok: true, status: 200, json: async () => ({ results: { bindings: [] } }) });
function raizComBrutos(porAno) {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  mkdirSync(join(raiz, 'dados/brutos/GRE'), { recursive: true });
  for (const [ano, b] of porAno) writeFileSync(join(raiz, `dados/brutos/GRE/${ano}.json`), JSON.stringify(b));
  return raiz;
}
const lerJson = (raiz, p) => JSON.parse(readFileSync(join(raiz, p), 'utf8'));
const rodar = (raiz, atleta) => atualizar({ raiz, cliente: { atleta }, siglas: ['GRE'], anos: [], hoje: '2009-03-01', buscarWikidata: wikidataVazio, log: () => {} });
test('robô: consulta só homônimos fora do cache, grava dados/atletas.json e republica fundido', async () => {
  const raiz = raizComBrutos(new Map([[2007, trocaDeId()]]));
  const pedidos = [];
  const atleta = async (id) => { pedidos.push(id); return { dateOfBirth: '1990-05-05T08:00Z' }; };
  await rodar(raiz, atleta);
  assert.deepEqual(pedidos.sort(), ['x', 'x2']);
  assert.deepEqual(lerJson(raiz, 'dados/atletas.json'), { x: { nascimento: '1990-05-05' }, x2: { nascimento: '1990-05-05' } });
  const clube = lerJson(raiz, 'dados/clubes/GRE.json');
  assert.ok(clube.temporadas.every((t) => t.time.some((v) => v.id === 'x') && !t.time.some((v) => v.id === 'x2')));
  await rodar(raiz, atleta); // segunda vez: tudo no cache, mesmo resultado
  assert.equal(pedidos.length, 2);
  assert.deepEqual(lerJson(raiz, 'dados/clubes/GRE.json'), clube);
});
test('robô: também consulta e funde homônimos publicados em temporadas diferentes; do zero e com cache dá o mesmo', async () => {
  const nascDe = { x: '1990-05-05T08:00Z', x2: '1990-05-05T08:00Z' };
  const raiz = raizComBrutos(doisAnos());
  const pedidos = [];
  await rodar(raiz, async (id) => { pedidos.push(id); return { dateOfBirth: nascDe[id] }; });
  assert.deepEqual(pedidos.sort(), ['x', 'x2']);
  const clube = lerJson(raiz, 'dados/clubes/GRE.json');
  assert.ok(clube.temporadas.every((t) => t.time.some((v) => v.id === 'x') && !t.time.some((v) => v.id === 'x2')));
  assert.ok(Object.values(clube.jogadores).every((j) => j.detalhe === undefined)); // fundidos: não são mais homônimos
  // reconstruir do zero (cache vazio, cliente falso) dá o mesmo clube que uma execução com o cache pronto
  const outra = raizComBrutos(doisAnos());
  mkdirSync(join(outra, 'dados'), { recursive: true });
  writeFileSync(join(outra, 'dados/atletas.json'), readFileSync(join(raiz, 'dados/atletas.json')));
  await rodar(outra, async () => { throw new Error('não deveria consultar'); });
  assert.deepEqual(lerJson(outra, 'dados/clubes/GRE.json'), clube);
});
test('robô: teto de consultas por execução; o resto fica para a próxima', async () => {
  const raiz = raizComBrutos(new Map([[2007, trocaDeId()]]));
  const pedidos = [];
  const atleta = async (id) => { pedidos.push(id); return { dateOfBirth: '1990-05-05T08:00Z' }; };
  await atualizar({ raiz, cliente: { atleta }, siglas: ['GRE'], anos: [], hoje: '2009-03-01', buscarWikidata: wikidataVazio, log: () => {}, maxConsultas: 1 });
  assert.equal(pedidos.length, 1);
  await atualizar({ raiz, cliente: { atleta }, siglas: ['GRE'], anos: [], hoje: '2009-03-01', buscarWikidata: wikidataVazio, log: () => {}, maxConsultas: 1 });
  assert.deepEqual(pedidos.sort(), ['x', 'x2']);
});
test('robô: ESPN fora do ar nos atletas segue sem cache novo e sem fundir', async () => {
  const raiz = raizComBrutos(doisAnos());
  await rodar(raiz, async () => { throw new Error('ESPN falhou: 503'); });
  assert.ok(!existsSync(join(raiz, 'dados/atletas.json')));
  assert.ok(lerJson(raiz, 'dados/clubes/GRE.json').temporadas[1].time.some((v) => v.id === 'x2'));
});
