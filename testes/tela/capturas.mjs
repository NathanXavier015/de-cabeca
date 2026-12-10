// Capturas da tela de escolha para olhar (não é verificação): testes/tela/saida/escolha-{desktop,celular}.png.
// Uso: node testes/tela/capturas.mjs (porta 8790)
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrir, rodar } from './apoio.mjs';

const SAIDA = fileURLToPath(new URL('./saida/', import.meta.url));
const base = (url) => url.replace('index.html', '');

const TAMANHOS = { desktop: { width: 1280, height: 900 }, celular: { width: 390, height: 844 } };

async function escolha(browser, url) {
  mkdirSync(SAIDA, { recursive: true });
  for (const [nome, viewport] of Object.entries(TAMANHOS)) {
    const { contexto, page } = await abrir(browser, viewport);
    await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2018`);
    await page.locator('button.clube[aria-pressed="true"]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${SAIDA}escolha-${nome}.png`, fullPage: true });
    await contexto.close();
  }
}

rodar('capturas', 8790, [escolha]);
