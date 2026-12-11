import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubePorSigla, LIGAS } from '../../js/config.js';
import { avisosDaTemporada, anoConfiavel } from '../../robo/qualidade.js';

const cam = clubePorSigla('CAM'), cap = clubePorSigla('CAP');
const c = (liga, jogos, usados = jogos) => ({ liga, nome: LIGAS[liga].nome, jogos, usados });
const textos = (a) => a.map((x) => x.texto);

test('temporada completa não tem aviso', () => {
  assert.deepEqual(avisosDaTemporada(cam, 2024, [c('bra.1', 38), c('bra.camp.mineiro', 12), c('conmebol.libertadores', 13)]), []);
});
test('sem estadual e jogos descartados', () => {
  assert.deepEqual(avisosDaTemporada(cam, 2015, [c('bra.1', 38, 30), c('bra.copa_do_brazil', 8)]), [
    { tipo: 'sem-estadual', texto: 'Sem o Mineiro: a fonte não tem os jogos do estadual deste ano.' },
    { tipo: 'jogos-descartados', texto: '8 jogos sem escalação confiável ficaram fora da conta.' },
  ]);
});
test('estadual curto e Série B com jogos faltando', () => {
  assert.deepEqual(textos(avisosDaTemporada(cam, 2023, [c('bra.2', 30), c('bra.camp.mineiro', 4)])),
    ['Mineiro: só 4 jogos na fonte.', 'Série B: só 30 de 38 jogos na fonte.']);
});
test('exceção: Brasileirão 2016 do Atlético-MG teve 37 jogos', () => {
  assert.deepEqual(avisosDaTemporada(cam, 2016, [c('bra.1', 37), c('bra.camp.mineiro', 10)]), []);
});
test('um jogo descartado, no singular', () => {
  assert.deepEqual(textos(avisosDaTemporada(cam, 2024, [c('bra.1', 38, 37), c('bra.camp.mineiro', 12)])),
    ['1 jogo sem escalação confiável ficou fora da conta.']);
});
test('Athletico-PR não recebe aviso de estadual', () => {
  assert.deepEqual(avisosDaTemporada(cap, 2024, [c('bra.1', 38)]), []);
});
test('ano confiável', () => {
  const t = (ano, ligas) => ({ ano, competicoes: ligas.map((l) => c(l, 10)) });
  assert.equal(anoConfiavel(cam, [t(2014, ['bra.1', 'bra.camp.mineiro']), t(2016, ['bra.1']), t(2017, ['bra.1', 'bra.camp.mineiro']), t(2018, ['bra.1'])]), 2017);
  assert.equal(anoConfiavel(clubePorSigla('FLA'), [t(2016, ['bra.1', 'bra.camp.carioca']), t(2020, ['bra.1'])]), 2016);
  assert.equal(anoConfiavel(cap, [t(2010, ['bra.1']), t(2016, ['bra.1'])]), 2016);
  assert.equal(anoConfiavel(cam, [t(2016, ['bra.1']), t(2017, ['bra.1'])]), 2016);
  assert.equal(anoConfiavel(cam, [t(2012, ['bra.1', 'bra.camp.mineiro']), t(2014, ['bra.1'])]), 2014);
});
test('sem Série A nem B na fonte: aviso de campeonato nacional ausente', () => {
  assert.deepEqual(avisosDaTemporada(clubePorSigla('BOT'), 2015, [c('bra.camp.carioca', 12)]).filter((a) => a.tipo === 'brasileirao-incompleto'),
    [{ tipo: 'brasileirao-incompleto', texto: 'Sem o campeonato nacional (Série A ou B) na fonte.' }]);
});
