import { test } from 'node:test';
import assert from 'node:assert/strict';
import { companheirosNoTime, montarDesafio, nivelDaPista, marcarRepetidos, outrasRespostas } from '../../js/companheiros/criacao.js';
import { montarElencos } from '../../robo/companheiros/elencos.js';
import { mundo } from '../robo/companheiros/mundo.js';

const TORNEIOS = { Q1: 'Copa do Mundo 2006', 'fifa.world-2006': 'Copa do Mundo 2006', Q2: 'Eurocopa 2008' };
// OUTRO garante que T1 continue tendo arquivo quando a dupla do teste se desfaz.
function times(m) {
  m.por('OUTRO', { T1: '2000-2001' }, { T1: { 2000: 1, 2001: 1 } }, { motivos: ['bola-de-prata'], nome: 'Zé Outro' });
  return new Map(Object.entries(montarElencos({ ...m, torneios: TORNEIOS }).times));
}
const noTime = (m, time) => companheirosNoTime('X', { id: time, ...times(m).get(time) });
const achar = (lista, id) => lista.find((c) => c.id === id);

test('nível pela fama e pelos jogos juntos', () => {
  const nivel = (n, conhecido, selecao = false) => nivelDaPista({ n, selecao, conhecido });
  assert.deepEqual([2, 3, 19, 20, 100].map((n) => nivel(n, 0)), [0, 1, 1, 0, 0]);
  assert.deepEqual([2, 3, 19, 20, 39, 40].map((n) => nivel(n, 1)), [0, 2, 2, 3, 3, 4]);
  assert.deepEqual([2, 3, 19, 20, 39, 40].map((n) => nivel(n, 2)), [0, 2, 2, 3, 3, 5]);
  assert.deepEqual([1, 2, 9, 10, 19, 20].map((n) => nivel(n, 1, true)), [0, 2, 2, 3, 3, 4], 'na seleção, a metade');
  assert.equal(nivel(19.6, 1), 3, 'vale o número que aparece na tela');
  assert.equal(nivel(null, 2), 0);
});
test('lista só quem jogou junto, do que mais jogou ao que menos', () => {
  const m = mundo();
  m.por('POUCO', { T1: '2001' }, { T1: { 2001: 5 } }, { naPool: false });
  m.por('SEM_NUMERO', { T1: '2000' }, {}, { naPool: false });
  m.por('DEPOIS', { T1: '2002-2003' }, { T1: { 2002: 30, 2003: 30 } });
  const lista = noTime(m, 'T1');
  assert.deepEqual(lista.map((c) => c.id), ['F1', 'POUCO', 'OUTRO', 'SEM_NUMERO']);
  assert.deepEqual({ ...lista[0], n: Math.round(lista[0].n) }, { id: 'F1', nome: 'Jogador F1', nasc: 1980, n: 42, exato: false, temporadas: [2000, 2001], torneios: [], nivel: 5 });
  assert.deepEqual([lista[1].temporadas, lista[1].nivel], [[2001], 1]);
  assert.deepEqual([lista[3].n, lista[3].nivel], [null, 0]);
});
test('ficam de fora: dois goleiros, dupla separada e quem nunca entrou na mesma partida', () => {
  const m = mundo();
  for (const id of ['X', 'F1']) m.pool.find((j) => j.id === id).goleiro = true;
  assert.equal(achar(noTime(m, 'T1'), 'F1'), undefined);
  const s = mundo();
  s.base.separados = ['F1|X'];
  assert.equal(achar(noTime(s, 'T1'), 'F1'), undefined);
  const e = mundo();
  e.jogos.jogadores.X.T1 = { 2000: 'f', 2001: 'f' };
  e.jogos.jogadores.F1.T1 = { 2000: 'f0', 2001: 'f0' };
  assert.equal(achar(noTime(e, 'T1'), 'F1'), undefined);
});
test('seleção: os torneios em comum, sem repetir a mesma edição', () => {
  const m = mundo();
  m.base.jogadores.X.p.S = 's2000-2009:Q1,fifa.world-2006,Q2';
  m.base.jogadores.F7.p.S = 's2005-2012:Q1,fifa.world-2006';
  m.por('SO_COPA', { S: 's:Q1' }, {});
  const lista = noTime(m, 'S');
  assert.deepEqual(achar(lista, 'F7').torneios, ['Copa do Mundo 2006']);
  assert.deepEqual([achar(lista, 'SO_COPA').torneios, achar(lista, 'SO_COPA').temporadas], [['Copa do Mundo 2006'], []]);
});

const codigo = { modo: 'todas', resposta: 'X', pistas: [{ id: 'F1', time: 'T1' }, { id: 'F7', time: 'S' }, { id: 'F3', time: 'T3' }] };
test('do código ao desafio completo', () => {
  const d = montarDesafio(codigo, times(mundo()));
  assert.deepEqual(d.resposta, { id: 'X', nome: 'Jogador X', nasc: 1980 });
  assert.equal(d.modo, 'todas');
  assert.deepEqual(d.pistas[0], { id: 'F1', nome: 'Jogador F1', nasc: 1980, idTime: 'T1', time: 'Time T1', periodo: '2000/01 e 2001/02', jogos: 42, exato: false });
  assert.deepEqual(d.pistas.map((p) => p.id), ['F1', 'F7', 'F3'], 'na ordem de quem criou');
});
test('só jogaram juntos num torneio: o período é o torneio', () => {
  const m = mundo();
  m.por('SO_COPA', { S: 's:Q1' }, {});
  m.base.jogadores.X.p.S = 's2000-2009:Q1';
  const d = montarDesafio({ ...codigo, pistas: [{ id: 'SO_COPA', time: 'S' }] }, times(m));
  assert.deepEqual([d.pistas[0].periodo, d.pistas[0].jogos], ['Copa do Mundo 2006', null]);
});
test('a base mudou: dupla desfeita fica sem período; quem sumiu impede o desafio', () => {
  const m = mundo();
  m.base.jogadores.F1.p.T1 = '1990';
  const d = montarDesafio(codigo, times(m));
  assert.deepEqual([d.pistas[0].nome, d.pistas[0].periodo, d.pistas[0].jogos], ['Jogador F1', '', null]);
  const sem = (t) => { const x = times(mundo()); x.delete(t); return x; };
  assert.throws(() => montarDesafio(codigo, sem('T3')), /fora da base/);
  assert.throws(() => montarDesafio({ ...codigo, resposta: 'NINGUEM' }, times(mundo())), /fora da base/);
});
test('avisa quem mais serviria de resposta', () => {
  const m = mundo();
  assert.deepEqual(outrasRespostas(codigo, times(m)), []);
  const { T1, T3, S } = m.base.jogadores.X.p;
  m.por('IGUAL', { T1, T3, S }, {});
  m.por('FORA_DA_POOL', { T1, T3, S }, {}, { naPool: false });
  m.por('QUASE', { T1, T3 }, {});
  assert.deepEqual(outrasRespostas(codigo, times(m)).map((p) => p.id), ['IGUAL'], 'só quem dá para chutar');
});
test('quem jogou com o misterioso em mais de um time leva a lista dos outros', () => {
  const times = [
    { id: 'T1', companheiros: [{ id: 'A' }, { id: 'B' }] },
    { id: 'T2', companheiros: [{ id: 'A' }] },
    { id: 'S', companheiros: [{ id: 'A' }, { id: 'C' }] },
  ];
  marcarRepetidos(times);
  assert.deepEqual(times.map((t) => t.companheiros.map((c) => c.tambem)), [[['T2', 'S'], []], [['T1', 'S']], [['T1', 'T2'], []]]);
});
test('quem não dá para chutar leva a própria foto do arquivo do time para a lista', () => {
  const m = mundo();
  m.por('POUCO', { T1: '2001' }, { T1: { 2001: 5 } }, { naPool: false });
  const { T1 } = montarElencos({ ...m, torneios: TORNEIOS, fotos: { POUCO: '00Pouco.jpg', F1: '11Famoso.jpg' } }).times;
  const lista = companheirosNoTime('X', { id: 'T1', ...T1 });
  assert.equal(achar(lista, 'POUCO').foto, '00Pouco.jpg');
  assert.equal('foto' in achar(lista, 'F1'), false, 'a dele está em fotos.json');
});
