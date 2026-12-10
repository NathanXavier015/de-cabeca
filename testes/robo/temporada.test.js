import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubePorSigla } from '../../js/config.js';
import { montarTemporada, temporadaEncerrada } from '../../robo/temporada.js';

const ONZE = ['g', 'd1', 'd2', 'd3', 'd4', 'm1', 'm2', 'm3', 'm4', 'a1', 'a2'];
const POS = { g: 'G', d: 'CD', m: 'CM', a: 'CF' };
const onze = () => ONZE.map((id) => ({ id, nome: id.toUpperCase(), pos: POS[id[0]], tit: true, ent: 0, sai: 90 }));
function brutosDeTeste({ ano = 2024, validos = 20, invalidos = 0, pendentes = [] } = {}) {
  const eventos = [], partidas = {};
  for (let i = 0; i < validos + invalidos; i++) {
    const id = `e${i}`, data = `${ano}-05-${String(1 + (i % 28)).padStart(2, '0')}`;
    eventos.push({ id, data, estado: 'post', concluido: true });
    partidas[id] = { id, liga: 'bra.1', data, titulares: i < validos ? 11 : 0, jogadores: i < validos ? onze() : [] };
  }
  for (const data of pendentes) eventos.push({ id: `p-${data}`, data, estado: 'pre', concluido: false });
  return { ano, ligas: { 'bra.1': eventos }, partidas };
}
const cam = clubePorSigla('CAM');

test('temporada com 20 jogos válidos entra, com avisos', () => {
  const t = montarTemporada(cam, 2024, brutosDeTeste({ invalidos: 2, pendentes: ['2024-12-20'] }));
  assert.deepEqual(t.competicoes, [{ liga: 'bra.1', nome: 'Brasileirão', jogos: 22, usados: 20 }]);
  assert.deepEqual(t.avisos.map((a) => a.texto), ['Sem o Mineiro: a fonte não tem os jogos do estadual deste ano.',
    'Brasileirão: só 22 de 38 jogos na fonte.', '2 jogos sem escalação confiável ficaram fora da conta.']);
  assert.deepEqual(t.time.map((v) => v.id), ONZE);
  assert.deepEqual(t.time[0], { id: 'g', pos: 'GOL', min: 1800, tit: 20, jogos: 20 });
});
test('menos de 20 jogos válidos: fica fora', () => {
  assert.equal(montarTemporada(cam, 2024, brutosDeTeste({ validos: 19, invalidos: 5 })), null);
});
test('temporada encerrada', () => {
  assert.equal(temporadaEncerrada(2024, brutosDeTeste(), '2024-12-01'), false);                           // antes de 15/dez
  assert.equal(temporadaEncerrada(2024, brutosDeTeste(), '2024-12-15'), true);
  assert.equal(temporadaEncerrada(2024, brutosDeTeste({ pendentes: ['2024-12-22'] }), '2024-12-20'), false); // jogo marcado
  assert.equal(temporadaEncerrada(2024, brutosDeTeste({ pendentes: ['2024-10-01'] }), '2024-12-20'), true);  // pendência velha (>30 dias) não segura
  assert.equal(temporadaEncerrada(2020, brutosDeTeste({ ano: 2020, pendentes: ['2021-02-25'] }), '2021-02-10'), false); // Brasileirão 2020
  assert.equal(temporadaEncerrada(2024, brutosDeTeste({ pendentes: ['2025-03-05'] }), '2025-03-01'), true);  // 1º/mar: publica de qualquer jeito
});
