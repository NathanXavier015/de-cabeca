import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarDia, carregarEscudos, carregarIndice, carregarNomes, carregarTimes } from '../../js/companheiros/dados.js';
import { embaralhar } from '../../js/companheiros/embaralho.js';

const site = (arquivos) => async (url) => (url in arquivos ? { ok: true, json: async () => arquivos[url] } : { ok: false, status: 404 });
test('lê o índice, os nomes e o desafio do dia', async () => {
  const buscar = site({ 'b/indice.json': { primeiro: 'x' }, 'b/nomes.json': { jogadores: [['A']] }, 'b/dias/2027-01-05.json': { d: embaralhar({ n: 36 }) } });
  assert.deepEqual(await carregarIndice(buscar, 'b/'), { primeiro: 'x' });
  assert.deepEqual(await carregarNomes(buscar, 'b/'), [['A']]);
  assert.deepEqual(await carregarDia('2027-01-05', buscar, 'b/'), { n: 36 });
  await assert.rejects(carregarDia('2027-01-06', buscar, 'b/'), /dados indisponíveis/);
});
test('sem a lista de escudos, o jogo segue só com os nomes', async () => {
  assert.deepEqual(await carregarEscudos(site({ 'b/escudos.json': ['Q1'] }), 'b/'), ['Q1']);
  assert.deepEqual(await carregarEscudos(site({}), 'b/'), []);
});
test('times: o que saiu da base não vem; outra falha é erro', async () => {
  const buscar = site({ 'b/times/Q1.json': { nome: 'Um' } });
  assert.deepEqual([...await carregarTimes(['Q1', 'Q2', 'Q1'], buscar, 'b/')], [['Q1', { nome: 'Um' }]]);
  await assert.rejects(carregarTimes(['Q1'], async () => ({ ok: false, status: 500 }), 'b/'), /dados indisponíveis/);
});
