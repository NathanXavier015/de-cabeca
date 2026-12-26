import test from 'node:test';
import assert from 'node:assert/strict';
import { codificar } from '../../js/mix/grade.js';
import { abrirAreas, caixa, comDentro, emVolta, ePequena, lerAreas, mascara, resumirAreas, tapar, tocada } from '../../js/mix/areas.js';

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

test('em volta: a listra ao lado da bola não vem junto', () => {
  // 40×40: fundo 1; uma listra em pé, 4 (4% do escudo); encostada nela, uma bola de dois gomos, 2 e 3 (2% cada).
  const valores = Uint8Array.from({ length: 1600 }, (_, p) => { const [x, y] = [p % 40, Math.floor(p / 40)]; if (x >= 20 && x < 22 && y >= 4 && y < 36) return 4; if (y < 16 || y >= 24) return 1; return x >= 12 && x < 16 ? 2 : x >= 16 && x < 20 ? 3 : 1; });
  const listrado = lerAreas({ ...codificar(40, 40, valores), cores: [[0, 0, 0], [1, 1, 1], [2, 2, 2], [3, 3, 3]] });
  assert.deepEqual([ePequena(listrado, 3), ePequena(listrado, 4)], [true, false]);
  assert.deepEqual(emVolta(listrado, [2]), [2, 3]);
  assert.deepEqual(emVolta(listrado, [2, 3]), [2, 3]);
});

test('o buraco toma a cor do fundo, e não a do contorno fino que também encosta nele', () => {
  // 100×100: contorno preto (1) de 2 pontos, uma cruz (2) de ponta a ponta e quatro cantos brancos (3 a 6).
  const valores = Uint8Array.from({ length: 10000 }, (_, p) => {
    const [x, y] = [p % 100, Math.floor(p / 100)];
    if (Math.min(x, y) < 2 || Math.max(x, y) >= 98) return 1;
    if ((x >= 35 && x < 65) || (y >= 35 && y < 65)) return 2;
    return 3 + (x >= 65) + 2 * (y >= 65);
  });
  const branco = [255, 255, 255];
  const cruz = lerAreas({ ...codificar(100, 100, valores), cores: [[0, 0, 0], [220, 0, 0], branco, branco, branco, branco] });
  const novos = tapar(cruz, [[2]]);
  assert.ok(valores.every((v, p) => (v === 2 ? novos[p] >= 3 : novos[p] === v)));
  // Só o contorno em volta: vale o contorno.
  const cheio = lerAreas({ ...codificar(100, 100, valores.map((v) => Math.min(v, 2))), cores: [[0, 0, 0], [220, 0, 0]] });
  assert.ok(tapar(cheio, [[2]]).every((v) => v === 1));
});

// 40×40: fundo 1; um leão, 2 (12,5% do escudo), com uma sombra fina, 3, do lado; e uma coroa amarela, 4 (4%), com uma pedra, 5, que também encosta no fundo.
const comLeao = (() => {
  const valores = Uint8Array.from({ length: 1600 }, (_, p) => {
    const [x, y] = [p % 40, Math.floor(p / 40)];
    if (y >= 14 && y < 34) return x >= 10 && x < 20 ? 2 : x === 20 ? 3 : 1;
    if (y >= 2 && y < 6 && x >= 10 && x < 26) return y < 4 && x >= 17 && x < 19 ? 5 : 4;
    return 1;
  });
  return lerAreas({ ...codificar(40, 40, valores), cores: [1, 2, 3, 4, 5].map((v) => [v, v, v]) });
})();

test('tocada: em cima de um símbolo grande, vale o símbolo, e não a sombra dele', () => {
  assert.equal(tocada(comLeao, 18.5, 20.5, 4), 2);
  assert.equal(tocada(comLeao, 22.5, 20.5, 4), 3, 'no fundo, o dedo ainda procura a pequena');
});

test('em volta: vem quem encosta na maior parte da seleção, mesmo sem cercar', () => {
  assert.deepEqual(emVolta(comLeao, [5]), [4, 5]);
  assert.deepEqual(emVolta(comLeao, [3]), [3], 'metade leão, metade fundo: nenhum dos dois');
});

const deQuadros = (lado, quadros) => { // cada quadro: [valor, x0, y0, x1, y1), o de depois por cima
  const valores = new Uint8Array(lado * lado);
  for (const [v, x0, y0, x1, y1] of quadros) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) valores[y * lado + x] = v;
  return lerAreas({ ...codificar(lado, lado, valores), cores: quadros.map(([v]) => [v, v, v]) });
};

test('em volta: primeiro os pedaços; o campo que cerca tudo só no toque seguinte', () => {
  const campo = deQuadros(40, [[1, 0, 0, 40, 40], [2, 10, 10, 26, 26], [3, 12, 12, 20, 20], [4, 20, 12, 21, 20]]);
  assert.deepEqual(emVolta(campo, [3]), [3, 4]);
  assert.deepEqual(emVolta(campo, [3, 4]), [2, 3, 4]);
});

test('em volta: a moldura fina do escudo não traz o escudo inteiro', () => {
  const comMoldura = deQuadros(200, [[1, 0, 0, 200, 200], [2, 1, 1, 100, 100], [3, 100, 1, 199, 199], [4, 1, 100, 100, 199], [5, 100, 98, 104, 100]]);
  assert.ok(ePequena(comMoldura, 1));
  assert.deepEqual(emVolta(comMoldura, [2]), [2, 5]);
});
