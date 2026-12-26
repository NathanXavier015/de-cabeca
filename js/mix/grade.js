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

/** O ponto não vazio mais próximo de (x, y), até `raio` pontos. @returns {{ k: number, x: number, y: number }|null} */
export function noPonto(valores, l, a, x, y, raio = 12) {
  let melhor = null;
  let menor = raio * raio;
  for (let py = Math.max(0, Math.ceil(y - raio)); py <= Math.min(a - 1, Math.floor(y + raio)); py++) {
    for (let px = Math.max(0, Math.ceil(x - raio)); px <= Math.min(l - 1, Math.floor(x + raio)); px++) {
      const k = valores[py * l + px];
      const distancia = (px - x) ** 2 + (py - y) ** 2;
      if (k && (distancia < menor || (!melhor && distancia === menor))) {
        melhor = { k, x: px, y: py };
        menor = distancia;
      }
    }
  }
  return melhor;
}

/**
 * As regiões ligadas do mesmo valor, de cima para baixo e da esquerda para a direita: as paradas de quem joga pelo teclado.
 * @returns {{ k: number, x: number, y: number }[]}  (x, y) pertence à região, o mais perto possível do meio dela
 */
export function manchas(valores, l, a, minimo = 40) {
  const visto = new Uint8Array(valores.length);
  const regioes = [];
  for (let inicio = 0; inicio < valores.length; inicio++) {
    const k = valores[inicio];
    if (!k || visto[inicio]) continue;
    const pontos = [inicio];
    visto[inicio] = 1;
    let [somaX, somaY] = [0, 0];
    for (let i = 0; i < pontos.length; i++) { // a lista cresce enquanto a mancha se espalha
      const p = pontos[i];
      const x = p % l;
      const y = (p - x) / l;
      somaX += x;
      somaY += y;
      for (const [vizinho, dentro] of [[p - 1, x > 0], [p + 1, x < l - 1], [p - l, y > 0], [p + l, y < a - 1]]) {
        if (dentro && !visto[vizinho] && valores[vizinho] === k) {
          visto[vizinho] = 1;
          pontos.push(vizinho);
        }
      }
    }
    if (pontos.length < minimo) continue;
    const [cx, cy] = [somaX / pontos.length, somaY / pontos.length];
    const longe = (p) => (p % l - cx) ** 2 + (Math.floor(p / l) - cy) ** 2;
    const meio = pontos.reduce((m, p) => (longe(p) < longe(m) ? p : m));
    regioes.push({ k, x: meio % l, y: Math.floor(meio / l) });
  }
  return regioes.sort((p, q) => p.y - q.y || p.x - q.x);
}
