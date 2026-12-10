import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLUBES, LIGAS, ligasDoClube, clubePorSigla, SEGUNDOS_POR_TEMPORADA, MIN_JOGOS_VALIDOS, TIPOS_DE_AVISO } from '../js/config.js';

test('13 clubes com id ESPN e estadual', () => {
  assert.deepEqual(CLUBES.map((c) => c.sigla), ['CAM', 'CAP', 'BOT', 'COR', 'CRU', 'FLA', 'FLU', 'GRE', 'INT', 'PAL', 'SAN', 'SAO', 'VAS']);
  assert.equal(clubePorSigla('CAM').espn, '7632');
  assert.equal(clubePorSigla('CAP').estadual, null);
  assert.match(clubePorSigla('CAP').nota, /Paranaense/);
  assert.equal(clubePorSigla('GRE').estadual, 'bra.camp.gaucho');
  assert.ok(CLUBES.every((c) => c.escudo && /^#[0-9A-F]{6}$/.test(c.cor) && /^#[0-9A-F]{6}$/.test(c.cor2)));
  assert.equal(clubePorSigla('XYZ'), null);
});

test('ligas do clube: nacionais, estadual e continentais', () => {
  assert.deepEqual(ligasDoClube(clubePorSigla('FLA')), ['bra.1', 'bra.2', 'bra.copa_do_brazil', 'bra.supercopa_do_brazil', 'bra.camp.carioca',
    'conmebol.libertadores', 'conmebol.sudamericana', 'conmebol.recopa', 'fifa.cwc', 'fifa.intercontinental_cup']);
  assert.equal(ligasDoClube(clubePorSigla('CAP')).length, 9);
  assert.equal(LIGAS['fifa.intercontinental_cup'].tipo, 'continental');
  assert.equal(LIGAS['bra.camp.gaucho'].nome, 'Gaúcho');
});

test('constantes do jogo', () => {
  assert.equal(SEGUNDOS_POR_TEMPORADA, 45);
  assert.equal(MIN_JOGOS_VALIDOS, 20);
  assert.deepEqual(TIPOS_DE_AVISO, ['sem-estadual', 'estadual-incompleto', 'brasileirao-incompleto', 'jogos-descartados']);
});
