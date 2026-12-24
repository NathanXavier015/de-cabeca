// Confere os desafios publicados (dados/companheiros/). Só a estrutura: a base muda todo mês, e dia que já chegou não muda junto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { diasEntre, numeroDoDia, PRIMEIRO_DIA, somarDias } from '../js/companheiros/dias.js';
import { desembaralhar } from '../js/companheiros/embaralho.js';
import { enderecoDaFoto, pastaDoCredito } from '../js/companheiros/fotos.js';
import { lerAjustes } from '../robo/companheiros/ajustes.js';

const pasta = new URL('../dados/companheiros/', import.meta.url);
const ler = (n) => JSON.parse(readFileSync(new URL(n, pasta), 'utf8'));
const datas = readdirSync(new URL('dias/', pasta)).map((f) => f.slice(0, -5)).sort();
const desafios = datas.map((d) => desembaralhar(ler(`dias/${d}.json`).d));
const nomes = new Map(ler('nomes.json').jogadores.map((j) => [j[0], j]));
const times = JSON.parse(readFileSync(new URL('../dados/carreiras/times.json', import.meta.url), 'utf8'));

test('um desafio por dia, sem buraco', () => {
  assert.deepEqual(ler('indice.json'), { primeiro: PRIMEIRO_DIA, ultimo: datas.at(-1) });
  assert.equal(datas[0], PRIMEIRO_DIA);
  datas.forEach((d, k) => assert.equal(d, somarDias(PRIMEIRO_DIA, k)));
});
test('cada desafio segue as regras', () => {
  desafios.forEach((d, k) => {
    const onde = `dia ${datas[k]}`;
    assert.deepEqual([d.data, d.n], [datas[k], numeroDoDia(datas[k])], onde);
    assert.ok(d.pistas.length === 4 || d.pistas.length === 5, onde);
    assert.equal(new Set(d.pistas.map((p) => p.idTime)).size, d.pistas.length, `${onde}: time repetido`);
    assert.equal(new Set([d.resposta.id, ...d.pistas.map((p) => p.id)]).size, d.pistas.length + 1, `${onde}: alguém repetido`);
    d.pistas.forEach((p, n) => {
      assert.ok(p.nome && p.time && p.periodo, onde);
      assert.ok(p.jogos >= 10 || !times[p.idTime], `${onde}: ${p.nome} com ${p.jogos} jogos`);
      if (n) assert.ok(p.jogos >= d.pistas[n - 1].jogos, `${onde}: fora de ordem`);
    });
    const fracas = d.pistas.filter((p) => times[p.idTime] && !times[p.idTime].selecao && p.jogos < 20);
    assert.ok(fracas.length <= d.pistas.length - 4 && !fracas.includes(d.pistas.at(-1)), `${onde}: menos de 20 jogos no clube, só a pista que completa as cinco`);
    if (d.acrescentada) assert.ok(d.pistas.length === 5 && d.pistas.some((p) => p.idTime === d.acrescentada), `${onde}: pista acrescentada`);
    assert.ok(nomes.has(d.resposta.id), `${onde}: a resposta não está na lista de chutes`);
  });
});
test('ninguém volta em menos de um ano, a não ser marcado pelo dono', () => {
  const { marcar } = lerAjustes(readFileSync(new URL('ajustes.csv', pasta), 'utf8'));
  const visto = new Map();
  desafios.forEach(({ resposta: { id } }, k) => {
    const antes = visto.get(id);
    if (antes && marcar.get(datas[k]) !== id && marcar.get(antes) !== id) assert.ok(diasEntre(antes, datas[k]) >= 365, `${id} em ${antes} e ${datas[k]}`);
    visto.set(id, datas[k]);
  });
});
test('todo time das carreiras tem o seu elenco, em arquivo pequeno', () => {
  const carreiras = Object.entries(ler('carreiras.json'));
  const arquivos = new Map(readdirSync(new URL('times/', pasta)).map((f) => [f.slice(0, -5), ler(`times/${f}`)]));
  for (const [id, meus] of carreiras) {
    assert.ok(nomes.has(id), id);
    for (const t of meus) assert.ok(arquivos.get(t)?.jogadores[id], `${id} em ${t}`);
  }
  assert.ok(carreiras.length > 3500 && arquivos.size > 1000);
  for (const id of arquivos.keys()) assert.ok(statSync(new URL(`times/${id}.json`, pasta)).size < 90_000, id);
});
test('a lista de nomes é leve e distingue todo mundo', () => {
  assert.ok(statSync(new URL('nomes.json', pasta)).size < 500_000);
  const chaves = [...nomes.values()].map(([, nome, , , detalhe]) => `${nome} (${detalhe ?? ''})`);
  assert.equal(new Set(chaves).size, chaves.length);
});
test('a lista de escudos bate com as imagens, todas leves', () => {
  const imagens = readdirSync(new URL('../img/times/', import.meta.url)).map((f) => f.slice(0, -4));
  const lista = ler('escudos.json');
  const guardadas = new Set(imagens);
  assert.deepEqual(lista.filter((id) => !guardadas.has(id)), []);
  assert.ok(lista.length > 1200);
  for (const id of imagens) assert.ok(statSync(new URL(`../img/times/${id}.png`, import.meta.url)).size < 60_000, id);
});
test('fotos: códigos válidos, com crédito guardado, e quase toda pista tem a sua', () => {
  const fotos = ler('fotos.json');
  const codigo = /^[0-9a-f]{2}[^|/?#\s]+\.(jpe?g|png|webp)(\|\d+)?$/i;
  const creditos = new Map(readdirSync(new URL('creditos/', pasta)).map((f) => [f.slice(0, -5), ler(`creditos/${f}`)]));
  const conferir = (id, foto) => {
    assert.match(foto, codigo, id);
    assert.match(enderecoDaFoto(foto, 250), /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//);
    assert.equal(creditos.get(pastaDoCredito(id))?.[id]?.length, 2, `${id} sem crédito`);
  };
  for (const [id, foto] of Object.entries(fotos)) {
    assert.ok(nomes.has(id), id);
    conferir(id, foto);
  }
  for (const f of readdirSync(new URL('times/', pasta))) for (const [id, j] of Object.entries(ler(`times/${f}`).jogadores)) if (j[6]) conferir(id, j[6]);
  assert.ok(statSync(new URL('fotos.json', pasta)).size < 220_000);
  const pistas = desafios.flatMap((d) => d.pistas);
  assert.ok(pistas.filter((p) => fotos[p.id]).length / pistas.length > 0.8);
});
