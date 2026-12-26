import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codificar, decodificar, noPonto, noRumo, paradas } from '../../js/mix/grade.js';

test('ida e volta, com o formato fixado', () => {
  assert.deepEqual(codificar(3, 2, Uint8Array.of(0, 0, 1, 1, 1, 2)), { l: 3, a: 2, r: 'AAIBAwIB' });
  const grande = new Uint8Array(500 * 300).fill(1, 200, 90000); // repetições acima de 127
  assert.deepEqual(decodificar(codificar(500, 300, grande)), grande);
  assert.throws(() => decodificar({ l: 3, a: 3, r: 'AAIBAwIB' }), /grade estragada/);
  assert.throws(() => decodificar({ l: 2, a: 2, r: 'AAIBAwIB' }), /grade estragada/);
});
test('toque: vale o ponto mais próximo, até o raio', () => {
  const v = new Uint8Array(100 * 100);
  v[50 * 100 + 50] = 3;
  assert.deepEqual(noPonto(v, 100, 100, 50, 50), { k: 3, x: 50, y: 50 });
  assert.equal(noPonto(v, 100, 100, 58, 50).k, 3);
  assert.equal(noPonto(v, 100, 100, 70, 50), null);
  assert.equal(noPonto(v, 100, 100, -5, 200), null);
  v[50 * 100 + 60] = 4;
  assert.equal(noPonto(v, 100, 100, 57, 50).k, 4, 'o mais perto ganha');
});
test('toque: dentro do raio, a peça ganha do fundo', () => {
  const v = new Uint8Array(100 * 100).fill(1);
  v[50 * 100 + 60] = 4;
  assert.equal(noPonto(v, 100, 100, 52, 50, 10).k, 1, 'sem dizer qual é o fundo, vale o ponto exato');
  assert.deepEqual(noPonto(v, 100, 100, 52, 50, 10, 1), { k: 4, x: 60, y: 50 });
  assert.deepEqual(noPonto(v, 100, 100, 40, 50, 10, 1), { k: 1, x: 40, y: 50 }, 'longe da peça, é o fundo');
});

/** Um quadro 100×100 com retângulos [valor, x0, x1, y0, y1]. */
function quadro(...retangulos) {
  const v = new Uint8Array(100 * 100);
  for (const [k, x0, x1, y0, y1] of retangulos) for (let y = y0; y < y1; y++) v.fill(k, y * 100 + x0, y * 100 + x1);
  return v;
}
test('paradas: duas peças do mesmo time são duas; sujeira não é', () => {
  const v = quadro([2, 2, 22, 2, 22], [2, 70, 90, 2, 22], [2, 50, 51, 90, 91]);
  const m = paradas(v, 100, 100);
  assert.deepEqual(m.map((p) => p.k), [2, 2]);
  assert.ok(m[0].x < m[1].x && m.every((p) => v[p.y * 100 + p.x] === 2));
});
test('paradas: todo time tem a sua, por menor que seja', () => {
  assert.deepEqual(paradas(quadro([1, 0, 100, 0, 50], [3, 60, 62, 80, 82]), 100, 100).map((p) => p.k), [1, 3]);
});
test('paradas: pedaços vizinhos do mesmo time são uma só', () => {
  const folhas = Array.from({ length: 8 }, (_, i) => [5, 10 + i * 9, 17 + i * 9, 40, 50]);
  assert.equal(paradas(quadro(...folhas), 100, 100).length, 1);
});
test('no rumo da seta: a mais próxima daquele lado, sem dar a volta', () => {
  const pontos = [[10, 10], [50, 12], [90, 10], [12, 60], [50, 60]].map(([x, y], i) => ({ k: i + 1, x, y }));
  const ir = (de, tecla) => noRumo(pontos, pontos[de - 1], tecla).k;
  assert.deepEqual([ir(1, 'ArrowRight'), ir(2, 'ArrowRight'), ir(3, 'ArrowRight'), ir(1, 'ArrowDown'), ir(5, 'ArrowUp'), ir(5, 'ArrowLeft')], [2, 3, 3, 4, 2, 4]);
  assert.equal(noRumo(pontos, null, 'ArrowRight').k, 1, 'a primeira seta entra na primeira');
});
