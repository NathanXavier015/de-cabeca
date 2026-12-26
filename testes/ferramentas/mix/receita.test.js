import test from 'node:test';
import assert from 'node:assert/strict';
import { executar } from '../../../ferramentas/mix/receita.mjs';
import { decodificar } from '../../../js/mix/grade.js';

const AZUL = [0, 0, 200, 255];
const VERMELHO = [220, 0, 0, 255];
const VERDE = [0, 160, 0, 255];
const VAZIO = [0, 0, 0, 0];
const criar = (l, a, ponto) => {
  const dados = new Uint8ClampedArray(l * a * 4);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) dados.set(ponto(x, y), (y * l + x) * 4);
  return { l, a, dados };
};
const no = (x, y, x0, y0, x1, y1) => x >= x0 && x < x1 && y >= y0 && y < y1;
// A base: 60×60 azul com um quadrado vermelho de 20×20 no meio, em volta de uma margem vazia de 10.
// O outro time: fundo azul, com um quadrado verde de 40×40 e um vermelho de 10×40.
const IMAGENS = {
  'Q1.png': criar(80, 80, (x, y) => (no(x, y, 30, 30, 50, 50) ? VERMELHO : no(x, y, 10, 10, 70, 70) ? AZUL : VAZIO)),
  'Q2.png': criar(80, 80, (x, y) => (no(x, y, 10, 10, 50, 50) ? VERDE : no(x, y, 60, 10, 70, 50) ? VERMELHO : AZUL)),
};
const apoio = { ler: async (arquivo) => IMAGENS[arquivo], nome: (q) => ({ Q1: 'Um', Q2: 'Dois' })[q] };
const montada = {
  tipo: 'clubes', base: 'Q1',
  apagar: [{ formas: [{ toque: [40, 40] }], cor: [15, 15] }],
  pecas: [
    { time: 'Q2', nome: 'a bola', formas: [{ toque: [20, 20] }], x: 40, y: 40, tamanho: 20 },
    { time: 'Q2', nome: 'a letra A', formas: [{ toque: [65, 20] }], x: 40, y: 20, tamanho: 16 },
  ],
};
const contar = (valores) => valores.reduce((c, v) => ({ ...c, [v]: (c[v] ?? 0) + 1 }), {});
const cor = (imagem, x, y) => [...imagem.dados.slice((y * imagem.l + x) * 4, (y * imagem.l + x) * 4 + 4)];

test('duas peças do mesmo time viram um time só', async () => {
  const { imagem, gabarito } = await executar(montada, apoio);
  assert.deepEqual(gabarito.times.map((t) => [t.id, t.nome, t.pecas, t.escudo]), [['Q1', 'Um', 'a base', 'Q1.png'], ['Q2', 'Dois', 'a bola e a letra A', 'Q2.png']]);
  const { l, a } = gabarito.grade;
  assert.deepEqual([l, a], [imagem.l, imagem.a]);
  assert.deepEqual([l, a], [84, 84], 'a base visível, mais 12 de cada lado');
  const valores = decodificar(gabarito.grade);
  assert.deepEqual(contar(valores), { 0: 84 * 84 - 3600, 1: 3600 - 400 - 64, 2: 464 });
  assert.deepEqual(cor(imagem, 42, 42), VERDE, 'o centro da peça foi para o centro da base');
  assert.deepEqual(cor(imagem, 42, 22), VERMELHO);
  assert.equal(cor(imagem, 2, 2)[3], 0);
});

test('a origem mostra só o que foi usado de cada escudo', async () => {
  const { gabarito: { times } } = await executar(montada, apoio);
  const [base, outro] = times.map((t) => decodificar(t.origem));
  assert.equal(base[15 * 80 + 15], 1);
  assert.equal(base[40 * 80 + 40], 0, 'o que saiu da base fica apagado');
  assert.equal(base[20 * 80 + 40], 0, 'e o que uma peça cobriu também');
  assert.equal(base[5 * 80 + 5], 0);
  assert.equal(outro.reduce((s, v) => s + v, 0), 40 * 40 + 10 * 40);
});

test('girar, espelhar e esticar', async () => {
  const so = (peca) => executar({ ...montada, pecas: [{ ...montada.pecas[1], x: 40, y: 40, ...peca }] }, apoio);
  const deitada = await so({ giro: 90 });
  assert.deepEqual([cor(deitada.imagem, 48, 42), cor(deitada.imagem, 42, 48)], [VERMELHO, AZUL]);
  const larga = await so({ esticar: 4 });
  assert.deepEqual(contar(decodificar(larga.gabarito.grade))[2], 256, '4×16 esticado quatro vezes');
  const metade = { nome: 'os dois lados', formas: [{ poligono: [[10, 20], [55, 20], [55, 30], [10, 30]] }], tamanho: 45 }; // verde à esquerda, azul à direita
  assert.deepEqual(cor((await so(metade)).imagem, 25, 42), VERDE);
  assert.deepEqual(cor((await so({ ...metade, espelho: true })).imagem, 60, 42), VERDE);
});

test('janela: a peça só aparece dentro daquela parte da base', async () => {
  const { gabarito } = await executar({ ...montada, apagar: [], pecas: [{ ...montada.pecas[0], tamanho: 60, janela: [{ toque: [40, 40] }] }] }, apoio);
  assert.equal(contar(decodificar(gabarito.grade))[2], 400);
});

test('peça da própria base e escudo novo do mesmo time', async () => {
  const { gabarito } = await executar({ ...montada, pecas: [{ ...montada.pecas[0], time: 'Q1', formas: [{ toque: [40, 40] }], nome: 'o quadrado' }, { ...montada.pecas[1], time: 'Q2-2' }] },
    { ...apoio, ler: async (arquivo) => IMAGENS[arquivo.replace('-2', '')] });
  assert.deepEqual(gabarito.times.map((t) => [t.id, t.pecas, t.escudo]), [['Q1', 'a base e o quadrado', 'Q1.png'], ['Q2', 'a letra A', 'Q2-2.png']]);
});

test('receita ruim para com o motivo', async () => {
  const com = (i, mudar) => executar({ ...montada, pecas: montada.pecas.map((p, j) => (i === j ? { ...p, ...mudar } : p)) }, apoio);
  await assert.rejects(com(0, { formas: [{ toque: [20, 20] }, { tudo: true, fora: true }] }), /peça 1 \(a bola\): nada selecionado/);
  await assert.rejects(executar({ ...montada, pecas: [montada.pecas[1], { ...montada.pecas[0], y: 20, tamanho: 40 }] }, apoio), /peça 1 \(a letra A\): ficou escondida/);
  await assert.rejects(com(1, { time: 'Q9' }), /peça 2 \(a letra A\): time sem nome: Q9/);
  await assert.rejects(com(1, { tamanho: undefined }), /peça 2 \(a letra A\): falta tamanho/);
  await assert.rejects(com(1, { giros: 3 }), /peça 2 \(a letra A\): campo desconhecido: giros/);
});
