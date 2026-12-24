import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarElencos } from '../../../robo/companheiros/elencos.js';
import { mundo } from './mundo.js';

const montar = (m, torneios = {}) => montarElencos({ ...m, torneios });
test('um arquivo por time, com todo o elenco', () => {
  const m = mundo();
  m.por('FORA', { T1: '2000' }, {}, { naPool: false, nasc: null });
  m.por('GOL', { T1: '2000' }, { T1: { 2000: 5 } }, { goleiro: true, motivos: ['bola-de-prata'] });
  const { times } = montar(m);
  assert.deepEqual(times.T1, {
    nome: 'Time T1', selecao: false, calendario: 'europa',
    jogadores: {
      X: ['Jogador X', 1980, '2000-2001', { 2000: 38, 2001: 38 }, 2],
      F1: ['Jogador F1', 1980, '2000-2001', { 2000: 19, 2001: 19 }, 2],
      FORA: ['Jogador FORA', null, '2000', null, 0],
      GOL: ['Jogador GOL', 1980, '2000', { 2000: 5 }, 5],
    },
  });
});
test('a seleção leva o nome dos torneios que aparecem nela', () => {
  const m = mundo();
  m.base.jogadores.F7.p.S = 's2005-2012:Q1,Q9';
  const { times } = montar(m, { Q1: 'Copa do Mundo 2006', Q2: 'Eurocopa 2008' });
  assert.deepEqual(times.S.torneios, { Q1: 'Copa do Mundo 2006' });
});
test('carreiras: os times em que cada um da pool teve companheiro', () => {
  const m = mundo();
  m.por('SOZINHO', { T7: '2000', T1: '1990' }, {});
  m.times.T7 = { nome: 'Time T7', selecao: false, calendario: 'ano' };
  const { carreiras, times } = montar(m);
  assert.deepEqual(carreiras.X, ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'S']);
  assert.deepEqual(carreiras.F1, ['T1']);
  assert.equal(carreiras.SOZINHO, undefined);
  assert.equal(times.T7, undefined, 'time sem dupla nenhuma não tem arquivo');
});
test('xará da pool leva o nome completo; dupla separada à mão vai junto', () => {
  const m = mundo();
  m.pool.find((j) => j.id === 'F1').nome = 'Jogador X';
  m.pool.find((j) => j.id === 'F1').outros = ['Fulano de Tal'];
  m.base.separados = ['X|F1', 'X|F2'];
  m.por('OUTRO', { T1: '2000' }, {}, { naPool: false });
  const { times } = montar(m);
  assert.equal(times.T1.jogadores.F1[5], 'Fulano de Tal');
  assert.deepEqual(times.T1.separados, ['X|F1']);
  assert.equal('separados' in times.T3, false);
});
