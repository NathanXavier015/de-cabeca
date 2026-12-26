import test from 'node:test';
import assert from 'node:assert/strict';
import { codificar } from '../../js/mix/grade.js';
import { abrirAreas, caixa, comDentro, emVolta, lerAreas, mascara, resumirAreas, tapar, tocada } from '../../js/mix/areas.js';

// 1 = o fundo; 2 = um anel; 3 e 4 = o miolo dele, em duas cores; 5 = uma letra solta; 0 = fora do escudo.
const DESENHO = `
000000000000
011111111110
011111111110
012222221110
012334421110
012334421150
012334421150
012222221110
011111111110
011111111110
011111111110
000000000000`.trim().split('\n');
const [L, A] = [12, 12];
const valores = Uint8Array.from(DESENHO.join(''), Number);
const cores = [[200, 0, 0], [0, 0, 0], [255, 255, 255], [250, 200, 0], [0, 0, 200]];
const areas = lerAreas({ ...codificar(L, A, valores), cores });
const linhas = (grade) => Array.from({ length: A }, (_, y) => [...grade.slice(y * L, (y + 1) * L)].join(''));

test('lerAreas abre a grade e conta as áreas', () => {
  assert.deepEqual([areas.l, areas.a, areas.n], [L, A, 5]);
  assert.deepEqual(areas.valores, valores);
});

test('a máscara tem 1 só nas áreas da lista', () => {
  assert.deepEqual(linhas(mascara(areas, [3, 5]))[5], '000110000010');
});

test('com o que está dentro: o anel leva o miolo; a letra solta, só ela', () => {
  assert.deepEqual(comDentro(areas, [2]), [2, 3, 4]);
  assert.deepEqual(comDentro(areas, [5]), [5]);
  assert.deepEqual(comDentro(areas, [3]), [3]);
  assert.deepEqual(comDentro(areas, [1]), [1, 2, 3, 4]); // a letra encosta no lado de fora
});

test('em volta: soma as vizinhas pequenas e o que elas cercam; o fundo, não', () => {
  assert.deepEqual(emVolta(areas, [4]), [2, 3, 4]);
  assert.deepEqual(emVolta(areas, [2, 3, 4]), [2, 3, 4]);
  assert.deepEqual(emVolta(areas, [5]), [5]);
});

test('o que o dedo quis: a área do ponto, a pequena que está perto ou, no vazio, a mais próxima', () => {
  const fundo = 0.2; // neste desenho, só a área 1 é fundo
  assert.equal(tocada(areas, 4.5, 5.5, 2, fundo), 3);
  assert.equal(tocada(areas, 9.4, 5.5, 2, fundo), 5, 'errou a letra por pouco');
  assert.equal(tocada(areas, 5.5, 1.5, 1, fundo), 1, 'longe de tudo, é o fundo');
  assert.equal(tocada(areas, 11.6, 5.5, 2, fundo), 5);
  assert.equal(tocada(areas, -9, -9, 3, fundo), null);
});

test('a caixa das áreas', () => {
  assert.deepEqual(caixa(areas, [2]), [2, 3, 8, 8]);
  assert.deepEqual(caixa(areas, [5]), [10, 5, 11, 7]);
  assert.equal(caixa(areas, []), null);
});

test('tapar: o buraco fica com a cor de quem está em volta', () => {
  assert.deepEqual(linhas(tapar(areas, [[2, 3, 4]]))[5], '011111111150');
  assert.deepEqual(linhas(tapar(areas, [[3]]))[5], '012244421150'); // metade para o anel, metade para a outra cor
  assert.deepEqual(linhas(tapar(areas, [[5], [2, 3, 4]]))[5], '011111111110');
});

test('tapar: o que faz limite com o vazio some', () => {
  assert.deepEqual([...tapar(areas, [[1, 2, 3, 4, 5]])], new Array(L * A).fill(0));
});

test('tapar: entre duas cores grandes, cada ponto fica com a mais próxima', () => {
  const metades = lerAreas({ ...codificar(8, 4, Uint8Array.from('11112222113333221133332211112222', Number)), cores: [[0, 0, 0], [9, 9, 9], [5, 5, 5]] });
  assert.equal([...tapar(metades, [[3]])].join(''), '11112222'.repeat(4));
});

test('o resumo de uma seleção é curto e volta igual', () => {
  assert.deepEqual(resumirAreas(areas, [4, 2, 3]), [[2, true]]);
  assert.deepEqual(resumirAreas(areas, [5, 2]), [[2, false], [5, false]]); // o miolo foi tirado
  for (const lista of [[1], [2, 3], [2, 3, 4, 5], [1, 2, 3, 4, 5], [3, 5]]) assert.deepEqual(abrirAreas(areas, resumirAreas(areas, lista)), lista);
});

test('em volta: a parte que cerca a escolha entra mesmo grande, menos se é o fundo do escudo', () => {
  // 20×20: fundo 1, disco 2 (8×8, 16% do escudo) e, dentro dele, a letra 3.
  const valores = Uint8Array.from({ length: 400 }, (_, p) => { const [x, y] = [p % 20, Math.floor(p / 20)]; const no = (a, b) => x >= a && x < b && y >= a && y < b; return no(9, 11) ? 3 : no(6, 14) ? 2 : 1; });
  const disco = lerAreas({ ...codificar(20, 20, valores), cores: [[0, 0, 0], [1, 1, 1], [2, 2, 2]] });
  assert.deepEqual(emVolta(disco, [3]), [2, 3]);
  assert.deepEqual(emVolta(disco, [2, 3]), [2, 3], 'dali em diante é o fundo');
});
