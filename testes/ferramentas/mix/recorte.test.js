import test from 'node:test';
import assert from 'node:assert/strict';
import { alargar, completar, recortar, pintar, selecionar } from '../../../ferramentas/mix/recorte.mjs';

const BRANCO = [255, 255, 255, 255];
const VERMELHO = [220, 0, 0, 255];
const AZUL = [0, 0, 200, 255];

/** Uma imagem de l×a; `ponto(x, y)` diz a cor. */
const criar = (l, a, ponto) => {
  const dados = new Uint8ClampedArray(l * a * 4);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) dados.set(ponto(x, y), (y * l + x) * 4);
  return { l, a, dados };
};
const noQuadrado = (x, y, i, f) => x >= i && x <= f && y >= i && y <= f;
const soma = (mascara) => mascara.reduce((s, v) => s + v, 0);
const cor = (imagem, x, y) => [...imagem.dados.slice((y * imagem.l + x) * 4, (y * imagem.l + x) * 4 + 4)];

// Anel vermelho de 10×10, com 1 ponto de espessura e miolo azul, sobre branco, e um ponto vermelho solto.
const anel = criar(20, 20, (x, y) => {
  if (noQuadrado(x, y, 6, 13)) return AZUL;
  if (noQuadrado(x, y, 5, 14) || (x === 18 && y === 18)) return VERMELHO;
  return BRANCO;
});

test('toque pega a região ligada; dentro pega o miolo; fora tira', () => {
  assert.equal(soma(selecionar(anel, [{ toque: [5, 5] }])), 36);
  assert.equal(soma(selecionar(anel, [{ toque: [5, 5], dentro: true }])), 100);
  assert.equal(soma(selecionar(anel, [{ toque: [5, 5], dentro: true }, { toque: [9, 9], fora: true }])), 36);
});

test('cor pega todos os pontos dela, e em limita a uma caixa ou a um polígono', () => {
  assert.equal(soma(selecionar(anel, [{ cor: [5, 5] }])), 37, 'o ponto solto entra');
  assert.equal(soma(selecionar(anel, [{ cor: [5, 5], em: [0, 0, 5, 19] }])), 10, 'só o lado esquerdo do anel');
  assert.equal(soma(selecionar(anel, [{ cor: [9, 9], em: [[0, 0], [10, 0], [10, 20], [0, 20]] }])), 32, 'metade do miolo');
});

test('menos pega tudo o que não é aquela cor', () => {
  assert.equal(soma(selecionar(anel, [{ menos: [0, 0] }])), 101);
  assert.equal(soma(selecionar(anel, [{ menos: [0, 0], em: [0, 0, 15, 15] }])), 100);
});

test('polígono, círculo e tudo só pegam o que é visível', () => {
  const recortado = criar(20, 20, (x) => (x < 10 ? VERMELHO : [0, 0, 0, 0]));
  assert.equal(soma(selecionar(recortado, [{ tudo: true }])), 200);
  assert.equal(soma(selecionar(recortado, [{ poligono: [[5, 0], [15, 0], [15, 20], [5, 20]] }])), 100);
  assert.ok(Math.abs(soma(selecionar(criar(20, 20, () => AZUL), [{ circulo: [10, 10, 5] }])) - 78) < 4);
});

test('ponto fora da imagem ou forma desconhecida é erro, e não seleção vazia', () => {
  assert.throws(() => selecionar(anel, [{ toque: [50, 5] }]), /50,5 está fora da imagem/);
  assert.throws(() => selecionar(anel, [{ tocar: [5, 5] }]), /forma desconhecida/);
});

test('alargar cresce ou encolhe', () => {
  const m = selecionar(anel, [{ toque: [5, 5], dentro: true }]);
  assert.equal(soma(alargar(m, 20, 20, 1)), 140, 'cresce para os lados, sem os cantos');
  assert.equal(soma(alargar(m, 20, 20, -1)), 64);
});

test('pintar troca a cor do que foi selecionado, ou apaga', () => {
  const m = selecionar(anel, [{ toque: [9, 9] }]);
  const pintada = pintar(anel, m, [1, 2, 3]);
  assert.deepEqual(cor(pintada, 9, 9), [1, 2, 3, 255]);
  assert.deepEqual(cor(pintada, 5, 5), VERMELHO);
  assert.deepEqual(cor(anel, 9, 9), AZUL, 'a original não muda');
  assert.equal(cor(pintar(anel, m, null), 9, 9)[3], 0);
});

test('completar tapa a seleção com as cores de volta dela', () => {
  const degrade = criar(20, 20, (x) => [x * 10, 0, 0, 255]);
  const furada = pintar(degrade, selecionar(degrade, [{ circulo: [10, 10, 4] }]), [0, 255, 0]);
  const tapada = completar(furada, selecionar(degrade, [{ circulo: [10, 10, 4] }]));
  for (const [x, y] of [[10, 10], [8, 10], [12, 9]]) {
    const [r, g] = cor(tapada, x, y);
    assert.equal(g, 0);
    assert.ok(Math.abs(r - x * 10) <= 25, `${x},${y}: ${r}`);
  }
  assert.deepEqual(cor(tapada, 2, 2), cor(degrade, 2, 2));
});

test('recortar suaviza a beira: a cor misturada com o fundo vira a cor da peça, meio transparente', () => {
  // Quadrado vermelho sobre azul com uma borda meio a meio, como as de uma imagem suavizada.
  const meio = [110, 0, 100, 255];
  const imagem = criar(20, 20, (x, y) => (noQuadrado(x, y, 6, 13) ? VERMELHO : noQuadrado(x, y, 5, 14) ? meio : AZUL));
  for (const [nome, formas] of Object.entries({
    'menos (pega a borda)': [{ menos: [0, 0] }], 'toque (deixa a borda de fora)': [{ toque: [9, 9] }], 'cor': [{ cor: [9, 9] }],
  })) {
    const peca = recortar(imagem, formas);
    assert.deepEqual([peca.l, peca.a], [10, 10], `${nome}: com a borda`);
    assert.deepEqual(cor(peca, 5, 5), VERMELHO, nome);
    const [r, , b, alfa] = cor(peca, 0, 5);
    assert.ok(Math.abs(alfa - 128) < 12, `${nome}: borda meio transparente: ${alfa}`);
    assert.ok(r > 200 && b < 20, `${nome}: e vermelha, sem o azul do fundo`);
  }
});

test('a beira que não é mistura fica como é', () => {
  const contorno = criar(20, 20, (x, y) => (noQuadrado(x, y, 6, 13) ? BRANCO : noQuadrado(x, y, 5, 14) ? [0, 0, 0, 255] : AZUL));
  const peca = recortar(contorno, [{ menos: [0, 0] }]);
  assert.deepEqual(cor(peca, 0, 5), [0, 0, 0, 255], 'contorno de outra cor');
  const corte = recortar(criar(20, 20, () => AZUL), [{ poligono: [[5, 5], [15, 5], [15, 15], [5, 15]] }]);
  assert.deepEqual([corte.l, corte.a, cor(corte, 0, 5)], [10, 10, AZUL], 'corte no meio da mesma cor');
});

test('recortar joga fora os farelos e avisa quando não sobra nada', () => {
  assert.deepEqual((({ l, a }) => [l, a])(recortar(anel, [{ cor: [5, 5] }], { minimo: 5 })), [10, 10]);
  assert.equal(recortar(anel, [{ toque: [0, 0] }, { tudo: true, fora: true }]), null);
});
