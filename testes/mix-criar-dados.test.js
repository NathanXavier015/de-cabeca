// Os escudos oferecidos na tela de criar: cada um precisa da imagem, do mapa de áreas do mesmo tamanho e de um nome que dê para chutar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CABECALHO, montarFiltros } from '../ferramentas/mix/filtros.mjs';
import { lerLinhas } from '../ferramentas/mix/times.mjs';
import { lerAreas } from '../js/mix/areas.js';
import { idDe } from '../js/mix/criacao.js';

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url));
const json = (caminho) => JSON.parse(ler(caminho));
const escudos = json('dados/mix/criar.json');

test('a lista de criar: um escudo por clube, todos com nome no jogo', () => {
  const nomes = new Map(json('dados/mix/times.json').clubes);
  assert.ok(escudos.length > 450, `${escudos.length} escudos`);
  assert.equal(new Set(escudos.map(idDe)).size, escudos.length);
  assert.deepEqual(escudos.filter((e) => !nomes.has(idDe(e))), []);
});

test('cada escudo de criar tem imagem e mapa que combinam', () => {
  for (const escudo of escudos) {
    const png = ler(`img/mix/escudos/${escudo}.png`);
    const { l, a, valores, n } = lerAreas(json(`dados/mix/areas/${escudo}.json`));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [l, a], escudo);
    assert.ok(Math.max(l, a) <= 512, `${escudo}: grande demais`);
    assert.ok(n >= 1 && n <= 250, `${escudo}: ${n} áreas`);
    const existem = new Set(valores);
    for (let k = 1; k <= n; k++) assert.ok(existem.has(k), `${escudo}: a área ${k} não aparece no mapa`);
    const cantos = [0, l - 1, l * (a - 1), l * a - 1].map((p) => valores[p]);
    assert.ok(!cantos.every((k) => k && k === cantos[0]), `${escudo}: veio com fundo?`);
  }
});

test('os filtros de criar estão em dia: cada escudo em uma liga só, e quase todos com algum elemento marcado', () => {
  const filtros = json('dados/mix/filtros.json');
  assert.deepEqual(filtros, montarFiltros(lerLinhas(ler('ferramentas/mix/filtros.csv').toString(), CABECALHO), escudos), 'rode node ferramentas/mix/filtros.mjs');
  const [ligas, elementos] = [filtros.ligas, filtros.elementos].map((grupos) => grupos.flatMap(([, opcoes]) => opcoes));
  const times = escudos.map(idDe).sort();
  assert.deepEqual(ligas.flatMap(([, ids]) => ids).sort(), times);
  const marcados = new Set(elementos.flatMap(([, ids]) => ids));
  assert.ok(times.filter((q) => !marcados.has(q)).length <= times.length / 20, 'escudos sem nada marcado');
  for (const opcoes of [ligas, elementos]) assert.equal(new Set(opcoes.map(([nome]) => nome)).size, opcoes.length, 'opção repetida');
});
