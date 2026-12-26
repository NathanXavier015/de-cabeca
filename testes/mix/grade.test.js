import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codificar, decodificar, manchas, noPonto } from '../../js/mix/grade.js';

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
test('manchas: duas peças do mesmo time são duas paradas; sujeira não é', () => {
  const v = new Uint8Array(40 * 20);
  for (let y = 2; y < 12; y++) for (const x0 of [2, 28]) v.fill(2, y * 40 + x0, y * 40 + x0 + 10);
  v[19 * 40 + 20] = 5;
  const m = manchas(v, 40, 20);
  assert.deepEqual(m.map((p) => p.k), [2, 2]);
  assert.ok(m[0].x < m[1].x && m.every((p) => v[p.y * 40 + p.x] === 2));
});
