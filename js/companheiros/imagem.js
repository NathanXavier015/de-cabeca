// Imagem do resultado (Canvas 2D), nos formatos story e post: a silhueta do misterioso, como a pessoa foi e uma casa por pista.
// Sem nomes nem fotos: quem recebe ainda vai jogar.
import { carregarFontes, COR, escrever, FORMATOS, fundo, marca, retangulo, rodape } from '../comum/desenho.js';
import { TRACOS } from '../comum/icones.js';

const CASAS = {
  erro: { cor: COR.painel, traco: COR.ruim, icone: 'errado' }, quase: { cor: '#FFB454', traco: '#3A2200', icone: 'errado' },
  pulo: { cor: COR.painel, traco: COR.suave, icone: 'pulo' }, acerto: { cor: COR.verde, traco: '#04351F', icone: 'certo' },
  ajuda: { cor: '#F2C94C', traco: '#3A2B00', icone: 'ajuda' }, vazia: { borda: 'rgba(244,248,243,.38)' },
};

// Medidas de cada formato, de cima para baixo.
const LAYOUTS = {
  story: { m: 72, marca: 132, marca2: 36, selo: 196, cy: 520, raio: 236, comeco: 916, tamComeco: 74, destaque: 1112, tamDestaque: 220, casas: 1190, casa: 132, canhoto: 1420, altura: 168, convite: 1698, tamConvite: 60, rodape: 92 },
  post: { m: 64, marca: 100, marca2: 30, selo: 148, cy: 336, raio: 150, comeco: 588, tamComeco: 54, destaque: 736, tamDestaque: 164, casas: 792, casa: 116, canhoto: 968, altura: 140, convite: 1186, tamConvite: 46, rodape: 72 },
};

// Busto com um "?" no peito, dentro de um disco.
function silhueta(ctx, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = COR.painel;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(143,232,178,.55)';
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = COR.verde;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.3, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 1.02, r * 0.78, r * 0.86, 0, Math.PI, 0);
  ctx.fill();
  ctx.restore();
  escrever(ctx, '?', cx, cy + r * 0.86, { peso: 800, max: r * 0.72, min: r * 0.72, cor: '#04351F', alinhar: 'center' });
}

function casa(ctx, tipo, k, x, y, lado) {
  const { cor, borda, traco, icone } = CASAS[tipo];
  retangulo(ctx, x, y, lado, lado, lado * 0.18);
  if (cor) {
    ctx.fillStyle = cor;
    ctx.fill();
  } else {
    ctx.strokeStyle = borda;
    ctx.lineWidth = 4;
    ctx.stroke();
    escrever(ctx, String(k + 1), x + lado / 2, y + lado * 0.68, { peso: 800, max: lado * 0.5, min: 12, cor: COR.fraco, alinhar: 'center' });
    return;
  }
  const escala = (lado * 0.56) / 24;
  ctx.save();
  ctx.translate(x + lado * 0.22, y + lado * 0.22);
  ctx.scale(escala, escala);
  ctx.strokeStyle = traco;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of TRACOS[icone]) ctx.stroke(new Path2D(d));
  ctx.restore();
}

function fileira(ctx, casas, w, m, y, maximo) {
  const vao = 18;
  const lado = Math.min(maximo, (w - 2 * m - vao * (casas.length - 1)) / casas.length);
  const x = (w - casas.length * lado - vao * (casas.length - 1)) / 2;
  casas.forEach((tipo, k) => casa(ctx, tipo, k, x + k * (lado + vao), y + (maximo - lado) / 2, lado));
}

function canhoto(ctx, itens, x, y, w, h) {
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

/**
 * Desenha a imagem em `canvas` (redimensiona para o formato).
 * @param {HTMLCanvasElement} canvas
 * @param {'story'|'post'} formato
 * @param {{ selo: string, canhoto: [string, string][], partes: [string, string], casas: string[] }} dados
 */
export async function desenhar(canvas, formato, { selo, canhoto: itens, partes: [comeco, destaque], casas }) {
  const { w, h } = FORMATOS[formato];
  const l = LAYOUTS[formato];
  await carregarFontes();
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const centro = { alinhar: 'center', largura: w - 2 * l.m };
  fundo(ctx, w, h);
  marca(ctx, w, l.marca, l.marca2, 'Companheiros');
  escrever(ctx, selo, w / 2, l.selo, { ...centro, peso: 700, max: l.marca2, cor: COR.suave });
  silhueta(ctx, w / 2, l.cy, l.raio);
  escrever(ctx, comeco, w / 2, l.comeco, { ...centro, peso: 700, max: l.tamComeco, cor: COR.suave });
  escrever(ctx, destaque.toUpperCase(), w / 2, l.destaque, { ...centro, peso: 800, max: l.tamDestaque, min: 80 });
  if (casas.length) fileira(ctx, casas, w, l.m, l.casas, l.casa);
  canhoto(ctx, itens, l.m, l.canhoto, w - 2 * l.m, l.altura);
  escrever(ctx, 'Quem jogou com todos eles?', w / 2, l.convite, { ...centro, peso: 700, max: l.tamConvite });
  rodape(ctx, w, h - l.rodape, l.m);
}
