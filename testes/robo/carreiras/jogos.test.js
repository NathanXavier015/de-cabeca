import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jogosNoClube, jogosPorAnoNaSelecao } from '../../../robo/carreiras/jogos.js';

const stint = (ini, fim, jogos, time = 'T') => ({ time, ini, fim, mesIni: null, mesFim: null, jogos });
const clube = ({ presenca, en = [], pt = [], wikidata = [], brasileiro = false, espn = {}, emCampo = null }) => jogosNoClube({
  q: 'Q', time: 'T', presenca, fichas: { en, pt, wikidata }, brasileiro, hoje: 2026,
  provas: {
    jogosDe: new Map(Object.entries(espn).map(([a, n]) => [`Q T ${a}`, n])),
    emCampo: new Map(Object.entries(emCampo ?? {}).map(([a, partidas]) => [`Q T ${a}`, { partidas }])),
    reais: new Set(Object.keys(emCampo ?? {}).map((a) => `T ${a}`)),
  },
});

test('os jogos da ficha se dividem pelas temporadas; parcial vale metade', () => {
  assert.deepEqual(clube({ presenca: '2003-2004', en: [stint(2003, 2005, 60)] }), { 2003: 30, 2004: 30 });
  assert.deepEqual(clube({ presenca: '2003-2004,2005*', en: [stint(2003, 2006, 50)] }), { 2003: 20, 2004: 20, 2005: 10 });
  assert.deepEqual(clube({ presenca: '2003', en: [stint(2003, 2004, 80)] }), { 2003: 45 }, 'no máximo 45 por temporada');
  assert.deepEqual(clube({ presenca: '2024-2026', en: [stint(2024, null, 60)] }), { 2024: 20, 2025: 20, 2026: 20 }, 'passagem aberta vai até hoje');
});
test('duas passagens no mesmo clube não se misturam', () => {
  assert.deepEqual(clube({ presenca: '2003,2010-2011', en: [stint(2003, 2004, 10), stint(2010, 2012, 60)] }), { 2003: 10, 2010: 30, 2011: 30 });
});
test('a ficha em português soma todas as competições: vale 0,7', () => {
  assert.deepEqual(clube({ presenca: '2003', brasileiro: true, pt: [stint(2003, 2003, 40)], en: [stint(2003, 2003, 30)] }), { 2003: 28 });
  assert.deepEqual(clube({ presenca: '2003', pt: [stint(2003, 2003, 40)], en: [stint(2003, 2003, 30)] }), { 2003: 30 });
  assert.deepEqual(clube({ presenca: '2003', pt: [stint(2003, 2003, 40)] }), { 2003: 28 }, 'só há a portuguesa');
  assert.deepEqual(clube({ presenca: '2003', wikidata: [stint(2003, 2003, 12)] }), { 2003: 12 }, 'sem ficha, o Wikidata');
});
test('a ESPN vale mais que a ficha, e a escalação mais que as duas', () => {
  assert.deepEqual(clube({ presenca: '2003-2004', en: [stint(2003, 2005, 60)], espn: { 2003: 12 } }), { 2003: 12, 2004: 30 });
  assert.deepEqual(clube({ presenca: '2012', emCampo: { 2012: [0, 1, 4] }, espn: { 2012: 30 } }), { 2012: '13' });
  const muitas = clube({ presenca: '2012', emCampo: { 2012: [0, 69] } })[2012];
  assert.equal(BigInt(`0x${muitas}`), 1n | (1n << 69n));
});
test('sem número, sem estimativa', () => {
  assert.deepEqual(clube({ presenca: '2003' }), {});
  assert.deepEqual(clube({ presenca: '2003', en: [stint(2003, 2004, null)] }), {});
  assert.deepEqual(clube({ presenca: '2003', en: [stint(1990, 1995, 60)] }), {}, 'a passagem com número é outra');
});
test('seleção: média de jogos por ano', () => {
  const s = (en, pt = []) => jogosPorAnoNaSelecao({ time: 'S', fichas: { en, pt }, hoje: 2026 });
  assert.equal(s([stint(1999, 2008, 90, 'S')]), 9);
  assert.equal(s([stint(2024, null, 15, 'S')]), 5);
  assert.equal(s([stint(1999, 2008, 90, 'OUTRA')], [stint(2000, 2009, 40, 'S')]), 4, 'sem a inglesa, a portuguesa');
  assert.equal(s([]), null);
});
