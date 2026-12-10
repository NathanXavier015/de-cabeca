// Capturas para olhar (não é verificação), em testes/tela/saida/: escolha-{desktop,celular}.png,
// partida-{desktop,celular}.png (depois de 3 acertos) e partida-escuro-celular.png (tema escuro).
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

const PARTIDAS = { desktop: [TAMANHOS.desktop, {}], celular: [TAMANHOS.celular, {}], 'escuro-celular': [TAMANHOS.celular, { colorScheme: 'dark' }] };

async function partida(browser, url) {
  mkdirSync(SAIDA, { recursive: true });
  for (const [nome, [viewport, opcoes]] of Object.entries(PARTIDAS)) {
    const { contexto, page } = await abrir(browser, viewport, opcoes);
    await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2018`);
    await page.locator('#jogar:not([disabled])').click();
    await page.locator('#tela-partida:not([hidden])').waitFor();
    for (const chute of ['Fred', 'Victor', 'Elias']) {
      await page.locator('#chute').fill(chute);
      await page.locator('#chute').press('Enter');
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1300); // destaque das vagas novas termina
    await page.screenshot({ path: `${SAIDA}partida-${nome}.png`, fullPage: true });
    await contexto.close();
  }
}

rodar('capturas', 8790, [escolha, partida]);
