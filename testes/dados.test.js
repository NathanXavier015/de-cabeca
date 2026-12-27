// testes/dados.test.js — confere os dados reais publicados (roda também no robô antes de cada commit)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CLUBES, TIMES, clubePorSigla, timePorSigla, POSICOES, TIPOS_DE_AVISO } from '../js/config.js';
import { lerCampeoes } from '../robo/campeoes.js';

const pasta = new URL('../dados/', import.meta.url);
const ler = (p) => JSON.parse(readFileSync(new URL(p, pasta), 'utf8'));
const indice = ler('indice.json');
const siglas = TIMES.map((c) => c.sigla).sort(); // os 13 clubes e os campeões (CBR)

test('os 13 clubes e os campeões publicados, até pelo menos 2025', () => {
  assert.deepEqual(readdirSync(new URL('clubes/', pasta)).map((f) => f.replace('.json', '')).sort(), siglas);
  assert.deepEqual(Object.keys(indice.clubes).sort(), siglas);
  for (const [sigla, c] of Object.entries(indice.clubes)) {
    assert.ok(c.anos.at(-1) >= 2025 && c.anos.length >= 10 && c.anos.includes(c.ano_confiavel), sigla);
    assert.deepEqual(ler(`clubes/${sigla}.json`).temporadas.map((t) => t.ano), c.anos, sigla);
  }
});
test('cada temporada: 11 vagas, um goleiro, ordem, nomes e avisos válidos', () => {
  for (const sigla of siglas) {
    const c = ler(`clubes/${sigla}.json`);
    assert.equal(c.nome, timePorSigla(sigla).nome);
    for (const t of c.temporadas) {
      const onde = `${sigla} ${t.ano}`;
      assert.equal(t.time.length, 11, onde);
      assert.equal(t.time.filter((v) => v.pos === 'GOL').length, 1, onde);
      assert.equal(t.time[0].pos, 'GOL', onde);
      for (let i = 1; i < 11; i++) {
        const [a, b] = [t.time[i - 1], t.time[i]];
        assert.ok(POSICOES.indexOf(a.pos) < POSICOES.indexOf(b.pos) || (a.pos === b.pos && a.min >= b.min), onde);
      }
      assert.ok(t.time.every((v) => c.jogadores[v.id]?.nome?.trim()), onde);
      assert.ok(t.competicoes.reduce((s, x) => s + x.usados, 0) >= 20, onde);
      assert.ok(t.avisos.every((a) => TIPOS_DE_AVISO.includes(a.tipo) && a.texto), onde);
    }
  }
});
test('campeões: cada ano é do campeão da lista, só com o Brasileirão', () => {
  const lista = lerCampeoes(readFileSync(new URL('campeoes.csv', pasta), 'utf8'));
  const cbr = ler('clubes/CBR.json');
  for (const t of cbr.temporadas) {
    assert.equal(t.clube, lista.get(t.ano), `CBR ${t.ano}`);
    assert.ok(clubePorSigla(t.clube), `CBR ${t.ano}`);
    assert.deepEqual(t.competicoes.map((x) => x.liga), ['bra.1'], `CBR ${t.ano}`);
  }
  assert.deepEqual(CLUBES.filter((c) => c.sigla === 'CBR'), []);
});
test('conferência com valores medidos: Atlético-MG 2024', () => {
  const cam = ler('clubes/CAM.json');
  const t = cam.temporadas.find((x) => x.ano === 2024);
  assert.deepEqual(t.time.map((v) => v.id).sort(), ['124068', '152706', '184717', '201547', '205074', '207269', '223953', '257050', '258271', '262111', '268472']);
  assert.deepEqual([t.time[0].id, t.time[0].min], ['223953', 5310]);
  assert.equal(t.time.find((v) => v.id === '207269').pos, 'MEI'); // Guilherme Arana no meio, como explica a página Sobre
  assert.deepEqual(t.avisos, []);
  assert.equal(cam.ano_confiavel, 2017);
});
