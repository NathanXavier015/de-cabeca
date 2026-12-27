// Peças da imagem com detalhes, iguais nos três jogos: ela mostra a resposta e os chutes, e tem a altura que precisar.
import { carregarFontes, COR, CORPO, escrever, fonte, fundo, marca, retangulo, rodape, titulo, tracar } from './desenho.js';

export const LARGURA = 1080;
export const MARGEM = 60;
export const UTIL = LARGURA - 2 * MARGEM;
export const CERTO = '#3FCB82';
export const NO_CERTO = '#04351F'; // letra ou traço em cima do verde
export const AVISO = '#F2C94C';
const DEMORA_MS = 8000;

/** Baixa as imagens de uma vez. A que falha ou demora fica de fora do mapa. @param {string[]} enderecos @returns {Promise<Map<string, HTMLImageElement>>} */
export async function abrirImagens(enderecos) {
  const abertas = new Map();
  await Promise.all([...new Set(enderecos)].filter(Boolean).map((endereco) => new Promise((ok) => {
    const img = new Image();
    const tarde = setTimeout(ok, DEMORA_MS);
    const fim = () => { clearTimeout(tarde); ok(); };
    img.onload = () => { abertas.set(endereco, img); fim(); };
    img.onerror = fim;
    if (/^https:/.test(endereco)) img.crossOrigin = 'anonymous'; // sem isso, a foto de fora impede de salvar o canvas
    img.src = endereco;
  })));
  return new Map(abertas); // a que chegar atrasada não aparece só na segunda passada do desenho
}

/** Desenha duas vezes: a primeira, fora da tela, só para saber a altura. @param {(ctx: CanvasRenderingContext2D) => number} pintar  devolve onde terminou */
export async function comporImagem(canvas, pintar) {
  await carregarFontes();
  const rascunho = Object.assign(document.createElement('canvas'), { width: LARGURA, height: 1 });
  const altura = Math.ceil(pintar(rascunho.getContext('2d')));
  Object.assign(canvas, { width: LARGURA, height: altura });
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  fundo(ctx, LARGURA, altura);
  pintar(ctx);
}

/** Marca do site e a data ou o tipo da partida. @returns {number} onde continuar */
export function cabecalho(ctx, jogo, selo) {
  marca(ctx, LARGURA, 96, 32, jogo);
  escrever(ctx, selo, LARGURA / 2, 142, { alinhar: 'center', max: 30, cor: COR.suave, largura: UTIL });
  return 186;
}

export const subtitulo = (ctx, texto, y) => titulo(ctx, texto.toUpperCase(), MARGEM, y, 29);
export const nota = (ctx, texto, y) => escrever(ctx, texto, LARGURA / 2, y, { peso: 500, familia: CORPO, max: 24, min: 17, cor: COR.suave, alinhar: 'center', largura: UTIL });

export function painel(ctx, x, y, w, h, r = 18, cor = COR.painel) {
  retangulo(ctx, x, y, w, h, r);
  ctx.fillStyle = cor;
  ctx.fill();
}
export function fio(ctx, y) {
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.fillRect(MARGEM, y, UTIL, 2);
}

/** Uma linha tracejada com um recado, para o que mudou a partida no meio (a dica, os clubes à mostra). */
export function virada(ctx, texto, y) {
  ctx.save();
  retangulo(ctx, MARGEM, y, UTIL, 58, 18);
  ctx.strokeStyle = AVISO;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.stroke();
  ctx.restore();
  tracar(ctx, 'ajuda', MARGEM + 22, y + 15, 28, AVISO, 2.6);
  escrever(ctx, texto, MARGEM + 66, y + 39, { max: 30, min: 20, cor: AVISO, largura: UTIL - 90 });
}

function caber(ctx, img, cx, cy, lado) {
  const [w, h] = [img.naturalWidth ?? img.width, img.naturalHeight ?? img.height];
  const escala = lado / Math.max(w, h, 1);
  ctx.drawImage(img, cx - (w * escala) / 2, cy - (h * escala) / 2, w * escala, h * escala);
}
/** O mix ou outra imagem inteira num cartão claro. */
export function cartao(ctx, img, x, y, lado) {
  painel(ctx, x, y, lado, lado, 34, COR.disco);
  caber(ctx, img, x + lado / 2, y + lado / 2, lado * 0.88);
}
/** Escudo num disco claro; sem a imagem, um escudo neutro. */
export function disco(ctx, img, cx, cy, r) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = COR.disco;
  ctx.fill();
  if (img) caber(ctx, img, cx, cy, r * 1.42);
  else tracar(ctx, 'ajuda', cx - r * 0.6, cy - r * 0.6, r * 1.2, '#7C8A80', 2);
}

/** Foto num quadro, com o corte da página; sem a foto, uma silhueta. */
export function retrato(ctx, img, x, y, lado, r = 18) {
  painel(ctx, x, y, lado, lado, r);
  ctx.save();
  retangulo(ctx, x, y, lado, lado, r);
  ctx.clip();
  if (img) {
    const escala = Math.max(lado / img.naturalWidth, lado / img.naturalHeight);
    const [w, h] = [img.naturalWidth * escala, img.naturalHeight * escala];
    ctx.drawImage(img, x + (lado - w) / 2, y + (lado - h) * 0.15, w, h);
  } else {
    ctx.fillStyle = COR.verde;
    ctx.beginPath();
    ctx.arc(x + lado / 2, y + lado * 0.4, lado * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + lado / 2, y + lado * 1.02, lado * 0.36, lado * 0.38, 0, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();
}

/** Texto em uma linha ou, se não couber, em duas, centradas na altura `cy`. */
export function emAteDuasLinhas(ctx, texto, x, cy, { largura, max, min = 18, alinhar = 'left', cor }) {
  ctx.font = fonte(700, max);
  const palavras = texto.split(' ');
  const o = { max, min, largura, alinhar, cor };
  if (palavras.length === 1 || ctx.measureText(texto).width <= largura) return void escrever(ctx, texto, x, cy + max * 0.34, o);
  const cortes = palavras.slice(1).map((_, k) => [palavras.slice(0, k + 1).join(' '), palavras.slice(k + 1).join(' ')]);
  const maior = (linhas) => Math.max(...linhas.map((l) => ctx.measureText(l).width));
  const [a, b] = cortes.reduce((melhor, c) => (maior(c) < maior(melhor) ? c : melhor));
  escrever(ctx, a, x, cy - max * 0.13, o);
  escrever(ctx, b, x, cy + max * 0.83, o);
}

/** Nomes lado a lado, cada um na sua etiqueta. @returns {number} onde continuar */
export function etiquetas(ctx, nomes, y, cor) {
  let x = MARGEM;
  for (const nome of nomes) {
    ctx.font = fonte(700, 31);
    const w = Math.min(UTIL, ctx.measureText(nome).width + 44);
    if (x + w > LARGURA - MARGEM) [x, y] = [MARGEM, y + 66];
    painel(ctx, x, y, w, 56, 28);
    escrever(ctx, nome, x + 22, y + 39, { max: 31, cor, largura: w - 44 });
    x += w + 12;
  }
  return y + 56;
}

/** Créditos em letra miúda e o endereço do site. @returns {number} a altura da imagem */
export function fecho(ctx, y, creditos = '') {
  ctx.font = fonte(500, 17, CORPO);
  const linhas = [];
  for (const palavra of creditos.split(' ').filter(Boolean)) {
    const junto = linhas.length ? `${linhas.at(-1)} ${palavra}` : palavra;
    if (linhas.length && ctx.measureText(junto).width <= UTIL) linhas[linhas.length - 1] = junto;
    else linhas.push(palavra);
  }
  linhas.forEach((l, k) => escrever(ctx, l, LARGURA / 2, y + 16 + k * 24, { peso: 500, familia: CORPO, max: 17, min: 12, cor: COR.fraco, alinhar: 'center', largura: UTIL }));
  const base = y + (linhas.length ? linhas.length * 24 + 10 : 0) + 44;
  rodape(ctx, LARGURA, base, MARGEM);
  return base + 66;
}
