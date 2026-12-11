import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerExtras, extrasDe } from '../../robo/extras.js';

const TEXTO = `sigla;ano;liga;id;data
# comentário
BOT;2015;bra.2;418172;2015-05-10

BOT;2015;bra.2;418163;2015-05-16
FLA;2016;bra.1;1;2016-01-02
`;

test('lê o CSV ignorando cabeçalho, comentários e linhas vazias', () => {
  assert.deepEqual(lerExtras(TEXTO), [
    { sigla: 'BOT', ano: 2015, liga: 'bra.2', id: '418172', data: '2015-05-10' },
    { sigla: 'BOT', ano: 2015, liga: 'bra.2', id: '418163', data: '2015-05-16' },
    { sigla: 'FLA', ano: 2016, liga: 'bra.1', id: '1', data: '2016-01-02' },
  ]);
});
test('extrasDe filtra por clube, ano e liga', () => {
  const extras = lerExtras(TEXTO);
  assert.deepEqual(extrasDe(extras, 'BOT', 2015, 'bra.2').map((e) => e.id), ['418172', '418163']);
  assert.deepEqual(extrasDe(extras, 'BOT', 2015, 'bra.1'), []);
  assert.deepEqual(extrasDe(undefined, 'BOT', 2015, 'bra.2'), []);
});
test('linha inválida lança erro com o número da linha', () => {
  assert.throws(() => lerExtras('sigla;ano;liga;id;data\nBOT;2015;bra.2;1'), /linha 2/);
  assert.throws(() => lerExtras('sigla;ano;liga;id;data\n\nBOT;15;bra.2;1;2015-05-10'), /linha 3.*ano/);
  assert.throws(() => lerExtras('BOT;2015;bra.2;abc;2015-05-10'), /linha 1.*id/);
  assert.throws(() => lerExtras('BOT;2015;bra.2;1;10/05/2015'), /linha 1.*data/);
  assert.throws(() => lerExtras('BOT;2015;bra.99;1;2015-05-10'), /linha 1.*liga/);
  assert.throws(() => lerExtras('XXX;2015;bra.2;1;2015-05-10'), /linha 1.*clube/);
});
