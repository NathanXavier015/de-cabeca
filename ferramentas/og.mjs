// Gera img/og.png (1200×630) a partir de ferramentas/og.html e apple-touch-icon.png (180×180) a partir de favicon.svg.
// Uso: node ferramentas/og.mjs (precisa do Playwright instalado)
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));

async function carregarPlaywright() {
  try { return await import('playwright'); } catch {
    const caminho = execFileSync('node', ['-e', "console.log(require.resolve('playwright'))"], { cwd: '/tmp' }).toString().trim();
    return createRequire(caminho)(caminho);
  }
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
try {
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await og.goto(pathToFileURL(`${RAIZ}ferramentas/og.html`).href);
  await og.evaluate(() => document.fonts.ready);
  await og.screenshot({ path: `${RAIZ}img/og.png` });

  const icone = await browser.newPage({ viewport: { width: 180, height: 180 }, deviceScaleFactor: 1 });
  const svg = (await readFile(`${RAIZ}favicon.svg`, 'utf8')).replace('<svg ', '<svg width="180" height="180" ');
  await icone.setContent(`<style>html,body{margin:0;background:#0A6B3C}svg{display:block}</style>${svg}`);
  await icone.screenshot({ path: `${RAIZ}apple-touch-icon.png` });
  console.log('img/og.png e apple-touch-icon.png gerados');
} finally {
  await browser.close();
}
