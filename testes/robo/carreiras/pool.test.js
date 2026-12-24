import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarPool, nomeDeFutebol, nomeDeTime, tipoDoTime } from '../../../robo/carreiras/pool.js';
import { lerExcecoes } from '../../../robo/carreiras/excecoes.js';

test('nome de futebol: o título em português, sem o registro completo', () => {
  assert.equal(nomeDeFutebol({ titulo: 'Ronaldinho Gaúcho', en: 'Ronaldinho' }), 'Ronaldinho Gaúcho');
  assert.equal(nomeDeFutebol({ titulo: 'Frederico Chaves Guedes', ptbr: 'Frederico Chaves Guedes', en: 'Fred' }), 'Fred');
  assert.equal(nomeDeFutebol({ titulo: 'Dida (futebolista)', pt: 'Nelson de Jesus Silva', en: 'Dida' }), 'Dida');
  assert.equal(nomeDeFutebol({ titulo: 'Kevin De Bruyne', en: 'Kevin De Bruyne' }), 'Kevin De Bruyne');
  assert.equal(nomeDeFutebol({ titulo: null, ptbr: null, pt: null, en: 'Joe Bloggs' }), 'Joe Bloggs');
  assert.equal(nomeDeFutebol({ titulo: null }), null);
  assert.equal(nomeDeFutebol({ nomeDaFicha: 'Pedro', brasileiro: true, titulo: 'Pedro Guilherme Abreu dos Santos', en: 'Pedro Guilherme' }), 'Pedro');
  assert.equal(nomeDeFutebol({ nomeDaFicha: 'Edvaldo dos Santos', brasileiro: true, titulo: 'Baiaco (futebolista)' }), 'Baiaco', 'às vezes a ficha é que traz o nome de registro');
  assert.equal(nomeDeFutebol({ nomeDaFicha: 'Gerson Santos Putin', brasileiro: true, titulo: 'Gerson Santos da Silva', en: 'Gerson (footballer, born 1997)' }), 'Gerson', 'ficha vandalizada: o inglês, mais curto, vence');
  assert.equal(nomeDeFutebol({ nomeDaFicha: 'Renato Gaúcho', brasileiro: true, titulo: 'Renato Portaluppi' }), 'Renato Gaúcho');
  assert.equal(nomeDeFutebol({ nomeDaFicha: 'Messi', brasileiro: false, titulo: 'Lionel Messi', en: 'Lionel Messi' }), 'Lionel Messi');
});
test('time adulto, seleção ou nenhum dos dois', () => {
  assert.equal(tipoDoTime({ en: 'Clube Atlético Mineiro' }), 'clube');
  assert.equal(tipoDoTime({ en: "Brazil men's national football team", ptbr: 'Seleção Brasileira de Futebol' }), 'selecao');
  for (const en of ['Brazil national under-20 football team', 'FC Barcelona Atlètic', 'Real Madrid Castilla', 'Bayern Munich II', 'Manchester United F.C. Reserves and Academy', "Brazil women's national football team", 'Chelsea F.C. Academy', 'Brazil Olympic football team', 'Sevilla Atlético', 'FC Porto B', 'FC Barcelona C', 'PSV U21', 'Germany national football B team', 'France B national football team', 'Basque Country national football team']) assert.equal(tipoDoTime({ en }), null, en);
  assert.equal(tipoDoTime({ en: null, pt: 'Seleção Brasileira de Futebol Sub-20' }), null);
  assert.equal(tipoDoTime({ en: null, pt: 'Seleção Italiana de Futebol' }), 'selecao');
  assert.equal(tipoDoTime({ en: 'Catalonia national football team', pt: 'Seleção Catalã de Futebol' }), null, 'seleção regional');
  assert.equal(tipoDoTime({}), null);
  const de = (en, tipos, esportes = [], usual = null) => tipoDoTime({ en, tipos, esportes }, usual);
  assert.equal(de('CA San Lorenzo', ['sports club'], ['association football', 'futsal']), 'clube');
  assert.equal(de('Clube sem classe', []), 'clube');
  assert.equal(de('San Diego Sockers', ['football club']), 'clube');
  for (const [en, tipos, esportes] of [['Vasco da Gama', ['human']], ['Vasco da Gama', ['rowing club']], ['Volta Redonda', ['municipality of Brazil', 'big city']], ['Nacional', ['Wikimedia disambiguation page']], ['Inter FS', ['futsal club'], ['futsal']], ['Brazil national beach soccer team', ['national beach soccer team'], ['beach soccer']], ['Jong AZ', ['association football team', 'reserve team'], ['association football']], ['Tiradentes', ["women's association football team"], ['association football']]]) assert.equal(de(en, tipos, esportes), null, `${en}: ${tipos}`);
  assert.equal(de('Atlético Levante UD', ['association football club'], ['association football'], 'Levante B'), null, 'o nome usual diz que é o time B');
  for (const en of ["Ghana A' national football team", 'Turkey A2 national football team', 'England national association football C team', 'Algeria military national football team', 'Silesia national football team', 'Seleção Russa-2 de Futebol']) assert.equal(de(en, ['national association football team']), null, en);
  assert.equal(tipoDoTime({ pt: 'Seleção Paulista de Futebol' }), null, 'seleção estadual');
});
test('nome de time: o da ESPN quando há; seleção sem "de Futebol"', () => {
  assert.equal(nomeDeTime({ ptbr: 'Clube Atlético Mineiro' }, 'clube', { usual: 'Atlético Mineiro', doHub: 'Atlético-MG' }), 'Atlético-MG');
  assert.equal(nomeDeTime({ en: 'FC Dynamo Kyiv' }, 'clube', { usual: 'Dínamo de Kiev', espn: 'Dynamo Kiev' }), 'Dínamo de Kiev');
  assert.equal(nomeDeTime({ ptbr: 'Seleção Brasileira de Futebol Masculino' }, 'selecao', { usual: 'Brasil', espn: 'Brazil' }), 'Seleção Brasileira');
  assert.equal(nomeDeTime({ pt: 'seleção polonesa de futebol' }, 'selecao'), 'Seleção Polonesa');
  assert.equal(nomeDeTime({ ptbr: 'Seleção de Futebol dos Estados Unidos' }, 'selecao'), 'Seleção dos Estados Unidos');
  assert.equal(nomeDeTime({ pt: 'Selecção Angolana de Futebol' }, 'selecao'), 'Seleção Angolana');
  assert.equal(nomeDeTime({ pt: 'Seleção da CEI de Futebol' }, 'selecao'), 'Seleção da CEI');
  assert.equal(nomeDeTime({ en: '33 FC' }, 'clube'), '33 FC', 'sem letras, o nome inteiro');
  assert.equal(nomeDeTime({ pt: 'Manchester City Football Club' }, 'clube'), 'Manchester City');
  assert.equal(nomeDeTime({ en: 'A.C. Milan' }, 'clube'), 'A.C. Milan');
});
test('exceções: lê ações conhecidas e recusa linha inválida dizendo qual', () => {
  const e = lerExcecoes('﻿# comentário\nacao;jogador;valor;motivo\nincluir;Q1;;faltava\nexcluir;Q2;;é outro\nrenomear;Q3;Fred;\nseparar;Q4;Q5;nunca jogaram juntos\njuntar;Q6;Q7;mesmo clube\napelido;Q8;Fenômeno;\n');
  assert.deepEqual(e, { incluir: new Set(['Q1']), excluir: new Set(['Q2']), ignorar: new Set(), nomes: new Map([['Q3', 'Fred']]), apelidos: new Map([['Q8', 'Fenômeno']]), times: new Map([['Q6', 'Q7']]), separados: ['Q4|Q5'] });
  assert.throws(() => lerExcecoes('apagar;Q1;;'), /linha 1/);
  assert.throws(() => lerExcecoes('separar;Q1;;'), /linha 1/);
});

// Mundo de mentira: 4 clubes; A joga nos quatro, cada um dos demais em parte deles.
const p = (time, ini, fim, jogos = 40) => ({ time, ini, fim, mesIni: null, mesFim: null, jogos });
const mundo = (extra = {}) => ({
  hoje: '2026-12-23',
  universo: new Map([['A', { titulo: 'Craque A', idiomas: 50 }], ['B', { titulo: 'Craque B', idiomas: 40 }], ['C', { titulo: 'Craque C', idiomas: 30 }], ['D', { titulo: 'Júlio César (goleiro)', idiomas: 20 }], ['E', { titulo: 'Júlio César (zagueiro)', idiomas: 16 }], ['Z', { titulo: 'Longe Daqui', idiomas: 15 }]]),
  perfis: new Map([['A', { ano: 1980 }], ['B', { ano: 1981 }], ['C', { ano: 1982 }], ['D', { ano: 1979 }], ['E', { ano: 1963 }], ['Z', { ano: 1990 }]].map(([q, x]) => [q, { ptbr: null, pt: null, en: null, nascimento: null, ...x }])),
  passagens: new Map([
    ['A', [p('T1', 2000, 2002), p('T2', 2002, 2004), p('T3', 2004, 2006), p('S', 2000, 2008)]],
    ['B', [p('T1', 2000, 2003), p('T9', 2003, 2010)]],
    ['C', [p('T2', 2000, 2005), p('T3', 2005, 2010), p('T4', 2010, 2012)]],
    ['D', [p('T2', 2002, 2004), p('T4', 2004, 2012), p('S', 2001, 2007)]],
    ['E', [p('T3', 1985, 1990)]],
    ['Z', [p('T8', 2010, 2012), p('T7', 2012, 2014), p('T6', 2014, 2016)]],
  ]),
  torneios: new Map(),
  times: new Map([...['T1', 'T2', 'T3', 'T4', 'T6', 'T7', 'T8', 'T9'].map((t) => [t, { ptbr: `Clube ${t}`, pt: null, en: null, pais: 'Q29' }]), ['S', { ptbr: 'Seleção Brasileira de Futebol', pt: null, en: "Brazil national football team", pais: 'Q155' }]]),
  apelidos: new Map([['A', ['O Craque', 'Craque A']]]),
  leitura: { noites: ['n'], jogadores: { A: [5, 10], C: [4, 9], B: [3, 8] } },
  premios: { D: ['bola-de-prata'], B: ['chuteira-de-ouro'] },
  fichas: new Map(), nomes: new Map(), brasileiros: new Set(), escalacoes: [],
  elencos: {}, atletas: {}, anotados: new Map(),
  excecoes: lerExcecoes(''),
  cortes: { lidos: 2, recentes: 1, famosos: 1, times: 3, pista: 3000 },
  ...extra,
});

test('pool: fama ou prêmio, com 3 times; os outros seguem como companheiros', () => {
  const { pool, jogadores, times } = montarPool(mundo());
  assert.deepEqual(pool.jogadores.map((j) => [j.id, j.motivos]), [['A', ['lido-no-brasil', 'lido-recentemente', 'famoso-no-mundo']], ['C', ['lido-no-brasil']], ['D', ['bola-de-prata']]]);
  assert.ok(jogadores.jogadores.B, 'premiado com 2 times fica fora da pool, mas é companheiro');
  assert.equal(jogadores.jogadores.Z, undefined, 'quem não passou por time da pool não é publicado');
  assert.deepEqual(jogadores.jogadores.B, { n: 'Craque B', a: 1981, f: 3, p: { T1: '2000-2002' } });
  assert.deepEqual(times.S, { nome: 'Seleção Brasileira', selecao: true, calendario: 'ano' });
  assert.equal(times.T9, undefined);
  assert.equal(pool.atualizado_em, '2026-12-23');
});
test('pistas: quantos times diferentes têm um companheiro próprio', () => {
  const a = montarPool(mundo()).pool.jogadores[0];
  assert.equal(a.pistas, 3, 'T1 com B, T2 ou T3 com C, seleção ou T2 com D');
});
test('nomes aceitos: apelidos sem repetir; homônimos se distinguem pelo id e pelo nascimento', () => {
  const { pool, jogadores } = montarPool(mundo());
  assert.deepEqual(pool.jogadores[0].outros, ['O Craque']);
  assert.deepEqual([jogadores.jogadores.D.n, jogadores.jogadores.D.a], ['Júlio César', 1979]);
  assert.deepEqual([jogadores.jogadores.E.n, jogadores.jogadores.E.a], ['Júlio César', 1963]);
});
test('exceções incluem, excluem, renomeiam e separam', () => {
  const { pool, jogadores } = montarPool(mundo({ excecoes: lerExcecoes('incluir;Z;;\nexcluir;C;;\nrenomear;A;Bruxo;\nseparar;A;B;') }));
  assert.deepEqual(pool.jogadores.map((j) => [j.id, j.nome]), [['A', 'Bruxo'], ['D', 'Júlio César'], ['Z', 'Longe Daqui']]);
  assert.ok(pool.jogadores[0].outros.includes('Craque A'));
  assert.deepEqual(jogadores.separados, ['A|B']);
  assert.equal(pool.jogadores[0].pistas, 2);
});
test('convocados do mesmo torneio na ESPN são companheiros de seleção mesmo com poucos jogos', () => {
  const m = mundo();
  m.passagens.set('B', [...m.passagens.get('B'), p('S', 2002, 2002, 2)]);
  m.elencos = { 'fifa.world': { 2002: { 205: { n: 'Brazil', j: { 1: 5, 2: 0, 3: 3 } } } } };
  m.atletas = { 1: ['a', null], 2: ['b', null], 3: ['d', null] };
  m.anotados = new Map([['1', 'A'], ['2', 'B'], ['3', 'D']]);
  const { jogadores } = montarPool(m);
  assert.equal(jogadores.jogadores.B.p.S, undefined, 'dois votos com jogos não bastam para ligar a seleção');
  m.elencos['fifa.world'][2002][205].j[2] = 1;
  assert.equal(montarPool(m).jogadores.jogadores.B.p.S, 's:fifa.world-2002');
});
test('a ficha da Wikipédia vale mais que o Wikidata', () => {
  const { jogadores } = montarPool(mundo({ fichas: new Map([['B', { en: [p('T1', 2001, 2003)], pt: [] }]]) }));
  assert.equal(jogadores.jogadores.B.p.T1, '2001-2002');
});
test('dois times com o mesmo nome usual: o menos comum ganha o país', () => {
  const { times } = montarPool(mundo({ nomes: new Map([['T1', 'Nacional'], ['T2', 'Nacional'], ['T3', 'Nacional'], ['T4', 'Outro']]), times: new Map(['T1', 'T2', 'T3', 'T4'].map((t, k) => [t, { ptbr: `Clube ${t}`, pt: null, en: null, pais: 'Q29', nomeDoPais: ['Uruguai', 'Portugal', 'Portugal', 'Brasil'][k] }])) }));
  const nomes = Object.values(times).map((t) => t.nome);
  assert.equal(new Set(nomes).size, nomes.length);
  assert.equal(times.T2.nome, 'Nacional', 'o time com mais jogadores da pool fica com o nome simples');
  assert.deepEqual([times.T1.nome, times.T3.nome], ['Nacional (Uruguai)', 'Nacional (Portugal)']);
  assert.ok(nomes.every((n) => !/Q\d/.test(n)));
});
test('o time leva o código dele na ESPN, que dá o escudo', () => {
  const m = mundo();
  m.elencos = { 'esp.1': { 2002: { 7: { n: 'Dois', j: { 1: 5, 2: 5, 3: 5, 4: 5 } } } } };
  m.atletas = { 1: ['a', null], 2: ['b', null], 3: ['c', null], 4: ['d', null] };
  m.anotados = new Map([['1', 'A'], ['2', 'B'], ['3', 'C'], ['4', 'D']]);
  const { times } = montarPool(m);
  assert.equal(times.T2.espn, '7');
  assert.ok(!('espn' in times.T1));
});
test('nome repetido leva um complemento; o escrito à mão vence', () => {
  const m = mundo({ excecoes: lerExcecoes('renomear;A;Dudu;\nrenomear;D;Dudu;\napelido;D;Cearense;'), registro: new Map([['A', ['Eduardo Pereira Rodrigues']]]) });
  const { jogadores: { jogadores } } = montarPool(m);
  assert.deepEqual([jogadores.A.n, jogadores.A.c, jogadores.D.c], ['Dudu', 'Eduardo Rodrigues', 'Cearense']);
  assert.ok(!('c' in jogadores.B));
});
test('exceção "ignorar": nem pool, nem companheiro', () => {
  const { pool, jogadores } = montarPool(mundo({ excecoes: lerExcecoes('ignorar;B;;jogador de futsal') }));
  assert.equal(jogadores.jogadores.B, undefined);
  assert.ok(!pool.jogadores.some((j) => j.id === 'B'));
  assert.ok(jogadores.jogadores.A);
});
test('juntar: dois itens do mesmo clube no Wikidata viram um só', () => {
  const m = mundo();
  const [time] = Object.keys(montarPool(mundo()).jogadores.jogadores.A.p).filter((t) => m.times.get(t) && !/sele/i.test(m.times.get(t).pt ?? ''));
  const trocar = (l) => l?.map((s) => (s.time === time ? { ...s, time: 'REPETIDO' } : s));
  m.passagens.set('A', trocar(m.passagens.get('A')));
  m.times.set('REPETIDO', m.times.get(time));
  assert.ok('REPETIDO' in montarPool(m).jogadores.jogadores.A.p);
  const { jogadores } = montarPool({ ...m, excecoes: lerExcecoes(`juntar;REPETIDO;${time};mesmo clube`) });
  assert.deepEqual(jogadores.jogadores.A.p, montarPool(mundo()).jogadores.jogadores.A.p);
});
test('escalação com id que o elenco da ESPN não tem: o nome guardado na partida identifica o jogador', () => {
  const m = mundo();
  const elencos = { 'esp.1': { 2002: { 7: { n: 'Clube Dois', j: { 1: 30, 2: 30, 3: 30 } } } } };
  const atletas = { 1: ['Craque A', null], 2: ['Craque C', null], 3: ['Julio Cesar', null] };
  const partidas = Array.from({ length: 24 }, (_, k) => ({ data: `2003-${String(1 + Math.floor(k / 2)).padStart(2, '0')}-01`, atletas: ['2', '3', '77'] }));
  const escalacoes = [{ clube: 'esp.1 7', nome: 'Dois', ano: 2003, partidas, nomes: { 77: 'Bruxo' } }];
  m.perfis.get('A').pt = 'Bruxo';
  const anotados = new Map([['1', 'A'], ['2', 'C'], ['3', 'D']]);
  const presencaDe = (e) => montarPool({ ...m, elencos, atletas, anotados, escalacoes: e }).jogadores.jogadores.A.p.T2;
  assert.equal(presencaDe(escalacoes), '2002-2003');
  assert.equal(presencaDe([{ ...escalacoes[0], nomes: {} }]), '2002', 'sem o nome, parece que ele não jogou');
});
test('o nome da ficha identifica o jogador na ESPN', () => {
  const m = mundo();
  m.perfis.set('A', { ...m.perfis.get('A'), nascimento: '1980-02-06' });
  m.universo.set('A', { titulo: 'José Rodolfo Pires Ribeiro', idiomas: 50 });
  const j = Object.fromEntries(Array.from({ length: 12 }, (_, k) => [100 + k, 20]));
  const elencos = { 'esp.1': { 2002: { 7: { n: 'Dois', j: { ...j, 2: 30, 3: 30, 4: 30 } } }, 2003: { 7: { n: 'Dois', j: { ...j, 1: 25 } } } } };
  m.passagens.set('B', [...m.passagens.get('B'), p('T2', 2002, 2004)]);
  const espn = { elencos, atletas: { 1: ['Dodo', '1980-02-06'], 2: ['b', null], 3: ['c', null], 4: ['d', null] }, anotados: new Map([['2', 'B'], ['3', 'C'], ['4', 'D']]) };
  const presenca = (nome) => montarPool({ ...m, ...espn, fichas: new Map([['A', { nome, en: m.passagens.get('A'), pt: [] }]]) }).jogadores.jogadores.A.p.T2;
  assert.equal(presenca('Dodô'), '2003', 'com ficha na ESPN, a falta no elenco completo de 2002 conta');
  assert.equal(presenca(undefined), '2002-2003');
});
test('publica também jogos por temporada, goleiros, calendário e nome dos torneios', () => {
  const m = mundo({ goleiros: new Set(['D', 'E']), torneios: new Map([['A', ['Q47735']], ['D', ['Q47735', 'Q5']]]), edicoes: new Map([['Q47735', { torneio: 'Q19317', ano: 2002 }]]) });
  const { pool, jogadores, times, jogos, torneios } = montarPool(m);
  assert.deepEqual(pool.jogadores.map((j) => [j.id, j.goleiro]), [['A', undefined], ['C', undefined], ['D', true]]);
  assert.deepEqual([times.T1.calendario, times.S.calendario], ['europa', 'ano']);
  assert.equal(jogos.atualizado_em, '2026-12-23');
  assert.deepEqual(Object.keys(jogos.jogadores), Object.keys(jogadores.jogadores), 'todos os publicados');
  assert.deepEqual(jogos.jogadores.A, { T1: { 2000: 20, 2001: 20 }, T2: { 2002: 20, 2003: 20 }, T3: { 2004: 20, 2005: 20 }, S: 4.4 });
  assert.deepEqual(torneios, { Q47735: 'Copa do Mundo 2002' });
});
