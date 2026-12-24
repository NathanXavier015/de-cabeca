import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ligarAtletas, ligarPeloClube, ligarTimes, montarProvas, somarEscalacoes, conferir } from '../../../robo/carreiras/conferencia.js';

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

test('mesma pessoa com duas fichas na ESPN: casa pelo clube, pelo ano e pelo nome', () => {
  const perfis = new Map([['A', { nomes: ['Ebert Betão'] }], ['B', { nomes: ['Romarinho'] }], ['C', { nomes: ['Carlos Alberto Silva'] }], ['D', { nomes: ['Carlos Alberto Souza'] }]]);
  const passagens = new Map([['A', [p('T1', 2001, 2007)]], ['B', [p('T1', 2012, 2014)]], ['C', [p('T1', 2005, 2007)]], ['D', [p('T1', 2005, 2007)]]]);
  const atletas = { 1: ['Betao', '1991-10-14'], 2: ['Romarinho', '1993-09-20'], 3: ['Carlos Alberto', null], 4: ['Bruno', null], 5: ['Betão', null] };
  const ligar = (ligados, elencos) => [...ligarPeloClube({ elencos, atletas, ligados, passagens, perfis })].filter(([id]) => !ligados.has(id));
  const em = (ano, ...ids) => [{ time: 'T1', ano, ids }];
  assert.deepEqual(ligar(new Map(), em(2007, '1', '3', '4')), [['1', 'A']], 'dois Carlos Albertos no elenco: não dá para saber');
  assert.deepEqual(ligar(new Map(), em(2007, '2')), [], 'o Romarinho de 2007 não é o que chegou em 2012');
  assert.deepEqual(ligar(new Map([['5', 'A']]), em(2007, '1', '5')), [], 'o Betão já está no elenco com a outra ficha: este é outro');
  assert.deepEqual(ligar(new Map([['5', 'A']]), em(2007, '1')), [['1', 'A']]);
});

const cheio = Object.fromEntries(Array.from({ length: 14 }, (_, k) => [100 + k, 20]));
const provasDe = (j) => montarProvas({ 'esp.1': { 2003: { 83: { n: 'B', j: { ...cheio, ...j } } }, 2004: { 83: { n: 'B', j: { 1: 5 } } } } }, new Map([['1', 'A'], ['2', 'B']]), new Map([['esp.1 83', 'T1']]));
const presenca = (peso, jogos, continua) => new Map([[2003, { peso, jogos, continua }]]);

test('passagem sem número de jogos: vale com 10 jogos na ESPN ou com duas temporadas inteiras', () => {
  assert.deepEqual([...conferir(presenca(2, null, true), 'A', 'T1', provasDe({ 1: 12 }))], [[2003, 2]]);
  assert.deepEqual([...conferir(presenca(2, null, true), 'A', 'T1', provasDe({ 1: 7 }))], []);
  assert.deepEqual([...conferir(presenca(2, null, false), 'A', 'T1', provasDe({}))], []);
  const antiga = new Map([[1980, { peso: 2, jogos: null, continua: true }], [1981, { peso: 2, jogos: null, continua: false }]]);
  assert.deepEqual([...conferir(antiga, 'A', 'T1', provasDe({}))], [[1980, 2], [1981, 2]]);
});
test('ausência derruba só quem continuava no clube e tem ficha na ESPN', () => {
  assert.deepEqual([...conferir(presenca(2, 40, true), 'A', 'T1', provasDe({}))], []);
  assert.deepEqual([...conferir(presenca(2, 40, true), 'A', 'T1', provasDe({ 1: 0 }))], []);
  assert.deepEqual([...conferir(presenca(2, 40, false), 'A', 'T1', provasDe({}))], [[2003, 0.5]], 'pode ter saído no meio do ano: fica a dúvida');
  assert.deepEqual([...conferir(presenca(0.5, 40, false), 'A', 'T1', provasDe({}))], [], 'dúvida sem confirmação cai');
  assert.deepEqual([...conferir(presenca(2, 40, true), 'Z', 'T1', provasDe({}))], [[2003, 2]], 'sem ficha na ESPN, a ausência não diz nada');
});
test('peso 0 (emprestado) só vale para quem foi visto em campo', () => {
  assert.deepEqual([...conferir(presenca(0, 40, true), 'A', 'T1', provasDe({ 1: 12 }))], [[2003, 1]]);
  assert.deepEqual([...conferir(presenca(0, 40, true), 'A', 'T1', provasDe({}))], []);
  assert.deepEqual([...conferir(presenca(0, 40, true), 'Z', 'T1', provasDe({}))], [], 'sem ficha na ESPN, também cai');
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
  assert.deepEqual([...conferir(m, 'A', 'T1', provasDe({ 1: 12 }))], [[2002, 0.5], [2003, 1]], 'a dúvida que sobra, sozinha, não junta ninguém');
  assert.deepEqual([...conferir(m, 'A', 'T9', provasDe({ 1: 12 }))], [[2002, 0.5], [2003, 0.5]]);
});

test('escalações reais mandam: jogou, conta; não jogou, cai; metade do ano, parcial', () => {
  const cenario = (jogos) => {
    const provas = provasDe({ 1: 30 });
    somarEscalacoes(provas, { time: 'T1', ano: 2003, partidas: Array.from({ length: 20 }, (_, k) => ({ data: `2003-${String(1 + Math.floor(k / 2)).padStart(2, '0')}-01`, atletas: jogos(k) })) }, new Map([['1', 'A'], ['2', 'B']]));
    return provas;
  };
  const m = (jogos = 40) => presenca(2, jogos, true);
  assert.deepEqual([...conferir(m(), 'A', 'T1', cenario(() => ['1']))], [[2003, 2]]);
  assert.deepEqual([...conferir(m(), 'A', 'T1', cenario((k) => (k < 6 ? ['1'] : [])))], [[2003, 1]], 'saiu no meio do ano');
  assert.deepEqual([...conferir(m(), 'A', 'T1', cenario(() => ['2']))], [], 'a ESPN dava 30 jogos, mas ele não entrou em nenhum');
  assert.deepEqual([...conferir(m(null), 'A', 'T1', cenario((k) => (k % 2 ? ['1'] : [])))], [[2003, 2]], '10 jogos vistos bastam');
  assert.deepEqual([...conferir(m(), 'Z', 'T1', cenario(() => ['1']))], [[2003, 2]], 'sem ficha na ESPN, nada muda');
});
test('ano com poucas partidas guardadas não prova nada', () => {
  const provas = provasDe({});
  somarEscalacoes(provas, { time: 'T1', ano: 2005, partidas: [{ data: '2005-05-01', atletas: ['2'] }] }, new Map([['1', 'A'], ['2', 'B']]));
  assert.deepEqual([...conferir(new Map([[2005, { peso: 2, jogos: 40, continua: true }]]), 'A', 'T1', provas)], [[2005, 2]]);
});
test('contrato sem data de saída: depois de sumir do elenco, só volta se aparecer de novo', () => {
  const temporadas = Object.fromEntries([2003, 2004, 2006].map((t) => [t, { 83: { n: 'B', j: { ...cheio, ...(t === 2003 ? { 1: 30 } : {}) } } }]));
  const provas = montarProvas({ 'esp.1': temporadas }, new Map([['1', 'A']]), new Map([['esp.1 83', 'T1']]));
  const aberto = new Map([2003, 2004, 2005, 2006, 2007].map((t) => [t, { peso: 2, jogos: 60, continua: t < 2007 }]));
  assert.deepEqual([...conferir(aberto, 'A', 'T1', provas)], [[2003, 2]], '2005 e 2007 não têm elenco na ESPN, mas ele já tinha sumido');
});
test('nome de duas letras também identifica; partícula não', () => {
  const quem = new Map([['Q1', { nomes: ['Jô'], nascimento: '1987-03-20' }], ['Q2', { nomes: ['Zé de Tal'], nascimento: '1990-01-01' }]]);
  assert.deepEqual([...ligarAtletas({ 1: ['Jo', '1987-03-20'], 2: ['Fulano de Souza', '1990-01-01'] }, quem, new Map())], [['1', 'Q1']]);
});
test('as escalações guardam em que partidas cada um entrou', () => {
  const provas = montarProvas({}, new Map([['1', 'A']]), new Map());
  const partidas = Array.from({ length: 20 }, (_, k) => ({ data: '2003-05-01', atletas: k % 2 ? [] : ['1', '7'] }));
  somarEscalacoes(provas, { time: 'T1', ano: 2003, partidas }, new Map([['1', 'A'], ['7', 'A']])); // duas fichas da mesma pessoa
  assert.deepEqual(provas.emCampo.get('A T1 2003').partidas, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18]);
  assert.equal(provas.emCampo.get('A T1 2003').jogos, 10);
});
