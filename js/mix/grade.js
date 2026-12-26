// A grade diz de que time é cada ponto do mix. Com ela a página acende as peças e entende o toque, sem ler a imagem.
// Formato: { l, a, r }: l×a pontos, linha a linha; r = base64 de pares (valor: 1 byte, repetições: LEB128). 0 = vazio.
// Roda no navegador e no Node.

/** @typedef {{ l: number, a: number, r: string }} Grade */

const FATIA = 0x8000; // String.fromCharCode não aceita listas enormes

/** @returns {Grade} */
export function codificar(l, a, valores) {
  const bytes = [];
  for (let i = 0; i < valores.length;) {
    let fim = i + 1;
    while (fim < valores.length && valores[fim] === valores[i]) fim++;
    bytes.push(valores[i]);
    let n = fim - i;
    for (; n > 127; n = Math.floor(n / 128)) bytes.push((n % 128) + 128);
    bytes.push(n);
    i = fim;
  }
  let texto = '';
  for (let i = 0; i < bytes.length; i += FATIA) texto += String.fromCharCode(...bytes.slice(i, i + FATIA));
  return { l, a, r: btoa(texto) };
}

/** @param {Grade} grade @returns {Uint8Array} um valor por ponto */
export function decodificar({ l, a, r }) {
  const texto = atob(r);
  const valores = new Uint8Array(l * a);
  let ponto = 0;
  for (let i = 0; i < texto.length;) {
    const valor = texto.charCodeAt(i++);
    let n = 0;
    let peso = 1;
    let byte;
    do {
      byte = texto.charCodeAt(i++);
      n += (byte % 128) * peso;
      peso *= 128;
    } while (byte > 127);
    if (!(ponto + n <= valores.length)) throw new Error('grade estragada');
    valores.fill(valor, ponto, ponto + n);
    ponto += n;
  }
  if (ponto !== valores.length) throw new Error('grade estragada');
  return valores;
}

/**
 * O ponto não vazio mais próximo de (x, y), até `raio` pontos. Entre uma peça e o `fundo`, vale a peça:
 * o dedo cobre mais que um ponto, e no meio de uma peça vazada quem aparece é a base.
 * @param {number|null} [fundo]  o valor que só vale se não houver outro perto
 * @returns {{ k: number, x: number, y: number }|null}
 */
export function noPonto(valores, l, a, x, y, raio = 12, fundo = null) {
  let melhor = null;
  let menor = Infinity;
  for (let py = Math.max(0, Math.ceil(y - raio)); py <= Math.min(a - 1, Math.floor(y + raio)); py++) {
    for (let px = Math.max(0, Math.ceil(x - raio)); px <= Math.min(l - 1, Math.floor(x + raio)); px++) {
      const k = valores[py * l + px];
      const distancia = (px - x) ** 2 + (py - y) ** 2;
      if (!k || distancia > raio * raio) continue;
      const ganha = melhor && (k === fundo) !== (melhor.k === fundo) ? melhor.k === fundo : distancia < menor;
      if (ganha) {
        melhor = { k, x: px, y: py };
        menor = distancia;
      }
    }
  }
  return melhor;
}

/** As regiões ligadas do mesmo valor. @returns {{ k: number, pontos: number[], caixa: number[] }[]} */
export function regioes(valores, l, a) {
  const visto = new Uint8Array(valores.length);
  const todas = [];
  for (let inicio = 0; inicio < valores.length; inicio++) {
    const k = valores[inicio];
    if (!k || visto[inicio]) continue;
    const pontos = [inicio];
    const caixa = [l, a, 0, 0];
    visto[inicio] = 1;
    for (let i = 0; i < pontos.length; i++) { // a lista cresce enquanto a mancha se espalha
      const p = pontos[i];
      const x = p % l;
      const y = (p - x) / l;
      caixa[0] = Math.min(caixa[0], x); caixa[1] = Math.min(caixa[1], y); caixa[2] = Math.max(caixa[2], x); caixa[3] = Math.max(caixa[3], y);
      for (const [vizinho, dentro] of [[p - 1, x > 0], [p + 1, x < l - 1], [p - l, y > 0], [p + l, y < a - 1]]) {
        if (dentro && !visto[vizinho] && valores[vizinho] === k) {
          visto[vizinho] = 1;
          pontos.push(vizinho);
        }
      }
    }
    todas.push({ k, pontos, caixa });
  }
  return todas;
}

const SUJEIRA = 6; // pontos
/**
 * As paradas de quem escolhe a peça pelo teclado, de cima para baixo e da esquerda para a direita. Pedaços vizinhos do mesmo valor
 * são uma parada só, e todo valor tem pelo menos uma.
 * @returns {{ k: number, x: number, y: number }[]}  (x, y) pertence à peça, o mais perto possível do meio do maior pedaço
 */
export function paradas(valores, l, a) {
  const [minimo, perto] = [Math.max(40, (l * a) / 1500), Math.max(l, a) * 0.04];
  const maior = new Map();
  const todas = regioes(valores, l, a);
  for (const r of todas) if (!(maior.get(r.k)?.pontos.length >= r.pontos.length)) maior.set(r.k, r);
  const vizinhos = ({ k, caixa: [x0, y0, x1, y1] }, { k: outro, caixa: [u0, v0, u1, v1] }) => k === outro && u0 - x1 <= perto && x0 - u1 <= perto && v0 - y1 <= perto && y0 - v1 <= perto;
  let grupos = [];
  for (const r of todas.filter((x) => x.pontos.length >= SUJEIRA || maior.get(x.k) === x)) {
    const juntos = grupos.filter((g) => g.some((outra) => vizinhos(r, outra)));
    grupos = [...grupos.filter((g) => !juntos.includes(g)), [...juntos.flat(), r]];
  }
  return grupos.filter((g) => g.includes(maior.get(g[0].k)) || g.reduce((s, r) => s + r.pontos.length, 0) >= minimo).map((g) => {
    const { k, pontos } = g.reduce((m, r) => (r.pontos.length > m.pontos.length ? r : m));
    const [cx, cy] = [(p) => p % l, (p) => Math.floor(p / l)].map((eixo) => pontos.reduce((s, p) => s + eixo(p), 0) / pontos.length);
    const longe = (p) => (p % l - cx) ** 2 + (Math.floor(p / l) - cy) ** 2;
    const meio = pontos.reduce((m, p) => (longe(p) < longe(m) ? p : m));
    return { k, x: meio % l, y: Math.floor(meio / l) };
  }).sort((p, q) => p.y - q.y || p.x - q.x);
}

const RUMOS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
/** A parada mais próxima para onde a seta aponta; sem nenhuma daquele lado, fica onde está. `de` null: a primeira. */
export function noRumo(pontos, de, tecla) {
  if (!de) return pontos[0] ?? null;
  const [rx, ry] = RUMOS[tecla];
  const nota = (p) => {
    const [dx, dy] = [p.x - de.x, p.y - de.y];
    const frente = dx * rx + dy * ry;
    return frente > 0 ? frente + 2 * Math.abs(dx * ry + dy * rx) : Infinity;
  };
  return pontos.reduce((m, p) => (nota(p) < nota(m) ? p : m), de);
}
export const eSeta = (tecla) => tecla in RUMOS;
