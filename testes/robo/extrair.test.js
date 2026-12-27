import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { minutoDe, grupoDaPosicao, extrairEventos, extrairPartida, trocasDosLances } from '../../robo/extrair.js';

const ler = (n) => JSON.parse(readFileSync(new URL(`../fixtures/espn/${n}`, import.meta.url), 'utf8'));

test('minuto da substituição', () => {
  assert.equal(minutoDe("74'"), 74);
  assert.equal(minutoDe("45'+2'"), 45);
  assert.equal(minutoDe(''), null);
  assert.equal(minutoDe(undefined), null);
});

test('grupos de posição', () => {
  const casos = { G: 'GOL', CD: 'DEF', 'CD-L': 'DEF', D: 'DEF', LB: 'DEF', RB: 'DEF', LWB: 'DEF', RWB: 'DEF', SW: 'DEF',
    'CM-L': 'MEI', AM: 'MEI', LM: 'MEI', DM: 'MEI', F: 'ATA', CF: 'ATA', 'CF-R': 'ATA', ST: 'ATA', LW: 'ATA', RW: 'ATA', SS: 'ATA', LF: 'ATA', RF: 'ATA' };
  for (const [abrev, grupo] of Object.entries(casos)) assert.equal(grupoDaPosicao(abrev), grupo, abrev);
  assert.equal(grupoDaPosicao('SUB'), null);
  assert.equal(grupoDaPosicao(null), null);
});

test('eventos da agenda do Atlético-MG no Brasileirão 2024', () => {
  const ev = extrairEventos(ler('sch_bra.1_7632_2024.json'));
  assert.equal(ev.length, 38);
  assert.ok(ev.every((e) => e.concluido && e.estado === 'post'));
  assert.deepEqual(ev.find((e) => e.id === '699610'), { id: '699610', data: '2024-09-22', estado: 'post', concluido: true });
});

test('agenda sem lista de jogos é erro', () => {
  assert.throws(() => extrairEventos({}), /agenda sem lista de jogos/);
});

test('partida válida: minutos de titulares e de quem entrou', () => {
  const p = extrairPartida(ler('sum_699610.json'), '7632', 'bra.1');
  assert.deepEqual([p.id, p.liga, p.data, p.titulares, p.jogadores.length], ['699610', 'bra.1', '2024-09-22', 11, 16]);
  const j = (id) => p.jogadores.find((x) => x.id === id);
  assert.deepEqual(j('223953'), { id: '223953', nome: 'Éverson', pos: 'G', tit: true, ent: 0, sai: 90 });
  assert.deepEqual(j('268472'), { id: '268472', nome: 'Igor Gomes', pos: 'CM-L', tit: true, ent: 0, sai: 74 });
  assert.deepEqual(j('124068'), { id: '124068', nome: 'Hulk', pos: null, tit: false, ent: 75, sai: 90 });
  assert.equal(j('101283').nome, 'Mariano');
  assert.equal(j('205074').ent, 74);
  assert.equal(j('207269'), undefined); // Guilherme Arana ficou no banco
});

test('titulares contados por time: só quem jogou, quando isso fecha 11', () => {
  // A ESPN lista o Cruzeiro com 14 "titulares" (3 não jogaram: active=false); só os ativos contam.
  const cru = extrairPartida(ler('sum_240876.json'), '2022', 'bra.1');
  assert.deepEqual([cru.titulares, cru.jogadores.length], [11, 14]);
  for (const id of ['95031', '98988', '94480']) assert.equal(cru.jogadores.find((x) => x.id === id), undefined, id);
  const cam = extrairPartida(ler('sum_240876.json'), '7632', 'bra.1');
  assert.deepEqual([cam.titulares, cam.jogadores.length, cam.data], [11, 14, '2008-07-13']);
});

test('trocas do jogo de 2008 vêm dos lances', () => {
  const p = extrairPartida(ler('sum_240876.json'), '2022', 'bra.1');
  const j = (id) => p.jogadores.find((x) => x.id === id);
  assert.deepEqual([j('120219').sai, j('74902').ent, j('75464').sai, j('121040').ent, j('77776').sai, j('82401').ent], [39, 39, 55, 55, 64, 64]);
  assert.deepEqual([j('82399').ent, j('82399').sai], [0, 90]);
});

// Resumo sintético do time '7': `roster` são linhas do elenco; `lances`, o keyEvents.
const atleta = (id) => ({ id, displayName: id.toUpperCase() });
const linha = (id, extra = {}) => ({ athlete: atleta(id), starter: true, active: true, position: { abbreviation: 'CM' }, ...extra });
const onze = (prefixo = 't') => Array.from({ length: 11 }, (_, i) => linha(`${prefixo}${i}`));
const troca = (minuto, entra, sai, time = '7') => ({ type: { text: 'Substitution' }, clock: { displayValue: minuto }, team: { id: time },
  participants: [{ athlete: { id: entra } }, { athlete: { id: sai } }] });
const resumoCom = (roster, lances = []) => ({ header: { id: '9', competitions: [{ date: '2009-05-01T00:00Z' }] },
  rosters: [{ team: { id: '7' }, roster }], keyEvents: lances });

test('regra antiga quando os ativos não fecham 11', () => {
  const umInativo = onze();
  umInativo[3].active = false;
  const a = extrairPartida(resumoCom(umInativo), '7', 'bra.1');
  assert.deepEqual([a.titulares, a.jogadores.length], [11, 11]);
  const semCampo = onze().map(({ active, ...r }) => r);
  assert.equal(extrairPartida(resumoCom(semCampo), '7', 'bra.1').titulares, 11);
  const doze = [...onze(), linha('t11')];
  doze[0].active = false;
  doze[1].active = false; // 12 "titulares", 10 ativos (jogo de 2006): segue inválido, como hoje
  assert.equal(extrairPartida(resumoCom(doze), '7', 'bra.1').titulares, 12);
});

test('mesmo atleta duas vezes: vale a entrada', () => {
  const roster = [...onze(), linha('x', { active: false }), linha('x', { starter: false, subbedIn: true, plays: [] })];
  roster[5].subbedOut = true;
  const p = extrairPartida(resumoCom(roster, [troca("54'", 'x', 't5')]), '7', 'bra.1');
  assert.equal(p.titulares, 11);
  const x = p.jogadores.filter((j) => j.id === 'x');
  assert.deepEqual(x.map(({ tit, ent, sai }) => ({ tit, ent, sai })), [{ tit: false, ent: 54, sai: 90 }]);
  assert.equal(p.jogadores.find((j) => j.id === 't5').sai, 54);
});

test('lance vence o roster; reserva que entra e sai; lances estranhos são ignorados', () => {
  const plays = (m) => [{ substitution: true, clock: { displayValue: m } }];
  const roster = [...onze(),
    linha('r1', { starter: false, subbedIn: true, plays: plays("70'") }),
    linha('r2', { starter: false, subbedIn: true, subbedOut: true, plays: [] }),
    linha('r3', { starter: false, subbedIn: true, plays: plays("77'") })];
  Object.assign(roster[0], { subbedOut: true, plays: plays("70'") });
  Object.assign(roster[1], { subbedOut: true, plays: [] });
  Object.assign(roster[2], { subbedOut: true, plays: plays("77'") });
  const lances = [troca("62'", 'r1', 't0'), troca("30'", 'r2', 't1'), troca("80'", 'r9', 'r2'),
    troca("10'", 'r3', 't2', '8'), // outro time
    { type: { text: 'Substitution' }, clock: { displayValue: "11'" }, team: { id: '7' } }, // sem participants
    { ...troca("12'", 'r3', 't2'), clock: {} }]; // sem relógio
  const p = extrairPartida(resumoCom(roster, lances), '7', 'bra.1');
  const j = (id) => p.jogadores.find((x) => x.id === id);
  assert.deepEqual([j('t0').sai, j('r1').ent], [62, 62]);
  assert.deepEqual([j('r2').ent, j('r2').sai, j('t1').sai], [30, 80, 30]);
  assert.deepEqual([j('t2').sai, j('r3').ent], [77, 77]);
  assert.deepEqual(Object.fromEntries(trocasDosLances(resumoCom(roster, lances), '7')),
    { r1: { ent: 62 }, t0: { sai: 62 }, r2: { ent: 30, sai: 80 }, t1: { sai: 30 }, r9: { ent: 80 } });
});

test('time ausente do resumo: partida sem escalação', () => {
  assert.deepEqual(extrairPartida(ler('sum_699610.json'), '9999', 'bra.1'), { id: '699610', liga: 'bra.1', data: '2024-09-22', titulares: 0, jogadores: [] });
});

function resumoComAtleta(athlete) {
  return {
    header: { id: '1', competitions: [{ date: '2014-05-01T00:00Z' }] },
    rosters: [{ team: { id: '7' }, roster: [{ athlete, starter: true, position: { abbreviation: 'CM' } }] }],
  };
}

test('atleta sem displayName e com shortName "null null": nome vazio, mas conta como titular', () => {
  const p = extrairPartida(resumoComAtleta({ id: '212080', shortName: 'null null' }), '7', 'bra.copa_do_brazil');
  assert.equal(p.titulares, 1);
  assert.deepEqual(p.jogadores, [{ id: '212080', nome: '', pos: 'CM', tit: true, ent: 0, sai: 90 }]);
});

test('atleta sem displayName usa fullName; ignora displayName "null"', () => {
  const a = extrairPartida(resumoComAtleta({ id: '1', fullName: '  João da Silva ', shortName: 'null null' }), '7', 'x');
  assert.equal(a.jogadores[0].nome, 'João da Silva');
  const b = extrairPartida(resumoComAtleta({ id: '1', displayName: 'null', shortName: 'J. Silva' }), '7', 'x');
  assert.equal(b.jogadores[0].nome, 'J. Silva');
});

test('entrada do elenco sem atleta ou sem id é ignorada, sem lançar erro', () => {
  const resumo = resumoComAtleta({ id: '5', displayName: 'Ok' });
  resumo.rosters[0].roster.push({ starter: true }, { athlete: { displayName: 'Sem id' }, starter: true });
  const p = extrairPartida(resumo, '7', 'x');
  assert.deepEqual(p.jogadores.map((x) => x.id), ['5']);
});

test('resumo malformado (sem cabeçalho ou data) não lança erro: partida sem titulares', () => {
  for (const resumo of [{}, { header: {} }, { header: { id: '5', competitions: [] } }, { header: { id: '5', competitions: [{}] } }]) {
    const p = extrairPartida(resumo, '7', 'bra.1', { id: '5', data: '2020-03-04' });
    assert.equal(p.titulares, 0);
    assert.deepEqual(p.jogadores, []);
    assert.equal(p.id, '5');
    assert.equal(p.data, '2020-03-04');
  }
});
test('jogo da agenda sem data é ignorado, sem lançar erro', () => {
  const agenda = { events: [{ id: '1' }, { id: '2', date: '2024-05-01T19:00Z', competitions: [] }] };
  assert.deepEqual(extrairEventos(agenda).map((e) => e.id), ['2']);
});
test('jogo da agenda sem status na competição usa o status do próprio evento', () => {
  const agenda = { events: [{ id: '1', date: '2024-05-01T19:00Z', status: { type: { state: 'post', completed: true } }, competitions: [{}] }] };
  assert.deepEqual(extrairEventos(agenda), [{ id: '1', data: '2024-05-01', estado: 'post', concluido: true }]);
});

test('reserva que entrou conta mesmo marcado como não ativo', () => {
  // INT 2013 (365534), SAN 2007 (217026), CAP 2008 (240846): reservas reais vêm com active=false e o lance da entrada.
  const roster = [...onze(), linha('r', { starter: false, active: false, subbedIn: true, plays: [] }), linha('banco', { starter: false, active: false })];
  roster[4].subbedOut = true;
  const p = extrairPartida(resumoCom(roster, [troca("45'", 'r', 't4')]), '7', 'bra.1');
  assert.equal(p.titulares, 11);
  const r = p.jogadores.find((j) => j.id === 'r');
  assert.deepEqual(r && { tit: r.tit, ent: r.ent, sai: r.sai }, { tit: false, ent: 45, sai: 90 });
  assert.equal(p.jogadores.find((j) => j.id === 't4').sai, 45);
  assert.equal(p.jogadores.find((j) => j.id === 'banco'), undefined);
});

test('cada jogador entra uma vez por jogo; a linha de titular ativo vence', () => {
  // SAN 2008 (234750) repete a mesma linha de reserva; PAL 2011 tem o Tinga como titular ativo e como reserva.
  const copia = () => linha('f', { starter: false, subbedIn: true, plays: [{ substitution: true, clock: { displayValue: "60'" } }] });
  const roster = [...onze(), copia(), copia(), copia(), linha('t0', { starter: false, active: false, subbedIn: true, plays: [] })];
  roster[1].subbedOut = true;
  const p = extrairPartida(resumoCom(roster, [troca("60'", 'f', 't1')]), '7', 'bra.1');
  assert.deepEqual(p.jogadores.filter((j) => j.id === 'f').map(({ ent, sai }) => [ent, sai]), [[60, 90]]);
  assert.deepEqual(p.jogadores.filter((j) => j.id === 't0').map(({ tit, ent, sai }) => [tit, ent, sai]), [[true, 0, 90]]);
  assert.equal(p.jogadores.length, 12);
});
