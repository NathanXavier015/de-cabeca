import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarBusca } from '../../js/companheiros/busca.js';

// Por fama, como em nomes.json.
const JOGADORES = [
  ['CR7', 'Cristiano Ronaldo', 1985, [], null],
  ['R9', 'Ronaldo', 1976, ['Ronaldo Nazário', 'Fenômeno'], null],
  ['R10', 'Ronaldinho Gaúcho', 1980, ['Ronaldinho'], null],
  ['FRED', 'Fred', 1983, ['Frederico Chaves'], null],
  ['FRE2', 'Frederico Guedes', 1990, [], null],
  ['ZE', 'Zé Roberto', 1974, [], null],
  ['P1', 'Paulinho', 1988, [], 'José Paulo Bezerra'],
  ['P2', 'Paulinho', 1988, [], 'Paulo Luiz Santos'],
  ['KAN', "N'Golo Kanté", 1991, [], null],
  ['MES', 'Lionel Messi', 1987, [], null],
  ['MSS', 'Junior Messias', 1991, [], null],
];
const busca = criarBusca(JOGADORES);
const achados = (texto, limite) => busca.sugerir(texto, limite).map((p) => p.id);

test('acha pelo começo de qualquer palavra, sem acento e sem capricho', () => {
  assert.deepEqual(achados('zé ro'), ['ZE']);
  assert.deepEqual(achados(' ZE  RO '), ['ZE']);
  assert.deepEqual(achados('aldinho'), [], 'meio de palavra não vale');
  assert.deepEqual(achados('fenom'), ['R9'], 'apelido');
  assert.deepEqual(achados('bezerra'), ['P1'], 'nome completo de quem tem xará');
  assert.deepEqual(achados('ngolo'), ['KAN']);
  assert.deepEqual(achados(''), []);
});
test('quem começa pelo nome mostrado vem antes; no empate, a fama', () => {
  assert.deepEqual(achados('ronald'), ['R9', 'R10', 'CR7']);
  assert.deepEqual(achados('ronald', 2), ['R9', 'R10']);
});
test('a pessoa vem pronta para mostrar', () => {
  assert.deepEqual(busca.pessoa('P1'), { id: 'P1', nome: 'Paulinho', nasc: 1988, detalhe: 'José Paulo Bezerra' });
  assert.deepEqual(busca.pessoa('ZE'), { id: 'ZE', nome: 'Zé Roberto', nasc: 1974 });
  assert.equal(busca.pessoa('NINGUEM'), null);
});
test('Enter sem escolher na lista', () => {
  assert.deepEqual(busca.resolver('Fred'), { tipo: 'ok', id: 'FRED' }, 'o nome inteiro vale mais que Frederico');
  assert.deepEqual(busca.resolver('Paulinho'), { tipo: 'ambiguo', id: null });
  assert.deepEqual(busca.resolver('cris'), { tipo: 'ok', id: 'CR7' }, 'só um combina');
  assert.deepEqual(busca.resolver('Messi'), { tipo: 'ok', id: 'MES' }, 'a palavra inteira vale mais que Messias');
  assert.deepEqual(busca.resolver('Roberto'), { tipo: 'ok', id: 'ZE' });
  assert.deepEqual(busca.resolver('ro'), { tipo: 'ambiguo', id: null });
  assert.deepEqual(busca.resolver('xyz'), { tipo: 'nenhum', id: null });
  assert.deepEqual(busca.resolver('  '), { tipo: 'vazio', id: null });
});
test('nome e apelido digitados juntos', () => {
  const b = criarBusca([['CR7', 'Cristiano Ronaldo', 1985, [], null], ['R9', 'Ronaldo', 1976, [], 'Fenômeno'], ['R2', 'Ronaldo', 1977, [], 'Guiaro']]);
  assert.deepEqual(b.sugerir('ronaldo feno').map((p) => p.id), ['R9']);
  assert.deepEqual(b.resolver('Ronaldo Fenômeno'), { tipo: 'ok', id: 'R9' });
  assert.equal(b.resolver('ronaldo').tipo, 'ambiguo');
});
