// Peças das imagens de resultado (Canvas 2D), iguais nos dois jogos: cores, letras, gramado, marca e rodapé.
import { ENDERECO } from '../config.js';
import { TRACOS } from './icones.js';

export const FORMATOS = { story: { w: 1080, h: 1920 }, post: { w: 1080, h: 1350 } };

// Mesmas cores da imagem do Maiores do Brasil (gramado em degradê, texto quase branco).
export const COR = {
  topo: '#0E7A46', meio: '#0A6B3C', fundo: '#04351F',
  texto: '#F4F8F3', suave: 'rgba(244,248,243,.74)', fraco: 'rgba(244,248,243,.5)',
  linha: 'rgba(255,255,255,.08)', painel: 'rgba(2,30,17,.42)', trilho: 'rgba(255,255,255,.07)',
  verde: '#8FE8B2', ruim: '#FF9C91', disco: '#FBFCFA',
};
export const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const CORPO = '"Barlow", system-ui, sans-serif';
export const fonte = (peso, tam, familia = COND) => `${peso} ${tam}px ${familia}`;

export async function carregarFontes() {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  await Promise.allSettled([
    document.fonts.load(fonte(800, 100)), document.fonts.load(fonte(700, 100)),
    document.fonts.load(fonte(500, 40, CORPO)), document.fonts.load(fonte(700, 40, CORPO)),
  ]);
}

// Texto que cabe em `largura`: diminui a fonte até `min`; se ainda não couber, corta com reticências.
export function escrever(ctx, texto, x, y, { largura = Infinity, peso = 700, max = 40, min = 24, familia = COND, cor = COR.texto, alinhar = 'left' } = {}) {
  let tam = max;
  ctx.font = fonte(peso, tam, familia);
  while (tam > min && ctx.measureText(texto).width > largura) ctx.font = fonte(peso, --tam, familia);
  let t = texto;
  if (ctx.measureText(t).width > largura) {
    while (t.length > 1 && ctx.measureText(`${t}…`).width > largura) t = t.slice(0, -1);
    t = `${t.trimEnd()}…`;
  }
  ctx.fillStyle = cor;
  ctx.textAlign = alinhar;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(t, x, y);
  return tam;
}

export function retangulo(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

/** Um ícone de linha (icones.js) no quadrado de lado `lado`. */
export function tracar(ctx, nome, x, y, lado, cor, grossura = 3) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(lado / 24, lado / 24);
  ctx.strokeStyle = cor;
  ctx.lineWidth = grossura;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of TRACOS[nome]) ctx.stroke(new Path2D(d));
  ctx.restore();
}

// Degradê do gramado, faixas de grama cortada e a moldura do campo.
export function fundo(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, COR.topo);
  g.addColorStop(0.45, COR.meio);
  g.addColorStop(1, COR.fundo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.022)';
  for (let y = 0; y < h; y += 240) ctx.fillRect(0, y, w, 120);
  ctx.strokeStyle = COR.linha;
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 34, w - 68, h - 68);
}

// "DE CABEÇA · ESCALAÇÕES", espaçado, com o jogo em verde-claro.
export function marca(ctx, w, y, tam, jogo) {
  ctx.save();
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(tam * 0.16)}px`;
  ctx.font = fonte(700, tam);
  const a = 'DE CABEÇA · ';
  const b = jogo.toUpperCase();
  const x = (w - ctx.measureText(a + b).width) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = COR.texto;
  ctx.fillText(a, x, y);
  ctx.fillStyle = COR.verde;
  ctx.fillText(b, x + ctx.measureText(a).width, y);
  ctx.restore();
}

export function titulo(ctx, texto, x, y, tam) {
  ctx.save();
  if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  escrever(ctx, texto, x, y, { peso: 700, max: tam, min: tam, cor: COR.verde });
  ctx.restore();
}

export function rodape(ctx, w, y, m) {
  ctx.font = fonte(500, 30, CORPO);
  const a = 'Jogue em ';
  const la = ctx.measureText(a).width;
  ctx.font = fonte(700, 32, CORPO);
  const lb = ctx.measureText(ENDERECO).width;
  const x = Math.max(m, (w - la - lb) / 2);
  escrever(ctx, a, x, y, { peso: 500, familia: CORPO, max: 30, min: 30, cor: COR.suave });
  escrever(ctx, ENDERECO, x + la, y, { peso: 700, familia: CORPO, max: 32, min: 22, cor: COR.verde, largura: w - 2 * m - la });
}

// Os números embaixo do resultado, lado a lado.
export function canhoto(ctx, itens, x, y, w, h) {
  ctx.fillStyle = COR.painel;
  retangulo(ctx, x, y, w, h, 24);
  ctx.fill();
  const vaga = w / itens.length;
  itens.forEach(([rotulo, valor], i) => {
    const cx = x + vaga * (i + 0.5);
    escrever(ctx, rotulo.toUpperCase(), cx, y + h * 0.34, { peso: 700, max: h * 0.19, min: 18, cor: COR.verde, alinhar: 'center', largura: vaga - 24 });
    escrever(ctx, valor, cx, y + h * 0.8, { peso: 800, max: h * 0.42, min: 24, alinhar: 'center', largura: vaga - 24 });
  });
}
