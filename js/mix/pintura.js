// Recorta e pinta escudos em canvas, a partir das áreas (areas.js). Só no navegador.
// Nunca lê pontos: as máscaras vêm das áreas, e as cores, de desenhar a própria imagem.
import { caixa, mascara, tapar } from './areas.js';

export const LADO_DO_MIX = 1000;
const BEIRA = 2; // pontos em volta de uma forma onde as cores se misturam
const [NA_BEIRA, NO_TRACO] = [140, 230]; // quanto da beira de uma peça aparece: a forma cheia perde a cor de fora; o traço fino fica
const OITO_VIZINHOS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

const novaTela = (l, a) => Object.assign(document.createElement('canvas'), { width: Math.max(1, l), height: Math.max(1, a) });
function pincelDe(tela) {
  const ctx = tela.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/** Uma tela l×a em que só a transparência varia: `alfa(x, y)`, de 0 a 255. */
function telaDeAlfa(l, a, alfa) {
  const tela = novaTela(l, a);
  const ctx = tela.getContext('2d');
  const pontos = ctx.createImageData(l, a);
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) pontos.data[(y * l + x) * 4 + 3] = alfa(x, y);
  ctx.putImageData(pontos, 0, 0);
  return tela;
}

const metades = new WeakMap();
/** A tela e as metades dela, até 1 ponto: reduzir de uma vez só serrilha em alguns navegadores. */
function niveisDe(tela) {
  if (metades.has(tela)) return metades.get(tela);
  const niveis = [tela];
  for (let t = tela; t.width > 1 || t.height > 1;) {
    const menor = novaTela(Math.ceil(t.width / 2), Math.ceil(t.height / 2));
    pincelDe(menor).drawImage(t, 0, 0, menor.width, menor.height);
    niveis.push(menor);
    t = menor;
  }
  metades.set(tela, niveis);
  return niveis;
}

/**
 * Só as áreas da lista, na caixa delas e com a beira macia.
 * @param {HTMLImageElement} imagem  @param {import('./areas.js').Areas} areas  do mesmo escudo  @param {number[]} lista
 */
export function cortar(imagem, areas, lista) {
  const { l, a, valores } = areas;
  const daPeca = mascara(areas, lista);
  const [x0, y0, x1, y1] = caixa(areas, lista);
  const dentro = (x, y) => x < 0 || y < 0 || x >= l || y >= a || daPeca[y * l + x] || !valores[y * l + x]; // o vazio não mistura cor nenhuma
  const cheio = (x, y) => dentro(x, y) && OITO_VIZINHOS.every(([dx, dy]) => dentro(x + dx, y + dy));
  const perto = (x, y, serve) => OITO_VIZINHOS.some(([dx, dy]) => serve(x + dx, y + dy));
  const ePeca = (x, y) => x >= 0 && y >= 0 && x < l && y < a && daPeca[y * l + x];
  const tela = telaDeAlfa(x1 - x0, y1 - y0, (px, py) => {
    const [x, y] = [px + x0, py + y0];
    if (!ePeca(x, y)) return !valores[y * l + x] && perto(x, y, ePeca) ? 255 : 0; // a beira do próprio escudo já vem macia
    return cheio(x, y) ? 255 : perto(x, y, (qx, qy) => ePeca(qx, qy) && cheio(qx, qy)) ? NA_BEIRA : NO_TRACO;
  });
  const ctx = pincelDe(tela);
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(imagem, -x0, -y0, l, a);
  return tela;
}

/** A cor da área k estendida para além dela, seguindo o degradê: cada ponto toma a média do que há de mais próximo. */
function estender(imagem, { l, a, valores, cores }, k, [x0, y0, x1, y1]) {
  const e = (x, y) => x >= 0 && y >= 0 && x < l && y < a && valores[y * l + x] === k;
  const fonte = telaDeAlfa(l, a, (x, y) => (e(x, y) && OITO_VIZINHOS.every(([dx, dy]) => e(x + dx * BEIRA, y + dy * BEIRA)) ? 255 : 0));
  const ctx = pincelDe(fonte);
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(imagem, 0, 0, l, a);
  const tela = novaTela(x1 - x0, y1 - y0);
  const pincel = pincelDe(tela);
  pincel.fillStyle = `rgb(${cores[k - 1]})`;
  pincel.fillRect(0, 0, tela.width, tela.height);
  // Do mais grosso ao mais fino. Três vezes cada: onde o nível tem pouca cor, ela ainda vence a média da área inteira.
  for (const nivel of [...niveisDe(fonte)].reverse()) for (let vez = 0; vez < 3; vez++) pincel.drawImage(nivel, -x0, -y0, l, a);
  return tela;
}

/** O escudo sem as áreas apagadas: no lugar delas fica a cor de quem está em volta. */
export function semAreas(imagem, areas, listas) {
  const { l, a } = areas;
  const tela = novaTela(l, a);
  const ctx = pincelDe(tela);
  ctx.drawImage(imagem, 0, 0, l, a);
  if (!listas.flat().length) return tela;

  // O remendo passa um pouco do buraco, por cima da beira misturada. Nele, cada ponto divide a cor entre os donos em volta.
  const buraco = mascara(areas, listas.flat());
  const donos = tapar(areas, listas);
  const zona = new Uint8Array(l * a);
  const limites = [l, a, 0, 0];
  for (let p = 0; p < buraco.length; p++) {
    if (!buraco[p]) continue;
    const [x, y] = [p % l, Math.floor(p / l)];
    for (let zy = Math.max(0, y - BEIRA); zy <= Math.min(a - 1, y + BEIRA); zy++) for (let zx = Math.max(0, x - BEIRA); zx <= Math.min(l - 1, x + BEIRA); zx++) zona[zy * l + zx] = 1;
    limites[0] = Math.min(limites[0], x); limites[1] = Math.min(limites[1], y); limites[2] = Math.max(limites[2], x + 1); limites[3] = Math.max(limites[3], y + 1);
  }
  const [x0, y0, x1, y1] = [Math.max(0, limites[0] - BEIRA), Math.max(0, limites[1] - BEIRA), Math.min(l, limites[2] + BEIRA), Math.min(a, limites[3] + BEIRA)];
  const partes = new Map(); // dono -> transparência em cada ponto da caixa
  const largura = x1 - x0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (!zona[y * l + x]) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const [qx, qy] = [Math.min(l - 1, Math.max(0, x + dx)), Math.min(a - 1, Math.max(0, y + dy))];
          const k = donos[qy * l + qx];
          if (!k) continue;
          if (!partes.has(k)) partes.set(k, new Float32Array(largura * (y1 - y0)));
          partes.get(k)[(y - y0) * largura + x - x0] += 255 / 9;
        }
      }
    }
  }
  const remendo = novaTela(largura, y1 - y0);
  const pincel = pincelDe(remendo);
  pincel.globalCompositeOperation = 'lighter';
  for (const [k, parte] of partes) {
    const cor = estender(imagem, areas, k, [x0, y0, x1, y1]);
    const recorte = pincelDe(cor);
    recorte.globalCompositeOperation = 'destination-in';
    recorte.drawImage(telaDeAlfa(largura, y1 - y0, (x, y) => Math.round(parte[y * largura + x])), 0, 0);
    pincel.drawImage(cor, 0, 0);
  }
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(telaDeAlfa(l, a, (x, y) => (zona[y * l + x] ? 255 : 0)), 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(remendo, x0, y0);
  return tela;
}

/**
 * Pinta a montagem inteira.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ base: HTMLCanvasElement, pecas: { corte: HTMLCanvasElement, peca: Object }[], escala: number, x0: number, y0: number }} o
 *   base: semAreas(); corte: cortar(); (x0, y0): o ponto da base que fica no canto da tela
 */
export function pintar(ctx, { base, pecas, escala, x0, y0 }) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.imageSmoothingQuality = 'high';
  const naBase = () => ctx.setTransform(escala, 0, 0, escala, -x0 * escala, -y0 * escala);
  naBase();
  ctx.drawImage(base, 0, 0);
  for (const { corte, peca } of pecas) {
    const maior = Math.max(corte.width, corte.height);
    const naTela = peca.tamanho * escala;
    const niveis = niveisDe(corte);
    const nivel = niveis[Math.min(niveis.length - 1, Math.max(0, Math.floor(Math.log2(maior / naTela))))];
    const [l, a] = [(corte.width / maior) * peca.tamanho, (corte.height / maior) * peca.tamanho];
    naBase();
    ctx.translate(peca.x, peca.y);
    ctx.rotate((peca.giro * Math.PI) / 180);
    if (peca.espelho) ctx.scale(-1, 1);
    ctx.drawImage(nivel, -l / 2, -a / 2, l, a);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/**
 * O mix pronto, no quadrado da grade dele.
 * @param {Object} receita  criacao.js
 * @param {Map<string, HTMLImageElement>} imagens  por escudo
 * @param {(escudo: string) => import('./areas.js').Areas} areasDe
 * @param {{ x0: number, y0: number, lado: number }} grade  comporGrade()
 */
export function pintarMix(receita, imagens, areasDe, { x0, y0, lado }) {
  const tela = novaTela(LADO_DO_MIX, LADO_DO_MIX);
  pintar(tela.getContext('2d'), {
    base: semAreas(imagens.get(receita.base), areasDe(receita.base), receita.apagadas),
    pecas: receita.pecas.map((peca) => ({ peca, corte: cortar(imagens.get(peca.escudo), areasDe(peca.escudo), peca.areas) })),
    escala: LADO_DO_MIX / lado, x0, y0,
  });
  return tela;
}
