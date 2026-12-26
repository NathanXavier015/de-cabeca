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

/** A função que diz se um ponto está dentro do polígono. */
function noPoligono(pontos) {
  const [xs, ys] = [pontos.map(([x]) => x), pontos.map(([, y]) => y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    let dentro = false;
    for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
      if (ys[i] > y !== ys[j] > y && x < ((xs[j] - xs[i]) * (y - ys[i])) / (ys[j] - ys[i]) + xs[i]) dentro = !dentro;
    }
    return dentro;
  };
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
  if (forma.poligono) return pontosOnde(l, a, noPoligono(forma.poligono));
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
    const poligono = Array.isArray(em?.[0]) && noPoligono(em);
    const dentro = !em ? () => true : poligono
      ? (x, y) => poligono(x + 0.5, y + 0.5)
      : (x, y) => x >= em[0] && y >= em[1] && x <= em[2] && y <= em[3];
    for (let p = 0; p < m.length; p++) {
      if (m[p] && dados[p * 4 + 3] >= VISIVEL && dentro(p % l, Math.floor(p / l))) mascara[p] = forma.fora ? 0 : 1;
    }
  }
  return mascara;
}

const vizinhosDe = (p, l, a) => VIZINHOS.map(([dx, dy]) => [(p % l) + dx, Math.floor(p / l) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < l && y < a).map(([x, y]) => y * l + x);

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

/** A seleção mais os pontos quase transparentes ligados a ela que não encostam em nada que ficou: a beira do que vai ser apagado. */
export function comBeira({ l, a, dados }, mascara) {
  const nova = mascara.slice();
  const fila = [...mascara.keys()].filter((p) => mascara[p]);
  const ficou = (p) => dados[p * 4 + 3] >= VISIVEL && !mascara[p];
  for (const p of fila) {
    for (const q of vizinhosDe(p, l, a)) {
      if (nova[q] || !dados[q * 4 + 3] || dados[q * 4 + 3] >= VISIVEL || vizinhosDe(q, l, a).some(ficou)) continue;
      nova[q] = 1;
      fila.push(q);
    }
  }
  return nova;
}

/** Uma cópia da imagem com a seleção pintada de `cor` ([r, g, b]) ou, com null, apagada. Um valor entre 0 e 1 mistura; ponto vazio só é pintado com 1. */
export function pintar({ l, a, dados }, mascara, cor) {
  const novos = dados.slice();
  mascara.forEach((v, p) => {
    if (!v) return;
    const i = p * 4;
    if (!cor) novos.fill(0, i, i + 4);
    else if (v === 1) novos.set([...cor, 255], i);
    else if (dados[i + 3]) novos.set([...cor, 255].map((c, k) => dados[i + k] + (c - dados[i + k]) * v), i);
  });
  return { l, a, dados: novos };
}

const VOLTAS = 200; // vezes que cada ponto é puxado para a média dos vizinhos
const PUXAO = 1.9; // de 1 a 2: quanto passa da média a cada volta, para chegar logo

/** Deixa a seleção lisa: cada ponto acaba na média dos quatro vizinhos, e um degradê continua por ela sem degraus. */
function alisar(dados, mascara, l, a) {
  const pontos = [...mascara.keys()].filter((p) => mascara[p]);
  const vizinhos = pontos.map((p) => [p % l > 0 && p - 1, (p + 1) % l > 0 && p + 1, p >= l && p - l, p + l < l * a && p + l].filter((q) => q !== false));
  for (let i = 0; i < 4; i++) {
    const valores = Float32Array.from({ length: l * a }, (_, p) => dados[p * 4 + i]);
    for (let volta = 0; volta < VOLTAS; volta++) {
      pontos.forEach((p, n) => {
        const media = vizinhos[n].reduce((soma, q) => soma + valores[q], 0) / vizinhos[n].length;
        valores[p] += (media - valores[p]) * PUXAO;
      });
    }
    for (const p of pontos) dados[p * 4 + i] = valores[p];
  }
}

/** Uma cópia da imagem com a seleção tapada pelas cores de volta, lisa. O primeiro palpite vem de fora para dentro: cada ponto é a média dos vizinhos já prontos. */
export function completar({ l, a, dados }, mascara) {
  const novos = dados.slice();
  const falta = mascara.slice();
  let beira = [...mascara.keys()].filter((p) => mascara[p]);
  while (beira.length) {
    const prontos = [];
    for (const p of beira) {
      const x = p % l;
      const y = (p - x) / l;
      const soma = [0, 0, 0, 0];
      let n = 0;
      for (let vy = Math.max(0, y - 1); vy <= Math.min(a - 1, y + 1); vy++) {
        for (let vx = Math.max(0, x - 1); vx <= Math.min(l - 1, x + 1); vx++) {
          const q = vy * l + vx;
          if (falta[q]) continue;
          for (let i = 0; i < 4; i++) soma[i] += novos[q * 4 + i];
          n++;
        }
      }
      if (n) prontos.push([p, soma.map((v) => v / n)]);
    }
    if (!prontos.length) break; // a seleção é a imagem toda
    for (const [p, cor] of prontos) {
      novos.set(cor, p * 4);
      falta[p] = 0;
    }
    beira = beira.filter((p) => falta[p]);
  }
  alisar(novos, mascara, l, a);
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
 * Na beira de uma figura, a cor é uma mistura dela com o que está em volta. Desfaz a mistura: fica a cor da figura, meio transparente.
 * Vale para a última fileira da seleção e para as duas de fora. Só mexe no ponto que está mesmo entre uma cor de dentro e uma de fora;
 * um contorno de outra cor fica como é. Onde o corte passa no meio de uma cor só, a beira é a do corte, suave.
 */
const MESMA_COR = 12;

/** Quanto da volta de cada ponto está na seleção (0 a 1), só onde o corte passa no meio de uma cor só, igual dos dois lados. */
function corteNaMesmaCor(original, l, a, mascara, volta, miolo) {
  const cortes = new Map();
  const iguais = (i, j) => Math.hypot(original[i] - original[j], original[i + 1] - original[j + 1], original[i + 2] - original[j + 2]) < MESMA_COR;
  // A cor segue para dentro da peça: numa beira misturada, dois pontos vizinhos podem ser iguais sem que o corte passe por uma cor só.
  const segue = (q) => miolo[q] || vizinhosDe(q, l, a).some((v) => miolo[v] && iguais(q * 4, v * 4));
  for (let p = 0; p < mascara.length; p++) {
    if (!volta[p] || miolo[p]) continue;
    const [x, y] = [p % l, Math.floor(p / l)];
    const [dentro, fora] = [[], []];
    let parte = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (x + dx < 0 || y + dy < 0 || x + dx >= l || y + dy >= a) continue;
        const q = p + dy * l + dx;
        if (mascara[q]) parte += (2 - Math.abs(dx)) * (2 - Math.abs(dy)) / 16;
        if (original[q * 4 + 3] >= VISIVEL) (mascara[q] ? dentro : fora).push(q * 4);
      }
    }
    if (dentro.some((d) => fora.some((f) => iguais(d, f)) && segue(d / 4))) cortes.set(p, parte);
  }
  return cortes;
}

function suavizarBeira({ dados: original }, l, a, mascara) {
  const dados = original.slice();
  const miolo = alargar(mascara, l, a, -1);
  const volta = alargar(mascara, l, a, 2);
  const cortes = corteNaMesmaCor(original, l, a, mascara, volta, miolo);
  const corDe = (p) => (original[p * 4] << 16) | (original[p * 4 + 1] << 8) | original[p * 4 + 2];
  for (let p = 0; p < mascara.length; p++) {
    if (!mascara[p]) dados[p * 4 + 3] = 0;
    if (!volta[p] || miolo[p] || original[p * 4 + 3] < VISIVEL) continue;
    if (cortes.has(p)) {
      dados[p * 4 + 3] = Math.round(original[p * 4 + 3] * cortes.get(p));
      continue;
    }
    if (!mascara[p] && vizinhosDe(p, l, a).some((q) => cortes.has(q))) continue;
    const x = p % l;
    const y = (p - x) / l;
    const [dentro, fora] = [new Set(), new Set()]; // cada cor uma vez só: perto da beira quase todas se repetem
    for (let vy = Math.max(0, y - 3); vy <= Math.min(a - 1, y + 3); vy++) {
      for (let vx = Math.max(0, x - 3); vx <= Math.min(l - 1, x + 3); vx++) {
        const q = vy * l + vx;
        if (original[q * 4 + 3] >= VISIVEL) (mascara[q] ? dentro : fora).add(corDe(q));
      }
    }
    const [r, g, b] = [original[p * 4], original[p * 4 + 1], original[p * 4 + 2]];
    let melhor = null;
    for (const f of fora) {
      const [fr, fg, fb] = [f >> 16, (f >> 8) & 255, f & 255];
      const [vr, vg, vb] = [r - fr, g - fg, b - fb];
      for (const d of dentro) {
        const [wr, wg, wb] = [(d >> 16) - fr, ((d >> 8) & 255) - fg, (d & 255) - fb];
        const quadrado = wr * wr + wg * wg + wb * wb;
        if (quadrado < 3600) continue;
        const parte = Math.min(1, Math.max(0, (vr * wr + vg * wg + vb * wb) / quadrado));
        const sobra = Math.sqrt((vr - parte * wr) ** 2 + (vg - parte * wg) ** 2 + (vb - parte * wb) ** 2);
        const nota = sobra - Math.sqrt(quadrado) * 0.1; // entre duas explicações boas, a das cores mais puras
        if (sobra < 25 && (!melhor || nota < melhor.nota)) melhor = { nota, parte, d };
      }
    }
    if (!melhor) continue;
    const { d, parte } = melhor;
    dados.set([d >> 16, (d >> 8) & 255, d & 255, Math.round(original[p * 4 + 3] * parte)], p * 4);
  }
  return dados;
}

/**
 * Recorta a peça: só a caixa dela, com o resto transparente. `mascara` é a seleção no escudo inteiro.
 * @returns {{ x: number, y: number, l: number, a: number, dados: Uint8ClampedArray, mascara: Uint8Array }|null} x, y: o canto dela no escudo; null: não sobrou nada
 */
export function recortar(imagem, formas, { minimo = 20, folga = 0 } = {}) {
  const { l, a } = imagem;
  let mascara = semFarelos(selecionar(imagem, formas), l, a, minimo);
  if (folga) mascara = alargar(mascara, l, a, folga);
  const dados = suavizarBeira(imagem, l, a, mascara);

  const caixa = limites({ l, a, dados });
  if (!caixa) return null;
  const [x0, y0, x1, y1] = caixa;
  const peca = { x: x0, y: y0, l: x1 - x0, a: y1 - y0, dados: new Uint8ClampedArray((x1 - x0) * (y1 - y0) * 4), mascara };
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
