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

test('recortar: uma beira misturada que ora entra, ora não entra na seleção sai toda igual, sem dentinhos', () => {
  // Quadrado azul sobre branco com beira meio a meio, um tico mais clara numa linha só.
  const meio = (y) => { const v = y === 13 ? 130 : 126; return [v, v, 228, 255]; };
  const imagem = criar(30, 30, (x, y) => (noQuadrado(x, y, 8, 21) ? AZUL : noQuadrado(x, y, 7, 22) ? meio(y) : BRANCO));
  const formas = [{ toque: [15, 15], tolerancia: 183 }];
  const selecao = selecionar(imagem, formas);
  assert.notEqual(selecao[12 * 30 + 7], selecao[13 * 30 + 7]);
  const peca = recortar(imagem, formas);
  const alfas = [11, 12, 13, 14, 15, 16].map((y) => cor(peca, 7 - peca.x, y - peca.y)[3]);
  assert.ok(alfas.every((v) => Math.abs(v - 128) < 12), String(alfas));
});

test('completar sobre um degradê fica liso: nenhum ponto foge da cor que estaria ali', () => {
  const degrade = criar(60, 60, (x, y) => [x * 2 + y * 2, 0, 0, 255]);
  const furo = selecionar(degrade, [{ poligono: [[12, 10], [48, 14], [30, 30], [44, 50], [15, 46]] }]);
  const tapada = completar(pintar(degrade, furo, [0, 255, 0]), furo);
  const pior = Math.max(...[...furo.keys()].filter((p) => furo[p]).map((p) => Math.abs(tapada.dados[p * 4] - degrade.dados[p * 4])));
  assert.ok(pior <= 3, `foge ${pior}`);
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

test('a beira que não é mistura fica da cor que é', () => {
  const contorno = criar(20, 20, (x, y) => (noQuadrado(x, y, 6, 13) ? BRANCO : noQuadrado(x, y, 5, 14) ? [0, 0, 0, 255] : AZUL));
  const peca = recortar(contorno, [{ menos: [0, 0] }]);
  assert.deepEqual(cor(peca, 0, 5), [0, 0, 0, 255], 'contorno de outra cor');
  const corte = recortar(criar(20, 20, () => AZUL), [{ poligono: [[5, 5], [15, 5], [15, 15], [5, 15]] }]);
  assert.deepEqual([corte.l, corte.a, cor(corte, 2, 5)], [12, 12, AZUL], 'corte no meio da mesma cor: a cor fica, com a beira suave');
});

test('recortar joga fora os farelos e avisa quando não sobra nada', () => {
  assert.deepEqual((({ l, a }) => [l, a])(recortar(anel, [{ cor: [5, 5] }], { minimo: 5 })), [10, 10]);
  assert.equal(recortar(anel, [{ toque: [0, 0] }, { tudo: true, fora: true }]), null);
});

test('recortar no meio de uma cor só: a beira segue o corte, suave, e não puxa nada de fora', () => {
  const [PRETO_, AMARELO_] = [[0, 0, 0, 255], [255, 210, 0, 255]];
  // tudo preto, com uma faixa amarela que passa a 2 pontos do corte
  const dados = new Uint8ClampedArray(60 * 60 * 4);
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) dados.set(x >= 42 ? AMARELO_ : PRETO_, (y * 60 + x) * 4);
  const peca = recortar({ l: 60, a: 60, dados }, [{ circulo: [30, 30, 10] }]);
  const alfa = (x, y) => (x < peca.x || y < peca.y || x >= peca.x + peca.l || y >= peca.y + peca.a ? 0 : peca.dados[((y - peca.y) * peca.l + x - peca.x) * 4 + 3]);
  assert.equal(alfa(30, 30), 255);
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) if (Math.hypot(x + 0.5 - 30, y + 0.5 - 30) > 11.5) assert.equal(alfa(x, y), 0, `${x},${y} é de fora`);
  assert.ok(alfa(40, 30) > 0 && alfa(40, 30) < 255, 'do lado da faixa amarela a beira também é suave');
  assert.ok(alfa(19, 30) > 0 && alfa(19, 30) < 255, 'e do outro lado');
});
