// testes/partida.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida } from '../js/escalacoes/partida.js';
import { clubeDeTeste } from './apoio/clube.js';

function nova(de = 2016, ate = 2018, clube = clubeDeTeste()) {
  const relogio = { t: 0 };
  return { relogio, p: criarPartida({ clube, de, ate, agora: () => relogio.t }) };
}

test('período escolhido define vagas e tempo', () => {
  const { p } = nova();
  assert.deepEqual([p.temporadas.map((t) => t.ano), p.total, p.duracaoMs], [[2016, 2017, 2018], 33, 135000]);
  const { p: p2 } = nova(2017, 2018);
  assert.deepEqual([p2.total, p2.duracaoMs], [22, 90000]);
});
test('acerto preenche todas as aparições; repetido avisa', () => {
  const { p } = nova();
  assert.deepEqual(p.chutar('fred'), { tipo: 'acerto', ids: ['110'], vagas: 2, temporadas: 2 });
  assert.equal(p.acertos(), 2);
  assert.deepEqual(p.chutar('Fred'), { tipo: 'ja-foi', ids: ['110'], vagas: 0, temporadas: 0 });
  assert.deepEqual(p.chutar('Leonardo Silva'), { tipo: 'acerto', ids: ['103'], vagas: 3, temporadas: 3 });
});
test('erro, vazio, ambíguo e jogador fora do período', () => {
  const { p } = nova();
  assert.equal(p.chutar('Pelé').tipo, 'nao-esta');
  assert.equal(p.chutar('  ').tipo, 'vazio');
  const c = clubeDeTeste(); c.jogadores['115'].nome = 'Emerson Silva';
  assert.deepEqual(nova(2016, 2018, c).p.chutar('silva'), { tipo: 'ambiguo', ids: ['103', '115'], vagas: 0, temporadas: 0 });
  assert.equal(nova(2017, 2018).p.chutar('Pratto').tipo, 'nao-esta');
});
test('relógio pela hora real, mesmo com a aba parada', () => {
  const { p, relogio } = nova();
  relogio.t = 10_000; assert.equal(p.restanteMs(), 125_000);
  relogio.t = 500_000;
  assert.equal(p.restanteMs(), 0);
  assert.equal(p.encerrada(), true);
  assert.equal(p.chutar('Victor').tipo, 'encerrada');
  assert.deepEqual([p.resultado().motivo, p.resultado().tempoMs, p.resultado().acertos], ['tempo', 135000, 0]);
});
test('desistir encerra e guarda o tempo', () => {
  const { p, relogio } = nova();
  relogio.t = 42_000; p.desistir();
  assert.deepEqual([p.encerrada(), p.resultado().motivo, p.resultado().tempoMs], [true, 'desistiu', 42000]);
});
test('completar tudo encerra', () => {
  const { p, relogio } = nova(2018, 2018);
  relogio.t = 30_000;
  for (const n of ['Victor', 'Leonardo Silva', 'Emerson', 'Iago Maidana', 'Fábio Santos', 'Elias', 'Cazares', 'Adilson', 'Luan', 'Ricardo Oliveira', 'Otero']) p.chutar(n);
  assert.deepEqual([p.encerrada(), p.resultado().motivo, p.resultado().tempoMs], [true, 'completo', 30000]);
});
test('resultado marca acerto por vaga', () => {
  const { p } = nova();
  for (const n of ['Victor', 'Fred', 'Robinho', 'Elias', 'Cazares']) p.chutar(n);
  const r = p.resultado();
  assert.deepEqual([r.sigla, r.de, r.ate, r.acertos, r.total], ['CAM', 2016, 2018, 12, 33]);
  assert.deepEqual(r.temporadas[0].vagas.map((x) => x.acertou), [true, false, false, false, false, false, true, false, true, true, false]);
  assert.deepEqual(r.temporadas[0].vagas[0], { id: '101', pos: 'GOL', min: 5400, acertou: true });
});
test('nome completo idêntico de dois jogadores preenche os dois', () => {
  const c = clubeDeTeste(); c.jogadores['112'].nome = 'Elias';
  const { p } = nova(2016, 2018, c);
  assert.deepEqual(p.chutar('Elias'), { tipo: 'acerto', ids: ['112', '113'], vagas: 3, temporadas: 2 });
  assert.deepEqual([p.acertou('112'), p.acertou('113')], [true, true]);
  assert.equal(p.chutar('elias').tipo, 'ja-foi');
});
test('sobreposição parcial: só os ids novos contam', () => {
  const c = clubeDeTeste(); c.jogadores['111'].outros = ['Fred'];
  const { p } = nova(2016, 2018, c);
  assert.equal(p.chutar('Frederico Chaves Guedes').tipo, 'acerto');
  assert.deepEqual(p.chutar('Fred'), { tipo: 'acerto', ids: ['111'], vagas: 1, temporadas: 1 });
});
test('métodos funcionam desestruturados', () => {
  const { p } = nova();
  const { chutar, acertos, desistir, encerrada } = p;
  assert.equal(chutar('Victor').tipo, 'acerto');
  assert.equal(acertos(), 3);
  desistir();
  assert.equal(encerrada(), true);
});
test('chutar depois de desistir devolve encerrada', () => {
  const { p } = nova();
  p.desistir();
  assert.deepEqual(p.chutar('Victor'), { tipo: 'encerrada', ids: [], vagas: 0, temporadas: 0 });
  assert.equal(p.acertos(), 0);
});
test('o resultado conta os lances na ordem: os certos e os que não estavam', () => {
  const { p } = nova();
  for (const n of ['Fred', ' Pelé ', 'Fred', '', 'Victor']) p.chutar(n);
  assert.deepEqual(p.resultado().lances.map((l) => l.texto ?? l.ids.length), [1, 'Pelé', 1]);
});
