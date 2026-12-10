import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarIndice, carregarClube } from '../js/escalacoes/dados.js';
import { clubeDeTeste, indiceDeTeste } from './apoio/clube.js';

const resposta = (corpo, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => corpo });

test('carrega o índice da pasta base', async () => {
  const pedidos = [];
  const buscar = async (url) => { pedidos.push(url); return resposta(indiceDeTeste()); };
  assert.deepEqual(await carregarIndice(buscar, 'base/'), indiceDeTeste());
  assert.deepEqual(pedidos, ['base/indice.json']);
});

test('clube fica guardado na memória', async () => {
  const pedidos = [];
  const buscar = async (url) => { pedidos.push(url); return resposta(clubeDeTeste()); };
  const a = await carregarClube('CAM', buscar, 'cache/');
  const b = await carregarClube('CAM', buscar, 'cache/');
  assert.equal(a.nome, 'Atlético-MG');
  assert.equal(a, b);
  assert.deepEqual(pedidos, ['cache/clubes/CAM.json']);
});

test('resposta com erro: dados indisponíveis, e a próxima tentativa busca de novo', async () => {
  let vezes = 0;
  const falha = async () => { vezes++; return resposta('erro', false); };
  await assert.rejects(carregarClube('CAM', falha, 'falha/'), { message: 'dados indisponíveis' });
  await assert.rejects(carregarClube('CAM', falha, 'falha/'), { message: 'dados indisponíveis' });
  assert.equal(vezes, 2);
  await assert.rejects(carregarIndice(falha, 'falha/'), { message: 'dados indisponíveis' });
});
