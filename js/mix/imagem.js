// Imagem do resultado (Canvas 2D), nos formatos story e post: o próprio mix, como a pessoa foi e a barra de 10 casas.
// Sem os times nem o total: quem recebe ainda vai jogar.
import { canhoto, carregarFontes, COR, escrever, FORMATOS, fundo, marca, retangulo, rodape } from '../comum/desenho.js';
import { CASAS } from './compartilhar.js';
import { medidas } from './ui-mix.js';

// Medidas de cada formato, de cima para baixo.
const LAYOUTS = {
  story: { m: 72, marca: 132, marca2: 36, selo: 196, cartao: 244, lado: 800, comeco: 1134, tamComeco: 58, destaque: 1290, tamDestaque: 170, dica: 1352, barra: 1398, canhoto: 1530, altura: 160, convite: 1770, tamConvite: 58, rodape: 82 },
  post: { m: 64, marca: 92, marca2: 30, selo: 138, cartao: 168, lado: 560, comeco: 790, tamComeco: 44, destaque: 906, tamDestaque: 128, dica: 954, barra: 984, canhoto: 1080, altura: 116, convite: 1252, tamConvite: 42, rodape: 52 },
};

/** O mix num cartão branco, do maior tamanho que couber. */
function cartao(ctx, imagem, w, { cartao: y, lado }) {
  const x = (w - lado) / 2;
  ctx.fillStyle = COR.disco;
  retangulo(ctx, x, y, lado, lado, 36);
  ctx.fill();
  const [l, a] = medidas(imagem);
  const escala = (lado * 0.88) / Math.max(l, a);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imagem, x + (lado - l * escala) / 2, y + (lado - a * escala) / 2, l * escala, a * escala);
}

function barraDeCasas(ctx, cheias, w, m, y) {
  const vao = 14;
  const casa = (w - 2 * m - vao * (CASAS - 1)) / CASAS;
  const alto = casa * 0.86;
  for (let k = 0; k < CASAS; k++) {
    retangulo(ctx, m + k * (casa + vao), y, casa, alto, 14);
    ctx.fillStyle = k < cheias ? COR.verde : COR.painel;
    ctx.fill();
  }
}

/**
 * Desenha a imagem em `canvas` (redimensiona para o formato).
 * @param {HTMLCanvasElement} canvas
 * @param {'story'|'post'} formato
 * @param {{ selo: string, canhoto: [string, string][], partes: [string, string, string], cheias: number, imagem: HTMLImageElement|HTMLCanvasElement, convite: string }} dados
 */
export async function desenhar(canvas, formato, { selo, canhoto: itens, partes: [comeco, destaque, dica], cheias, imagem, convite }) {
  const { w, h } = FORMATOS[formato];
  const l = LAYOUTS[formato];
  await carregarFontes();
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const centro = { alinhar: 'center', largura: w - 2 * l.m };
  fundo(ctx, w, h);
  marca(ctx, w, l.marca, l.marca2, 'Mix de escudos');
  escrever(ctx, selo, w / 2, l.selo, { ...centro, peso: 700, max: l.marca2, cor: COR.suave });
  cartao(ctx, imagem, w, l);
  escrever(ctx, comeco, w / 2, l.comeco, { ...centro, peso: 700, max: l.tamComeco, cor: COR.suave });
  escrever(ctx, destaque.toUpperCase(), w / 2, l.destaque, { ...centro, peso: 800, max: l.tamDestaque, min: 80 });
  escrever(ctx, dica, w / 2, l.dica, { ...centro, peso: 700, max: l.tamComeco * 0.86, cor: COR.suave });
  barraDeCasas(ctx, cheias, w, l.m, l.barra);
  canhoto(ctx, itens, l.m, l.canhoto, w - 2 * l.m, l.altura);
  escrever(ctx, convite, w / 2, l.convite, { ...centro, peso: 700, max: l.tamConvite });
  rodape(ctx, w, h - l.rodape, l.m);
}
