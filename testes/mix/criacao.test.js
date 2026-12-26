import test from 'node:test';
import assert from 'node:assert/strict';
import { codificar } from '../../js/mix/grade.js';
import { lerAreas } from '../../js/mix/areas.js';
import { abreParaJogar, ajustar, comporGrade, eixoDe, idDe, noLugar, pecaNoPonto, problemas, receitaValida, repetirDoOutroLado, timesDa, transformar } from '../../js/mix/criacao.js';

/** Um escudo de teste de 100×100: a área 1 é o fundo e a 2, um retângulo de 20×40 em (30, 10), com um pé para a direita. */
const quadro = lerAreas({ ...codificar(100, 100, Uint8Array.from({ length: 1e4 }, (_, p) => {
  const [x, y] = [p % 100, Math.floor(p / 100)];
  return (x >= 30 && x < 50 && y >= 10 && y < 50) || (x >= 30 && x < 70 && y >= 40 && y < 50) ? 2 : 1;
})), cores: [[0, 0, 0], [255, 255, 255]] });
const areasDe = () => quadro;
const L = { escudo: 'Q2', areas: [2], x: 50, y: 50, tamanho: 40, giro: 0, espelho: false }; // a caixa do L é 40×40
const receita = (pecas, apagadas = []) => ({ base: 'Q1', apagadas, pecas });
const dono = ({ x0, y0, lado, valores }, x, y) => valores[(y - y0) * lado + x - x0];

test('times: a base primeiro, sem repetir, e escudo novo do mesmo time é o mesmo time', () => {
  assert.equal(idDe('Q50602-2'), 'Q50602');
  assert.deepEqual(timesDa(receita([L, { ...L, escudo: 'Q3' }, L, { ...L, escudo: 'Q1-2' }])), ['Q1', 'Q2', 'Q3']);
});

test('transformar: ida e volta, com giro, espelho e tamanho', () => {
  const { ida, volta } = transformar({ ...L, giro: 90, espelho: true, tamanho: 80 }, [30, 10, 70, 50]);
  const [x, y] = ida(30, 10); // canto de cima à esquerda: espelha para a direita e gira para baixo
  assert.deepEqual([x, y].map(Math.round), [90, 90]);
  assert.deepEqual(volta(x, y).map((v) => Math.round(v * 1000) / 1000), [30, 10]);
});

test('a grade: a peça no lugar, por cima da base, e o quadrado com margem', () => {
  const g = comporGrade(receita([L]), areasDe);
  assert.deepEqual([g.x0, g.y0, g.lado], [-12, -12, 124]);
  assert.equal(dono(g, 40, 40), 2); // a perna do L
  assert.equal(dono(g, 60, 40), 1); // fora dela
  assert.equal(dono(g, 60, 65), 2); // o pé
  assert.equal(dono(g, -5, 50), 0);
  assert.deepEqual(g.visiveis, [1000]);
});

test('a grade: giro e espelho', () => {
  const virado = comporGrade(receita([{ ...L, espelho: true }]), areasDe);
  assert.deepEqual([dono(virado, 60, 40), dono(virado, 40, 40), dono(virado, 40, 65)], [2, 1, 2]);
  const deitado = comporGrade(receita([{ ...L, giro: 90 }]), areasDe); // a perna fica em cima e o pé desce pela esquerda
  assert.deepEqual([dono(deitado, 65, 35), dono(deitado, 65, 60), dono(deitado, 35, 60)], [2, 1, 2]);
});

test('a grade: quem vem depois cobre, e quem some fica com 0 pontos à vista', () => {
  const g = comporGrade(receita([L, { ...L, escudo: 'Q3', areas: [1, 2], tamanho: 90 }]), areasDe);
  assert.equal(g.visiveis[0], 0);
  assert.deepEqual(g.inteiras, [1000, 8100], 'quantos pontos cada uma teria sem ninguém por cima');
  assert.equal(dono(g, 40, 40), 3);
});

test('a grade: peça para fora da base aumenta o quadrado; parte apagada da base não é de ninguém', () => {
  const g = comporGrade(receita([{ ...L, x: 120 }]), areasDe);
  assert.deepEqual([g.x0, g.lado], [-12, 164]);
  const vazada = comporGrade(receita([L], [[1, 2]]), areasDe);
  assert.equal(dono(vazada, 60, 40), 0);
  assert.equal(vazada.daBase, 0);
});

test('o que impede de mandar', () => {
  const varios = (n) => Array.from({ length: n }, (_, k) => ({ ...L, escudo: `Q${k + 2}` }));
  const tipos = (pecas, visiveis = pecas.map(() => 999), daBase = 999) => problemas(receita(pecas), { visiveis, inteiras: pecas.map(() => 999), daBase }).map((p) => p.tipo);
  assert.deepEqual(tipos(varios(2)), []);
  assert.deepEqual(tipos(varios(1)), ['poucos']);
  assert.deepEqual(tipos(varios(16)), ['muitos']);
  assert.deepEqual(tipos([...varios(5), ...varios(5), ...varios(5), ...varios(5), ...varios(5)]), ['pecas']);
  assert.deepEqual(problemas(receita(varios(3)), { visiveis: [500, 3, 500], inteiras: [500, 500, 500], daBase: 999 }), [{ tipo: 'escondida', peca: 1 }]);
  assert.deepEqual(tipos(varios(2), undefined, 0), ['base']);
});

test('para mandar, não basta uma beirada da peça à vista', () => {
  const daSegunda = (visivel, inteira) => problemas(receita([L, { ...L, escudo: 'Q3' }]), { visiveis: [500, visivel], inteiras: [500, inteira], daBase: 999 });
  assert.deepEqual(daSegunda(700, 7866), [{ tipo: 'escondida', peca: 1 }], '9% de uma peça grande são uma linha em volta de outra');
  assert.deepEqual(daSegunda(1600, 7866), []);
  assert.deepEqual(daSegunda(60, 60), [{ tipo: 'escondida', peca: 1 }], 'inteira, mas pequena demais para ver');
  assert.deepEqual(daSegunda(120, 130), []);
});

test('o link já mandado abre mesmo que as regras de criar mudem', () => {
  const r = receita([L, { ...L, escudo: 'Q3' }]);
  assert.equal(abreParaJogar(r, { valores: Uint8Array.of(0, 1, 2, 3) }), true, 'um ponto de cada time basta');
  assert.equal(abreParaJogar(r, { valores: Uint8Array.of(0, 1, 3, 3) }), false, 'um time que não aparece não tem como ser achado');
});

test('do outro lado: simétrica em volta do eixo', () => {
  assert.deepEqual(repetirDoOutroLado({ ...L, x: 100, giro: 30 }, 250), { ...L, x: 400, giro: 330, espelho: true });
  assert.deepEqual(repetirDoOutroLado(repetirDoOutroLado(L, 250.5), 250.5), L);
});

test('no lugar do que saiu: cabe na caixa e fica no centro dela', () => {
  assert.deepEqual(noLugar([0, 0, 200, 100], [40, 40, 80, 80]), { x: 60, y: 60, tamanho: 40 });
  assert.deepEqual(noLugar([0, 0, 100, 200], [40, 40, 120, 80]), { x: 80, y: 60, tamanho: 40 });
});

test('ajustar: inteiros, dentro dos limites', () => {
  assert.deepEqual(ajustar(L, { x: 9000, y: -9000.4, tamanho: 3, giro: -31 }), { ...L, x: 650, y: -150, tamanho: 16, giro: 330 });
  assert.equal(ajustar(L, { giro: 359.6 }).giro, 0);
});

test('a peça debaixo do dedo: a da frente, com folga em volta', () => {
  const r = receita([L, { ...L, escudo: 'Q3', x: 40, y: 40, tamanho: 20 }]);
  assert.equal(pecaNoPonto(r, areasDe, 33, 40, 0), 1);
  assert.equal(pecaNoPonto(r, areasDe, 40, 60, 0), 0);
  assert.equal(pecaNoPonto(r, areasDe, 60, 36, 0), null, 'dentro da caixa do L, mas fora do desenho dele');
  assert.equal(pecaNoPonto(r, areasDe, 53, 36, 4), 0, 'perto da perna');
});

test('o eixo da base é o meio do escudo, e não o da imagem', () => {
  assert.equal(eixoDe(quadro), 50);
  const torto = lerAreas({ ...codificar(4, 1, Uint8Array.of(0, 1, 1, 1)), cores: [[0, 0, 0]] });
  assert.equal(eixoDe(torto), 2.5);
});

test('rascunho estragado não abre', () => {
  const boa = receita([L]);
  assert.equal(receitaValida(boa), true);
  for (const ruim of [null, [], {}, { ...boa, base: 3 }, { ...boa, base: '../x' }, { ...boa, apagadas: [['a']] }, receita([{ ...L, x: null }]), receita([{ ...L, areas: [] }]), receita([{ ...L, escudo: 'x' }])]) assert.equal(receitaValida(ruim), false, JSON.stringify(ruim));
});
