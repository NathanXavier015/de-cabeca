import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubePorSigla } from '../../js/config.js';
import { lerCorrecoes, aplicarCorrecoes } from '../../robo/correcoes.js';
import { montarTemporada } from '../../robo/temporada.js';
import { publicarClube } from '../../robo/publicar.js';
import { lerApelidos } from '../../robo/nomes.js';

const ONZE = ['g', 'd1', 'd2', 'd3', 'd4', 'm1', 'm2', 'm3', 'm4', 'a1', 'a2'];
const POS = { g: 'G', d: 'CD', m: 'CM', a: 'CF' };
// 20 jogos: os 10 primeiros com "x" no lugar de a2 (id antigo), os 10 últimos com "x2" (id novo) e um reserva "r" que joga 70 min.
function brutos(ano = 2007) {
  const eventos = [], partidas = {};
  for (let i = 0; i < 20; i++) {
    const id = `e${i}`, data = `${ano}-05-${String(1 + i).padStart(2, '0')}`;
    eventos.push({ id, data, estado: 'post', concluido: true });
    const titulares = ONZE.map((j) => (j === 'a2' ? (i < 10 ? 'x' : 'x2') : j));
    const jogadores = titulares.map((j) => ({ id: j, nome: j === 'x' || j === 'x2' ? 'Patricio' : j.toUpperCase(), pos: POS[j[0]] ?? 'CF', tit: true, ent: 0, sai: 90 }));
    jogadores.push({ id: 'r', nome: 'Reserva', pos: 'CF', tit: false, ent: 20, sai: 90 });
    partidas[id] = { id, liga: 'bra.1', data, titulares: 11, jogadores };
  }
  return { ano, ligas: { 'bra.1': eventos }, partidas };
}
const gre = clubePorSigla('GRE');
const ids = (t) => t.time.map((v) => v.id).sort();

test('lê o CSV de correções: cabeçalho, comentários, linhas vazias e ano *', () => {
  const c = lerCorrecoes('﻿sigla;ano;id_origem;id_destino\n# comentário\n\nGRE;2007;x;x2\n FLA ; * ; 113878 ; 113878-FLA \nlinha;ruim\n');
  assert.deepEqual(c, [
    { sigla: 'GRE', ano: 2007, origem: 'x', destino: 'x2' },
    { sigla: 'FLA', ano: '*', origem: '113878', destino: '113878-FLA' },
  ]);
  assert.deepEqual(lerCorrecoes(''), []);
});

test('sem correção, o id dividido fica fora do time', () => {
  const t = montarTemporada(gre, 2007, brutos());
  assert.ok(!ids(t).includes('x') && !ids(t).includes('x2'));
  assert.ok(ids(t).includes('r'));
});

test('fusão soma os minutos dos dois ids e muda o time', () => {
  const t = montarTemporada(gre, 2007, brutos(), lerCorrecoes('GRE;2007;x;x2\n'));
  const x2 = t.time.find((v) => v.id === 'x2');
  assert.deepEqual({ min: x2.min, jogos: x2.jogos }, { min: 1800, jogos: 20 });
  assert.ok(!ids(t).includes('x') && !ids(t).includes('r'));
});

test('correção de outro clube ou de outro ano não se aplica; ano * vale para todos', () => {
  assert.ok(ids(montarTemporada(gre, 2007, brutos(), lerCorrecoes('FLA;2007;x;x2\nGRE;2008;x;x2\n'))).includes('r'));
  assert.ok(ids(montarTemporada(gre, 2007, brutos(), lerCorrecoes('GRE;*;x;x2\n'))).includes('x2'));
});

test('id inexistente é ignorado sem erro', () => {
  const b = brutos();
  assert.deepEqual(aplicarCorrecoes('GRE', 2007, b, lerCorrecoes('GRE;2007;nao-existe;outro\n')), b);
});

test('aplicar correções não altera os brutos originais', () => {
  const b = brutos();
  const antes = JSON.stringify(b);
  aplicarCorrecoes('GRE', 2007, b, lerCorrecoes('GRE;2007;x;x2\n'));
  assert.equal(JSON.stringify(b), antes);
});

test('partida com os dois ids não é fundida (seriam jogadores diferentes)', () => {
  const b = brutos();
  b.partidas.e0.jogadores.push({ id: 'x2', nome: 'Outro', pos: 'CF', tit: false, ent: 80, sai: 90 });
  const c = aplicarCorrecoes('GRE', 2007, b, lerCorrecoes('GRE;2007;x;x2\n'));
  assert.deepEqual(c.partidas.e0.jogadores.map((j) => j.id).filter((id) => id.startsWith('x')), ['x', 'x2']);
  assert.ok(c.partidas.e1.jogadores.some((j) => j.id === 'x2'));
});

test('separação: id novo com nome da ESPN do id de origem, apelido próprio e fora do Wikidata', () => {
  const b = brutos();
  for (const p of Object.values(b.partidas)) for (const j of p.jogadores) if (j.id === 'x' || j.id === 'x2') { j.id = '113878'; j.nome = 'Kleber'; }
  const correcoes = lerCorrecoes('GRE;2007;113878;113878-GRE2007\n');
  const clube = publicarClube({ clube: gre, brutosPorAno: new Map([[2007, b]]), hoje: '2008-03-01', publicados: new Set(),
    apelidos: lerApelidos('113878-GRE2007;Kléberson;\n113878;Kléber;Gladiador\n'), wikidata: { 113878: 'Kléber Gladiador' }, correcoes });
  assert.ok(clube.temporadas[0].time.some((v) => v.id === '113878-GRE2007'));
  assert.ok(!clube.temporadas[0].time.some((v) => v.id === '113878'));
  assert.deepEqual(clube.jogadores['113878-GRE2007'], { nome: 'Kléberson', outros: ['Kleber'] });
  assert.equal(clube.jogadores['113878'], undefined);
});

test('dois ids de origem que caem no mesmo destino na mesma partida ficam como estão', () => {
  const b = brutos();
  b.partidas.e0.jogadores.push({ id: 'y', nome: 'Patricio', pos: 'CF', tit: false, ent: 80, sai: 90 });
  const c = aplicarCorrecoes('GRE', 2007, b, lerCorrecoes('GRE;2007;x;alvo\nGRE;2007;y;alvo\n'));
  assert.deepEqual(c.partidas.e0.jogadores.map((j) => j.id).filter((id) => ['x', 'y', 'alvo'].includes(id)), ['x', 'y']);
  assert.ok(c.partidas.e1.jogadores.some((j) => j.id === 'alvo'));
});

test('fusão: o nome da ESPN que vale é o do id de destino, não o do id fundido', () => {
  const b = brutos();
  // o id a fundir (x) aparece nas partidas mais recentes, com outro nome
  for (const p of Object.values(b.partidas)) {
    for (const j of p.jogadores) {
      if (j.id === 'x') Object.assign(j, { id: 'x2', nome: 'Patrício' });
      else if (j.id === 'x2') Object.assign(j, { id: 'x', nome: 'Nome Esquisito do Feed' });
    }
  }
  const clube = publicarClube({ clube: gre, brutosPorAno: new Map([[2007, b]]), hoje: '2008-03-01', publicados: new Set(),
    apelidos: new Map(), wikidata: {}, correcoes: lerCorrecoes('GRE;2007;x;x2\n') });
  assert.equal(clube.jogadores.x2.nome, 'Patrício');
});
