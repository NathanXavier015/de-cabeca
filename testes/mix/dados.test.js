import { test } from 'node:test';
import assert from 'node:assert/strict';
import { embaralhar } from '../../js/comum/embaralho.js';
import { carregarDia, carregarEscudosPequenos, carregarFiltros, carregarIndice, carregarTimes } from '../../js/mix/dados.js';
import { codificar } from '../../js/mix/grade.js';

const responde = (corpos) => async (url) => (url in corpos ? { ok: true, json: async () => corpos[url] } : { ok: false, status: 404 });

test('o dia sai desembaralhado, com um valor por ponto', async () => {
  const gabarito = { times: [{ id: 'Q1', nome: 'Um', pecas: 'a base', escudo: null, origem: null }], grade: codificar(3, 2, Uint8Array.of(0, 1, 1, 1, 0, 0)) };
  const buscar = responde({ 'b/dias/2027-01-09.json': { n: 1, tipo: 'clubes', imagem: '0001.webp', d: embaralhar(gabarito) } });
  const dia = await carregarDia('2027-01-09', buscar, 'b/');
  assert.deepEqual([dia.n, dia.tipo, dia.imagem, dia.l, dia.a, dia.times], [1, 'clubes', '0001.webp', 3, 2, gabarito.times]);
  assert.deepEqual([...dia.valores], [0, 1, 1, 1, 0, 0]);
  await assert.rejects(carregarDia('2027-01-10', buscar, 'b/'), /dados indisponíveis/);
});
test('sem a lista de escudos o jogo segue; sem as outras, não', async () => {
  const nada = responde({});
  assert.deepEqual(await carregarEscudosPequenos(nada, 'c/'), []);
  assert.equal(await carregarFiltros(nada, 'b/'), null);
  assert.deepEqual(await carregarFiltros(responde({ 'b/filtros.json': { ligas: [] } }), 'b/'), { ligas: [] });
  await assert.rejects(carregarIndice(nada, 'b/'));
  await assert.rejects(carregarTimes(nada, 'b/'));
  assert.deepEqual(await carregarEscudosPequenos(responde({ 'c/escudos.json': ['Q1'] }), 'c/'), ['Q1']);
  assert.deepEqual(await carregarIndice(responde({ 'b/indice.json': { primeiro: 'x' } }), 'b/'), { primeiro: 'x' });
  assert.deepEqual(await carregarTimes(responde({ 'b/times.json': { clubes: [] } }), 'b/'), { clubes: [] });
});
