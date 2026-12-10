import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerApelidos, nomeExibido, montarJogadores, consultarWikidata } from '../../robo/nomes.js';

test('lê apelidos', () => {
  const m = lerApelidos('﻿id_espn;apelido;outros\n# comentário\n77832;Fernandão;Fernando\n\n182522;Gabigol;Gabriel Barbosa| Gabi \n');
  assert.equal(m.size, 2);
  assert.deepEqual(m.get('77832'), { apelido: 'Fernandão', outros: ['Fernando'] });
  assert.deepEqual(m.get('182522'), { apelido: 'Gabigol', outros: ['Gabriel Barbosa', 'Gabi'] });
});
test('nome exibido: apelido; senão Wikidata se não alongar; senão ESPN', () => {
  assert.equal(nomeExibido({ espn: 'Fernando Lúcio da Costa', wikidata: null, apelido: 'Fernandão' }), 'Fernandão');
  assert.equal(nomeExibido({ espn: 'Rafael Toró Ferreira Francisco', wikidata: 'Toró' }), 'Toró');
  assert.equal(nomeExibido({ espn: 'Hulk', wikidata: 'Givanildo Vieira de Sousa' }), 'Hulk');
  assert.equal(nomeExibido({ espn: 'Igor Gomes' }), 'Igor Gomes');
});
test('jogadores com nomes alternativos aceitos', () => {
  const r = montarJogadores(new Map([['77832', 'Fernando Lúcio da Costa'], ['124068', 'Hulk']]),
    lerApelidos('id_espn;apelido;outros\n77832;Fernandão;Fernando\n'), { '77832': null, '124068': 'Givanildo Vieira de Sousa' });
  assert.deepEqual(r['77832'], { nome: 'Fernandão', outros: ['Fernando Lúcio da Costa', 'Fernando'] });
  assert.deepEqual(r['124068'], { nome: 'Hulk', outros: ['Givanildo Vieira de Sousa'] });
});
test('Wikidata em lote; quem não achou fica null', async () => {
  const pedidos = [];
  const buscar = async (url, opcoes) => { pedidos.push({ url, opcoes }); return { ok: true, status: 200, json: async () => ({ results: { bindings: [
    { id: { value: '182522' }, rotulo: { value: 'Gabigol' } }, { id: { value: '5' }, rotulo: { value: 'Fulano (futebolista)' } },
    { id: { value: '6' }, rotulo: { value: 'Q123' } }] } }) }; };
  assert.deepEqual(await consultarWikidata(['182522', '5', '6', '77832'], { buscar }), { '182522': 'Gabigol', '5': 'Fulano', '6': null, '77832': null });
  assert.equal(pedidos.length, 1);
  assert.match(decodeURIComponent(pedidos[0].url), /wdt:P3681/);
  assert.equal(pedidos[0].opcoes.headers['User-Agent'], 'robo-escalacoes/1.0');
});
test('nome da ESPN vazio: usa Wikidata, senão placeholder; nunca vazio', () => {
  assert.equal(nomeExibido({ espn: '', wikidata: 'Fulano de Tal' }), 'Fulano de Tal');
  assert.equal(nomeExibido({ espn: '' }), '');
  const r = montarJogadores(new Map([['1', ''], ['2', ''], ['3', 'Hulk']]), new Map(), { '1': 'Fulano de Tal', '2': null, '3': null });
  assert.equal(r['1'].nome, 'Fulano de Tal');
  assert.equal(r['2'].nome, 'Jogador 2');
  assert.deepEqual(r['2'].outros, []);
  assert.ok(Object.values(r).every((j) => j.nome !== ''));
});
