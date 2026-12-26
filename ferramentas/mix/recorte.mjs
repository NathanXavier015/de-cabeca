// Oficina do Mix de escudos: escolher pontos de um escudo, pintar por cima deles e recortar uma peça.
// Imagem = { l, a, dados: Uint8ClampedArray RGBA }. Máscara = Uint8Array de 0 e 1, um valor por ponto.
//
// Uma seleção é uma lista de formas, somadas em ordem:
//   { toque: [x, y], tolerancia = 60, dentro = false }   a região ligada da mesma cor; dentro: e tudo o que ela cerca
//   { cor: [x, y], tolerancia = 60 }                     todos os pontos dessa cor (letras)
//   { menos: [x, y], tolerancia = 24 }                   todos os pontos que não são dessa cor (figura sobre fundo liso)
//   { poligono: [[x, y], …] } | { circulo: [x, y, raio] } | { tudo: true }
// Em qualquer uma: em (caixa [x0, y0, x1, y1], com as pontas, ou polígono) limita, fora: true tira em vez de somar. Só vale ponto visível.

const VISIVEL = 128;
const VIZINHOS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function lerCor({ l, a, dados }, [x, y]) {
  if (!(x >= 0 && y >= 0 && x < l && y < a)) throw new Error(`${x},${y} está fora da imagem (${l}×${a})`);
  const i = (Math.round(y) * l + Math.round(x)) * 4;
  return dados[i + 3] < VISIVEL ? null : [dados[i], dados[i + 1], dados[i + 2]];
}

/** Um valor por ponto: 1 onde a cor é parecida. Sem cor (ponto vazio), nada é parecido. */
function parecidos({ dados }, cor, tolerancia) {
  const mascara = new Uint8Array(dados.length / 4);
  if (!cor) return mascara;
  for (let p = 0, i = 0; p < mascara.length; p++, i += 4) {
    if (dados[i + 3] >= VISIVEL && Math.hypot(dados[i] - cor[0], dados[i + 1] - cor[1], dados[i + 2] - cor[2]) < tolerancia) mascara[p] = 1;
  }
  return mascara;
}

/** Os pontos com valor 1 ligados a `inicio`. */
function regiao(mascara, l, a, inicio) {
  const saida = new Uint8Array(mascara.length);
  if (!mascara[inicio]) return saida;
  const fila = [inicio];
  saida[inicio] = 1;
  while (fila.length) {
    const p = fila.pop();
    const x = p % l;
    const y = (p - x) / l;
    for (const [dx, dy] of VIZINHOS) {
      if (x + dx < 0 || x + dx >= l || y + dy < 0 || y + dy >= a) continue;
      const v = p + dy * l + dx;
      if (mascara[v] && !saida[v]) {
        saida[v] = 1;
        fila.push(v);
      }
    }
  }
  return saida;
}

/** A máscara e tudo o que ela cerca: o que não dá para alcançar a partir da beira da imagem. */
function cercado(mascara, l, a) {
  const [L, A] = [l + 2, a + 2]; // uma beira vazia em volta, para a busca dar a volta
  const livre = new Uint8Array(L * A).fill(1);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) livre[(y + 1) * L + x + 1] = 1 - mascara[y * l + x];
  const fora = regiao(livre, L, A, 0);
  return mascara.map((_, p) => 1 - fora[(Math.floor(p / l) + 1) * L + (p % l) + 1]);
}

function noPoligono(pontos, x, y) {
  let dentro = false;
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [pontos[i], pontos[j]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

const pontosOnde = (l, a, vale) => {
  const mascara = new Uint8Array(l * a);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) if (vale(x + 0.5, y + 0.5)) mascara[y * l + x] = 1;
  return mascara;
};

function escolher(imagem, forma) {
  const { l, a } = imagem;
  if (forma.toque) {
    const [x, y] = forma.toque.map(Math.round);
    const m = regiao(parecidos(imagem, lerCor(imagem, [x, y]), forma.tolerancia ?? 60), l, a, y * l + x);
    return forma.dentro ? cercado(m, l, a) : m;
  }
  if (forma.cor) return parecidos(imagem, lerCor(imagem, forma.cor), forma.tolerancia ?? 60);
  if (forma.menos) return parecidos(imagem, lerCor(imagem, forma.menos), forma.tolerancia ?? 24).map((v) => 1 - v);
  if (forma.poligono) return pontosOnde(l, a, (x, y) => noPoligono(forma.poligono, x, y));
  if (forma.circulo) return pontosOnde(l, a, (x, y) => Math.hypot(x - forma.circulo[0], y - forma.circulo[1]) <= forma.circulo[2]);
  if (forma.tudo) return new Uint8Array(l * a).fill(1);
  throw new Error(`forma desconhecida: ${JSON.stringify(forma)}`);
}

/** @returns {Uint8Array} */
export function selecionar(imagem, formas) {
  const { l, a, dados } = imagem;
  const mascara = new Uint8Array(l * a);
  for (const forma of formas) {
    const m = escolher(imagem, forma);
    const { em } = forma;
    const dentro = !em ? () => true : typeof em[0] === 'number'
      ? (x, y) => x >= em[0] && y >= em[1] && x <= em[2] && y <= em[3]
      : (x, y) => noPoligono(em, x + 0.5, y + 0.5);
    for (let p = 0; p < m.length; p++) {
      if (m[p] && dados[p * 4 + 3] >= VISIVEL && dentro(p % l, Math.floor(p / l))) mascara[p] = forma.fora ? 0 : 1;
    }
  }
  return mascara;
}

/** Cresce a seleção em `n` pontos para cada lado; com n negativo, encolhe. */
export function alargar(mascara, l, a, n) {
  const alvo = n > 0 ? 1 : 0;
  let atual = mascara;
  for (let vez = 0; vez < Math.abs(n); vez++) {
    const antes = atual;
    atual = antes.map((v, p) => {
      if (v === alvo) return v;
      const x = p % l;
      const y = (p - x) / l;
      return VIZINHOS.some(([dx, dy]) => (antes[p + dy * l + dx] ?? 0) === alvo && x + dx >= 0 && x + dx < l && y + dy >= 0 && y + dy < a) ? alvo : v;
    });
  }
  return atual;
}

/** Uma cópia da imagem com a seleção pintada de `cor` ([r, g, b]) ou, com null, apagada. */
export function pintar({ l, a, dados }, mascara, cor) {
  const novos = dados.slice();
  mascara.forEach((v, p) => { if (v) novos.set(cor ? [...cor, 255] : [0, 0, 0, 0], p * 4); });
  return { l, a, dados: novos };
}

/** Sem os pedaços ligados que têm menos de `minimo` pontos. */
function semFarelos(mascara, l, a, minimo) {
  const saida = new Uint8Array(mascara.length);
  const visto = new Uint8Array(mascara.length);
  mascara.forEach((v, p) => {
    if (!v || visto[p]) return;
    const pedaco = regiao(mascara, l, a, p);
    let n = 0;
    pedaco.forEach((w, q) => { if (w) { visto[q] = 1; n++; } });
    if (n >= minimo) pedaco.forEach((w, q) => { if (w) saida[q] = 1; });
  });
  return saida;
}

/**
 * Na beira de uma figura, a cor é uma mistura dela com o fundo de onde ela saiu. Desfaz a mistura: fica a cor da figura, meio transparente.
 * Só mexe no ponto que está mesmo entre o fundo e a cor de um vizinho; um contorno de outra cor fica como é.
 */
function limparBeira(dados, l, a, mascara, fundo) {
  const dentro = alargar(mascara, l, a, -2);
  const original = dados.slice();
  for (let p = 0; p < mascara.length; p++) {
    if (!mascara[p] || dentro[p]) continue;
    const c = [0, 1, 2].map((i) => original[p * 4 + i] - fundo[i]);
    const x = p % l;
    const y = (p - x) / l;
    let melhor = null;
    for (let vy = Math.max(0, y - 2); vy <= Math.min(a - 1, y + 2); vy++) {
      for (let vx = Math.max(0, x - 2); vx <= Math.min(l - 1, x + 2); vx++) {
        const q = vy * l + vx;
        if (!mascara[q]) continue;
        const n = [0, 1, 2].map((i) => original[q * 4 + i] - fundo[i]);
        const tamanho = Math.hypot(...n);
        const parte = (c[0] * n[0] + c[1] * n[1] + c[2] * n[2]) / (tamanho * tamanho || 1);
        const sobra = Math.hypot(...c.map((v, i) => v - parte * n[i]));
        if (parte > 0 && parte < 0.95 && sobra < 30 && (!melhor || tamanho > melhor.tamanho)) melhor = { tamanho, parte, q };
      }
    }
    if (!melhor) continue;
    for (let i = 0; i < 3; i++) dados[p * 4 + i] = original[melhor.q * 4 + i];
    dados[p * 4 + 3] = Math.round(original[p * 4 + 3] * melhor.parte);
  }
}

/**
 * Recorta a peça: só a caixa dela, com o resto transparente. `mascara` é a seleção no escudo inteiro.
 * @returns {{ l: number, a: number, dados: Uint8ClampedArray, mascara: Uint8Array }|null} null: não sobrou nada
 */
export function recortar(imagem, formas, { minimo = 20, folga = 0 } = {}) {
  const { l, a } = imagem;
  let mascara = semFarelos(selecionar(imagem, formas), l, a, minimo);
  if (folga) mascara = alargar(mascara, l, a, folga);
  const dados = imagem.dados.slice();
  mascara.forEach((v, p) => { if (!v) dados[p * 4 + 3] = 0; });
  const fundo = formas.findLast((f) => f.menos && !f.fora);
  const corDoFundo = fundo && lerCor(imagem, fundo.menos);
  if (corDoFundo) limparBeira(dados, l, a, mascara, corDoFundo);

  const caixa = limites({ l, a, dados });
  if (!caixa) return null;
  const [x0, y0, x1, y1] = caixa;
  const peca = { l: x1 - x0, a: y1 - y0, dados: new Uint8ClampedArray((x1 - x0) * (y1 - y0) * 4), mascara };
  for (let y = y0; y < y1; y++) peca.dados.set(dados.subarray((y * l + x0) * 4, (y * l + x1) * 4), (y - y0) * peca.l * 4);
  return peca;
}

/** A caixa do que é visível: [x0, y0, x1, y1), ou null. */
export function limites({ l, a, dados }) {
  let caixa = null;
  for (let p = 0; p < l * a; p++) {
    if (dados[p * 4 + 3] < 8) continue;
    const x = p % l;
    const y = (p - x) / l;
    caixa = caixa ? [Math.min(caixa[0], x), Math.min(caixa[1], y), Math.max(caixa[2], x + 1), Math.max(caixa[3], y + 1)] : [x, y, x + 1, y + 1];
  }
  return caixa;
}

/** A cor de um ponto visível. */
export function corEm(imagem, ponto) {
  const cor = lerCor(imagem, ponto);
  if (!cor) throw new Error(`${ponto} é um ponto vazio`);
  return cor;
}
