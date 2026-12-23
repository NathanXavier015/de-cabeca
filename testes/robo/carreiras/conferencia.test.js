import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ligarAtletas, ligarTimes, montarProvas, conferir } from '../../../robo/carreiras/conferencia.js';

const perfis = new Map([
  ['Q1', { nomes: ['Ronaldinho Gaúcho', 'Ronaldinho'], nascimento: '1980-03-21' }],
  ['Q2', { nomes: ['Júlio César'], nascimento: '1979-09-03' }],
  ['Q3', { nomes: ['Júlio César da Silva'], nascimento: '1979-09-03' }],
  ['Q4', { nomes: ['Outro Craque'], nascimento: '1980-03-21' }],
  ['Q5', { nomes: ['Sem Data'], nascimento: null }],
]);
test('atleta casa por nascimento e nome, nunca só por um', () => {
  const atletas = { 10: ['Ronaldinho', '1980-03-21'], 11: ['Ronaldinho', '1981-01-01'], 12: ['Fulano', '1980-03-21'], 13: ['Sem Data', null] };
  assert.deepEqual([...ligarAtletas(atletas, perfis, new Map())], [['10', 'Q1']]);
});
test('dois candidatos: vence quem tem mais palavras em comum; empate não casa', () => {
  assert.deepEqual([...ligarAtletas({ 10: ['Julio Cesar da Silva', '1979-09-03'] }, perfis, new Map())], [['10', 'Q3']]);
  assert.deepEqual([...ligarAtletas({ 10: ['Julio Cesar', '1979-09-03'] }, perfis, new Map())], []);
});
test('o id da ESPN anotado no Wikidata vale mais que o nome', () => {
  assert.deepEqual([...ligarAtletas({ 12: ['Fulano', '1980-03-21'] }, perfis, new Map([['12', 'Q4']]))], [['12', 'Q4']]);
});

// 4 jogadores que o Wikidata põe no Barcelona (T1) em 2003/04, e a ESPN no time 83.
const p = (time, ini, fim, jogos = 30) => ({ time, ini, fim, mesIni: null, mesFim: null, jogos });
const elencos = { 'esp.1': { 2003: { 83: { n: 'Barcelona', j: { 1: 32, 2: 20, 3: 5, 4: 0, 9: 10 } } } } };
const ids = new Map([['1', 'A'], ['2', 'B'], ['3', 'C'], ['4', 'D']]);
test('time casa pelos jogadores em comum', () => {
  const passagens = new Map([['A', [p('T1', 2003, 2008)]], ['B', [p('T1', 2000, 2005), p('T2', 1998, 2000)]], ['C', [p('T1', 2003, 2004), p('T3', 2003, 2009)]]]);
  assert.deepEqual([...ligarTimes(elencos, ids, passagens)], [['esp.1 83', 'T1']]);
  const poucos = new Map([['A', [p('T1', 2003, 2008)]], ['B', [p('T1', 2000, 2005)]]]);
  assert.equal(ligarTimes(elencos, ids, poucos).size, 0, 'dois jogadores não bastam');
});

const cheio = Object.fromEntries(Array.from({ length: 14 }, (_, k) => [100 + k, 20]));
const provasDe = (j) => montarProvas({ 'esp.1': { 2003: { 83: { n: 'B', j: { ...cheio, ...j } } }, 2004: { 83: { n: 'B', j: { 1: 5 } } } } }, new Map([['1', 'A'], ['2', 'B']]), new Map([['esp.1 83', 'T1']]));
const presenca = (peso, jogos, continua) => new Map([[2003, { peso, jogos, continua }]]);

test('jogos na ESPN confirmam a passagem sem número de jogos', () => {
  assert.deepEqual([...conferir(presenca(2, null, true), 'A', 'T1', provasDe({ 1: 7 }))], [[2003, 2]]);
  assert.deepEqual([...conferir(presenca(2, null, true), 'A', 'T1', provasDe({}))], []);
});
test('ausência derruba só quem continuava no clube e tem ficha na ESPN', () => {
  assert.deepEqual([...conferir(presenca(2, 40, true), 'A', 'T1', provasDe({}))], []);
  assert.deepEqual([...conferir(presenca(2, 40, true), 'A', 'T1', provasDe({ 1: 0 }))], []);
  assert.deepEqual([...conferir(presenca(2, 40, false), 'A', 'T1', provasDe({}))], [[2003, 2]], 'pode ter saído no meio do ano');
  assert.deepEqual([...conferir(presenca(2, 40, true), 'Z', 'T1', provasDe({}))], [[2003, 2]], 'sem ficha na ESPN, a ausência não diz nada');
});
test('elenco incompleto da ESPN não prova ausência', () => {
  const m = new Map([[2004, { peso: 2, jogos: 40, continua: true }]]);
  assert.deepEqual([...conferir(m, 'B', 'T1', provasDe({}))], [[2004, 2]]);
});
test('menos de 10 jogos pelo clube não conta, nem confirmado', () => {
  assert.deepEqual([...conferir(presenca(2, 9, true), 'A', 'T1', provasDe({ 1: 9 }))], []);
});
test('dúvida entre duas temporadas: a que tem jogos vence', () => {
  const m = new Map([[2002, { peso: 0.5, jogos: 12, continua: true }], [2003, { peso: 0.5, jogos: 12, continua: false }]]);
  assert.deepEqual([...conferir(m, 'A', 'T1', provasDe({ 1: 12 }))], [[2003, 1]]);
  assert.deepEqual([...conferir(m, 'A', 'T9', provasDe({ 1: 12 }))], [[2002, 0.5], [2003, 0.5]]);
});
