// Apoio às verificações de tela: servidor estático local, Playwright (já instalado no ambiente) e páginas com coleta de erros.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { clubeDeTeste, indiceDeTeste } from '../apoio/clube.js';
import { arquivosDeTeste, COM_ESCUDO } from '../apoio/companheiros.js';
import { arquivosDeCriar, pngDoEscudo } from '../apoio/escudos.js';
import { arquivosDoMix } from '../apoio/mix.js';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

// /dados/ nunca vem da pasta dados/ (que muda a cada coleta): só os dados de teste (testes/apoio/).
const DADOS_DE_TESTE = {
  '/dados/indice.json': () => JSON.stringify(indiceDeTeste()),
  '/dados/ultima-execucao.json': () => JSON.stringify({ quando: '2026-12-16', alterados: [] }),
  '/dados/clubes/CAM.json': () => JSON.stringify(clubeDeTeste()),
  ...Object.fromEntries(Object.entries(arquivosDeTeste()).map(([nome, v]) => [`/dados/companheiros/${nome}`, () => JSON.stringify(v)])),
  ...Object.fromEntries(Object.entries({ ...arquivosDoMix(), ...arquivosDeCriar() }).map(([nome, v]) => [`/dados/mix/${nome}`, () => JSON.stringify(v)])),
};

// Servidor estático da raiz do projeto, com /dados/ vindo dos dados de teste.
function servir(porta) {
  const servidor = createServer(async (req, res) => {
    const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (caminho.startsWith('/dados/')) {
      const gerar = DADOS_DE_TESTE[caminho];
      res.writeHead(gerar ? 200 : 404, { 'Content-Type': gerar ? TIPOS['.json'] : 'text/plain; charset=utf-8' });
      res.end(gerar ? gerar() : 'não encontrado');
      return;
    }
    const png = pngDoEscudo(/^\/img\/mix\/escudos\/(Q\d+)\.png$/.exec(caminho)?.[1]);
    if (png) {
      res.writeHead(200, { 'Content-Type': TIPOS['.png'] });
      res.end(png);
      return;
    }
    // Os times e os mixes de teste não existem de verdade.
    const deTeste = COM_ESCUDO.some((id) => caminho === `/img/times/${id}.png`) || caminho.startsWith('/img/mix/');
    const arquivo = deTeste ? join(RAIZ, 'apple-touch-icon.png') : join(RAIZ, normalize(caminho.endsWith('/') ? `${caminho}index.html` : caminho));
    try {
      const corpo = await readFile(arquivo);
      res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' });
      res.end(corpo);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('não encontrado');
    }
  });
  servidor.listen(porta);
  return servidor;
}

async function carregarPlaywright() {
  try {
    return await import('playwright');
  } catch {
    try {
      return createRequire(import.meta.url)('playwright');
    } catch {
      const caminho = execFileSync('node', ['-e', "console.log(require.resolve('playwright'))"], { cwd: '/tmp' }).toString().trim();
      return createRequire(caminho)(caminho);
    }
  }
}

async function esperarServidor(url) {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch { /* ainda subindo */ }
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error('servidor não subiu');
}

// `opcoes` vai para o contexto do navegador (ex.: { reducedMotion: 'reduce' }).
export async function abrir(browser, viewport, opcoes = {}) {
  const contexto = await browser.newContext({ viewport, deviceScaleFactor: 1, ...opcoes });
  await contexto.route('https://upload.wikimedia.org/**', (rota) => (rota.request().url().includes('Nao_abre') ? rota.abort() : rota.fulfill({ path: join(RAIZ, 'apple-touch-icon.png'), headers: { 'access-control-allow-origin': '*' } })));
  const page = await contexto.newPage();
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.includes('Nao_abre')) erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(String(e)));
  return { contexto, page, erros };
}

/** Anota o que as imagens de resultado escrevem e desenham; ler com `naImagem`. Chamar antes de abrir a página. */
export const anotarImagem = (page) => page.addInitScript(() => {
  window.escritos = [];
  window.desenhados = [];
  const { fillText, drawImage } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.fillText = function anotar(t, ...resto) { if (this.canvas.height > 1) window.escritos.push(String(t)); return fillText.call(this, t, ...resto); };
  CanvasRenderingContext2D.prototype.drawImage = function anotar(img, ...resto) { if (this.canvas.height > 1 && img.src) window.desenhados.push(img.src); return drawImage.call(this, img, ...resto); };
});
/** Abre a imagem com detalhes e espera ficar pronta. @returns {Promise<{ escritos: string, desenhados: string[], tamanho: number[], arquivo: string }>} */
export async function abrirDetalhes(page) {
  await page.evaluate(() => { window.escritos = []; window.desenhados = []; });
  await page.locator('#detalhes').click();
  await page.locator('#baixar[href^="blob:"]').waitFor({ state: 'attached' });
  return page.evaluate(() => {
    const c = document.querySelector('#dialogo-imagem canvas');
    return { escritos: window.escritos.join(' | '), desenhados: window.desenhados, tamanho: [c.width, c.height], arquivo: document.querySelector('#baixar').download };
  });
}

// Sobe o servidor na porta dada, roda cada verificação com o navegador e sai com 0 (OK) ou 1 (FALHOU).
export async function rodar(nome, porta, verificacoes) {
  const url = `http://localhost:${porta}/index.html`;
  const servidor = servir(porta);
  let codigo = 0;
  let browser;
  try {
    await esperarServidor(url);
    const { chromium } = await carregarPlaywright();
    browser = await chromium.launch();
    for (const verificar of verificacoes) await verificar(browser, url);
    console.log(`${nome}: OK`);
  } catch (e) {
    console.error(`${nome}: FALHOU\n`, e);
    codigo = 1;
  } finally {
    await browser?.close();
    servidor.close();
  }
  process.exit(codigo);
}
