// Imagem de resumo da partida (Canvas 2D), nos formatos story e post: marca, escudo, clube e período,
// placar, percentual e tempo, gráfico de acertos por temporada, destaques e endereço do site.
// Roda no navegador; linhasDoResumo também roda no Node (testes).
import { clubePorSigla } from '../config.js';
import { carregarFontes, COR, CORPO, escrever, fonte, FORMATOS, fundo, marca, retangulo, rodape, titulo } from '../comum/desenho.js';
import { formatarTempo } from '../comum/formato.js';

// Medidas de cada formato. O gráfico fica com a altura que sobra entre o placar e os destaques.
const LAYOUTS = {
  story: { m: 72, marca: 132, marca2: 36, raio: 92, cyEscudo: 290, yNome: 486, nome: 66, yPlacar: 748, placar: 250,
    yPct: 842, pct: 62, topoGrafico: 908, linha: 64, padLinhas: 34, tamLinha: 40, rodape: 92 },
  post: { m: 64, marca: 100, marca2: 30, raio: 54, cyEscudo: 186, yNome: 304, nome: 50, yPlacar: 466, placar: 150,
    yPct: 526, pct: 42, topoGrafico: 566, linha: 50, padLinhas: 20, tamLinha: 34, rodape: 72 },
};

const periodoDe = ({ de, ate }) => (de === ate ? `${de}` : `${de}–${ate}`);

/** Frases de destaque da imagem: temporada mais lembrada, mais esquecida e esquecido de peso (as que existirem). */
export function linhasDoResumo(analise, clube) {
  const totalDo = (ano) => analise.porTemporada.find((t) => t.ano === ano)?.total ?? 11;
  const { maisLembrada: lembrada, maisEsquecida: esquecida, esquecidoDePeso: peso } = analise;
  const linhas = [];
  if (lembrada) linhas.push(`Mais lembrada: ${lembrada.ano} (${lembrada.acertos}/${totalDo(lembrada.ano)})`);
  if (esquecida) linhas.push(`Mais esquecida: ${esquecida.ano} (${esquecida.acertos}/${totalDo(esquecida.ano)})`);
  if (peso) linhas.push(`Esquecido de peso: ${clube.jogadores?.[peso.id]?.nome ?? peso.id}`);
  return linhas;
}

// Escudo do clube (img/escudos/); null se não houver ou falhar, e aí a imagem segue sem ele.
const escudos = new Map();
function carregarEscudo(sigla) {
  const arquivo = clubePorSigla(sigla)?.escudo;
  if (!arquivo) return Promise.resolve(null);
  if (!escudos.has(arquivo)) {
    escudos.set(arquivo, new Promise((ok) => {
      const img = new Image();
      img.onload = () => img.decode().then(() => ok(img), () => ok(null));
      img.onerror = () => ok(null);
      img.src = new URL(`../../img/escudos/${encodeURIComponent(arquivo)}`, import.meta.url).href;
    }));
  }
  return escudos.get(arquivo);
}

function escudo(ctx, img, cx, cy, r) {
  if (!img) return;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = r * 0.35;
  ctx.shadowOffsetY = r * 0.08;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = COR.disco;
  ctx.fill();
  ctx.restore();
  try {
    const iw = img.naturalWidth || 1;
    const ih = img.naturalHeight || 1;
    const s = (r * 1.25) / Math.max(iw, ih);
    ctx.drawImage(img, cx - (iw * s) / 2, cy - (ih * s) / 2, iw * s, ih * s);
  } catch { /* sem escudo */ }
}

// "12/33" grande, com o "/33" menor e mais apagado, centralizado em `cx`.
function placar(ctx, acertos, total, cx, y, tam) {
  const a = String(acertos);
  const b = `/${total}`;
  const tamB = Math.round(tam * 0.46);
  ctx.font = fonte(800, tam);
  const la = ctx.measureText(a).width;
  ctx.font = fonte(800, tamB);
  const lb = ctx.measureText(b).width;
  const x = cx - (la + 8 + lb) / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = fonte(800, tam);
  ctx.fillStyle = COR.texto;
  ctx.fillText(a, x, y);
  ctx.font = fonte(800, tamB);
  ctx.fillStyle = COR.suave;
  ctx.fillText(b, x + la + 8, y);
}

// Gráfico de colunas: uma por temporada, com acertos em cima e o ano embaixo. Mais temporadas, colunas mais finas.
function grafico(ctx, porTemporada, x, y, w, h, layout) {
  ctx.fillStyle = COR.painel;
  retangulo(ctx, x, y, w, h, 24);
  ctx.fill();
  const pad = layout.padLinhas + 8;
  const tamTitulo = layout.tamLinha * 0.75;
  titulo(ctx, 'ACERTOS POR TEMPORADA', x + pad, y + pad + tamTitulo * 0.8, tamTitulo);

  const n = Math.max(1, porTemporada.length);
  const area = w - 2 * pad;
  const vaga = area / n;
  const larg = Math.min(96, vaga * 0.62);
  const tamNum = Math.round(Math.max(20, Math.min(44, vaga * 0.5)));
  const tamAno = Math.round(Math.max(20, Math.min(30, vaga * 0.42)));
  const curto = n > 8; // muitos anos: "'16" no lugar de "2016"
  const topo = y + pad + tamTitulo + 12 + tamNum + 10;
  const base = y + h - pad - tamAno - 14;
  const alturaMax = Math.max(10, base - topo);

  // Linhas de referência em 0, metade e cheio.
  ctx.strokeStyle = COR.linha;
  ctx.lineWidth = 2;
  for (const f of [0, 0.5, 1]) {
    const yy = Math.round(base - alturaMax * f) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x + pad, yy);
    ctx.lineTo(x + w - pad, yy);
    ctx.stroke();
  }
  porTemporada.forEach((t, i) => {
    const cx = x + pad + vaga * (i + 0.5);
    const alt = t.total ? (alturaMax * t.acertos) / t.total : 0;
    ctx.fillStyle = COR.trilho;
    retangulo(ctx, cx - larg / 2, base - alturaMax, larg, alturaMax, [8, 8, 0, 0]);
    ctx.fill();
    if (alt > 0) {
      ctx.fillStyle = COR.verde;
      retangulo(ctx, cx - larg / 2, base - alt, larg, alt, [Math.min(8, alt), Math.min(8, alt), 0, 0]);
      ctx.fill();
    }
    escrever(ctx, String(t.acertos), cx, base - alt - 12, { peso: 800, max: tamNum, min: 18, alinhar: 'center', largura: vaga });
    const ano = curto ? `'${String(t.ano).slice(2)}` : String(t.ano);
    escrever(ctx, ano, cx, base + 14 + tamAno * 0.8, { peso: 700, max: tamAno, min: 16, alinhar: 'center', cor: COR.suave, largura: vaga - 4 });
  });
}

const alturaLinhas = (n, layout) => (n ? 2 * layout.padLinhas + n * layout.linha : 0);

// Destaques num painel, cada um com um marcador (vermelho para o que foi esquecido).
function destaques(ctx, linhas, x, y, w, layout) {
  ctx.fillStyle = COR.painel;
  retangulo(ctx, x, y, w, alturaLinhas(linhas.length, layout), 24);
  ctx.fill();
  linhas.forEach((texto, i) => {
    const base = y + layout.padLinhas + layout.linha * (i + 0.5) + layout.tamLinha * 0.34;
    const [rotulo, valor] = texto.split(': ');
    ctx.fillStyle = /^Mais lembrada/.test(rotulo) ? COR.verde : COR.ruim;
    ctx.beginPath();
    ctx.arc(x + 44, base - layout.tamLinha * 0.32, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = fonte(500, layout.tamLinha, CORPO);
    const r = `${rotulo}: `;
    const lr = ctx.measureText(r).width;
    escrever(ctx, r, x + 68, base, { peso: 500, familia: CORPO, max: layout.tamLinha, min: layout.tamLinha, cor: COR.suave });
    escrever(ctx, valor ?? '', x + 68 + lr, base, { peso: 700, familia: CORPO, max: layout.tamLinha, min: 22, largura: w - 68 - lr - 36 });
  });
}

/**
 * Desenha a imagem de resumo em `canvas` (redimensiona para o formato).
 * @param {HTMLCanvasElement} canvas
 * @param {'story'|'post'} formato
 * @param {{ resultado: Object, analise: Object, clube: Object }} dados
 */
export async function desenhar(canvas, formato, { resultado, analise, clube }) {
  const chave = Object.hasOwn(FORMATOS, formato) ? formato : 'story';
  const { w, h } = FORMATOS[chave];
  const layout = LAYOUTS[chave];
  const [img] = await Promise.all([carregarEscudo(clube.sigla), carregarFontes()]);

  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const { m } = layout;
  fundo(ctx, w, h);
  marca(ctx, w, layout.marca, layout.marca2, 'Escalações');
  escudo(ctx, img, w / 2, layout.cyEscudo, layout.raio);
  escrever(ctx, `${clube.nome} ${periodoDe(resultado)}`.toUpperCase(), w / 2, layout.yNome,
    { peso: 800, max: layout.nome, min: 36, largura: w - 2 * m, alinhar: 'center' });
  placar(ctx, resultado.acertos, resultado.total, w / 2, layout.yPlacar, layout.placar);
  escrever(ctx, `${analise.percentual}% · ${formatarTempo(resultado.tempoMs)}`, w / 2, layout.yPct,
    { peso: 700, max: layout.pct, min: 30, cor: COR.suave, alinhar: 'center' });

  // De baixo para cima: endereço, destaques; o gráfico fica com o meio.
  const yRodape = h - layout.rodape;
  const linhas = linhasDoResumo(analise, clube);
  const hLinhas = alturaLinhas(linhas.length, layout);
  const yLinhas = yRodape - 52 - hLinhas;
  const fimGrafico = linhas.length ? yLinhas - 24 : yRodape - 52;
  grafico(ctx, analise.porTemporada, m, layout.topoGrafico, w - 2 * m, fimGrafico - layout.topoGrafico, layout);
  if (linhas.length) destaques(ctx, linhas, m, yLinhas, w - 2 * m, layout);
  rodape(ctx, w, yRodape, m);
}
