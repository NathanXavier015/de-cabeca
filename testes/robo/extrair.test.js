import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { minutoDe, grupoDaPosicao, extrairEventos, extrairPartida } from '../../robo/extrair.js';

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

test('titulares contados por time', () => {
  assert.equal(extrairPartida(ler('sum_240876.json'), '2022', 'bra.1').titulares, 14);
  const cam = extrairPartida(ler('sum_240876.json'), '7632', 'bra.1');
  assert.deepEqual([cam.titulares, cam.jogadores.length, cam.data], [11, 14, '2008-07-13']);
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
