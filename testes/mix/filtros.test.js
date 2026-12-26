// Os filtros da tela de criar: por liga e pelo que há no escudo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarFiltros } from '../../js/mix/filtros.js';

const DADOS = {
  ligas: [['Brasil', [['Série A', ['Q1', 'Q2']], ['Outros do Brasil', ['Q3']]]], ['Outros países', [['Chile', ['Q4']]]]],
  elementos: [['Bichos', [['Pássaros', ['Q2', 'Q4']], ['Cavalos', ['Q3']]]], ['Figuras', [['Bola', ['Q4', 'Q1', 'Q2']]]]],
};
const POR_FAMA = ['Q4', 'Q2-3', 'Q1', 'Q3']; // o Q2 usa a 3ª imagem dele
const filtros = criarFiltros(DADOS, POR_FAMA);

test('a liga e o elemento filtram sozinhos ou juntos, por fama', () => {
  assert.deepEqual(filtros.achar({ liga: 'Série A', elemento: '' }), ['Q2-3', 'Q1']);
  assert.deepEqual(filtros.achar({ liga: '', elemento: 'Bola' }), ['Q4', 'Q2-3', 'Q1']);
  assert.deepEqual(filtros.achar({ liga: 'Série A', elemento: 'Pássaros' }), ['Q2-3']);
  assert.deepEqual(filtros.achar({ liga: 'Chile', elemento: 'Cavalos' }), []);
});

test('sem filtro nenhum não há o que achar: a tela mostra os conhecidos', () => {
  assert.equal(filtros.achar({ liga: '', elemento: '' }), null);
});

test('as opções vêm em grupos, na ordem dos dados', () => {
  assert.deepEqual(filtros.grupos('liga'), [['Brasil', ['Série A', 'Outros do Brasil']], ['Outros países', ['Chile']]]);
  assert.deepEqual(filtros.grupos('elemento'), [['Bichos', ['Pássaros', 'Cavalos']], ['Figuras', ['Bola']]]);
});

test('cada opção conta quantos escudos teria com o outro filtro como está', () => {
  assert.equal(filtros.contar('elemento', 'Pássaros', { liga: '', elemento: 'Cavalos' }), 2);
  assert.equal(filtros.contar('elemento', 'Pássaros', { liga: 'Série A', elemento: '' }), 1);
  assert.equal(filtros.contar('liga', 'Chile', { liga: 'Série A', elemento: 'Cavalos' }), 0);
});

test('escudo que saiu da tela de criar não aparece nem conta', () => {
  const menos = criarFiltros(DADOS, ['Q1']);
  assert.deepEqual(menos.achar({ liga: '', elemento: 'Bola' }), ['Q1']);
  assert.equal(menos.contar('elemento', 'Pássaros', { liga: '', elemento: '' }), 0);
});
