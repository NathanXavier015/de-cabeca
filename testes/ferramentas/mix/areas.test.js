import test from 'node:test';
import assert from 'node:assert/strict';
import { separarAreas } from '../../../ferramentas/mix/areas.mjs';

const [AZUL, BRANCO, PRETO] = [[20, 60, 160], [255, 255, 255], [15, 15, 15]];
/** Uma imagem quadrada: `cor(x, y)` devolve [r, g, b] ou null (vazio). */
function desenhar(lado, cor) {
  const dados = new Uint8ClampedArray(lado * lado * 4);
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const c = cor(x, y);
    if (c) dados.set([...c, 255], (y * lado + x) * 4);
  }
  return { l: lado, a: lado, dados };
}
const misturar = (a, b, parte) => a.map((v, i) => v * (1 - parte) + b[i] * parte);
const em = ({ l, valores }, x, y) => valores[y * l + x];
const quantas = ({ valores }) => new Set(valores).size - (valores.includes(0) ? 1 : 0);

test('duas cores lisas são duas áreas, com a cor de cada uma', () => {
  const r = separarAreas(desenhar(40, (x) => (x < 20 ? AZUL : BRANCO)));
  assert.equal(quantas(r), 2);
  assert.deepEqual(r.cores[em(r, 5, 5) - 1], AZUL);
  assert.deepEqual(r.cores[em(r, 35, 5) - 1], BRANCO);
});

test('a beira misturada de um círculo vai para um dos dois lados, sem virar área', () => {
  const r = separarAreas(desenhar(60, (x, y) => misturar(AZUL, BRANCO, Math.min(1, Math.max(0, 15.5 - Math.hypot(x - 30, y - 30))))));
  assert.equal(quantas(r), 2);
  const branca = r.valores.filter((v) => v === em(r, 30, 30)).length;
  assert.ok(Math.abs(branca - Math.PI * 15 * 15) < 60, `${branca} pontos`);
});

test('um traço fino é uma área própria', () => {
  const r = separarAreas(desenhar(40, (x) => (x === 20 || x === 21 ? PRETO : BRANCO)));
  assert.equal(quantas(r), 3);
  assert.equal(r.cores[em(r, 20, 10) - 1][0] < 60, true);
  assert.notEqual(em(r, 5, 5), em(r, 35, 5));
});

test('a beira reta e lisa entre duas cores também não vira área, mesmo longe das duas', () => {
  // Uma coluna só de meio-termo: igual de cima a baixo, parece um traço fino.
  const meio = desenhar(40, (x) => (x < 20 ? AZUL : x === 20 ? misturar(AZUL, BRANCO, 0.5) : BRANCO));
  assert.equal(quantas(separarAreas(meio)), 2);
  // Já o traço de outra cor entre as mesmas duas continua sendo uma área.
  const traco = desenhar(40, (x) => (x < 20 ? AZUL : x === 20 ? [220, 30, 30] : BRANCO));
  assert.equal(quantas(separarAreas(traco)), 3);
});

test('um degradê suave é uma área só', () => {
  assert.equal(quantas(separarAreas(desenhar(60, (x, y) => [180 + y, 40 + y / 2, 40]))), 1);
});

test('letras iguais e separadas são áreas diferentes', () => {
  const r = separarAreas(desenhar(60, (x, y) => (y > 20 && y < 40 && ((x > 8 && x < 20) || (x > 38 && x < 50)) ? BRANCO : AZUL)));
  assert.equal(quantas(r), 3);
  assert.notEqual(em(r, 14, 30), em(r, 44, 30));
});

test('o vazio fica com 0 e todo ponto visível tem área', () => {
  const imagem = desenhar(50, (x, y) => (Math.hypot(x - 25, y - 25) < 20 ? ((x + y) % 7 ? AZUL : PRETO) : null));
  const r = separarAreas(imagem);
  r.valores.forEach((v, p) => assert.equal(v > 0, imagem.dados[p * 4 + 3] >= 128));
});

test('nunca passa de 250 áreas, e os números não têm buracos', () => {
  const r = separarAreas(desenhar(200, (x, y) => (x % 10 < 6 && y % 10 < 6 ? [(x * 7) % 256, (y * 5) % 256, 200] : PRETO)));
  assert.ok(quantas(r) <= 250 && quantas(r) > 200, `${quantas(r)} áreas`);
  assert.equal(Math.max(...r.valores), quantas(r));
  assert.equal(r.cores.length, quantas(r));
});

test('pedacinhos soltos demais se juntam ao mais próximo', () => {
  const imagem = desenhar(200, (x, y) => (x % 10 < 6 && y % 10 < 6 ? AZUL : null)); // 400 ilhas
  const r = separarAreas(imagem);
  assert.ok(quantas(r) <= 250 && quantas(r) >= 200, `${quantas(r)} áreas`);
  r.valores.forEach((v, p) => assert.equal(v > 0, imagem.dados[p * 4 + 3] >= 128));
  const longe = new Map();
  r.valores.forEach((v, p) => { if (v) { const [x, y] = [p % 200, Math.floor(p / 200)]; const c = longe.get(v) ?? [x, x, y, y]; longe.set(v, [Math.min(c[0], x), Math.max(c[1], x), Math.min(c[2], y), Math.max(c[3], y)]); } });
  for (const [x0, x1, y0, y1] of longe.values()) assert.ok(Math.max(x1 - x0, y1 - y0) < 60, 'só com vizinhos de verdade');
});
