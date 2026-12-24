// Confere o site publicado. Uso: node ferramentas/conferir-ao-vivo.mjs https://nathanxavier015.github.io/de-cabeca/
// Verifica: a página inicial, o desafio de hoje do Companheiros, a tela de criar e uma partida do Escalações, sem erros no navegador.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const entrada = process.argv[2];
if (!entrada) { console.error('Uso: node ferramentas/conferir-ao-vivo.mjs <url>'); process.exit(2); }
const raiz = entrada.endsWith('/') ? entrada : `${entrada}/`;

async function carregarPlaywright() {
  try { return await import('playwright'); } catch {
    const caminho = execFileSync('node', ['-e', "console.log(require.resolve('playwright'))"], { cwd: '/tmp' }).toString().trim();
    return createRequire(caminho)(caminho);
  }
}

const { chromium } = await carregarPlaywright();
const browser = await chromium.launch();
let codigo = 0;
try {
  const indice = await (await fetch(`${raiz}dados/indice.json`)).json();
  const esperado = String(indice.clubes.CAM.ano_confiavel);

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });

  await page.goto(raiz);
  await page.locator('#hoje').filter({ hasText: /Desafio de hoje: nº \d+/ }).waitFor();
  await page.locator('.jogo[href="companheiros/"]').click();
  await page.locator('#pular').waitFor();
  assert.equal(await page.locator('.pista:not(.fechada)').count(), 1, 'a partida começa com uma pista');
  assert.ok((await page.locator('.pista b').first().innerText()).length > 1, 'pista sem nome');
  await page.locator('#pular').click();
  await page.locator('.pista:not(.fechada)').nth(1).waitFor();

  await page.goto(`${raiz}companheiros/criar.html`);
  await page.locator('#jogador').fill('Ronaldinho Gaúcho');
  await page.locator('#jogador').press('Enter');
  await page.locator('.time', { hasText: 'Atlético-MG' }).click();
  await page.locator('.elenco li', { hasText: 'Victor' }).first().waitFor();

  await page.goto(`${raiz}#clube=CAM`);
  await page.waitForURL(/\/escalacoes\/#clube=CAM/);
  await page.goto(`${raiz}escalacoes/`);

  await page.locator('button.clube[data-sigla="CAM"]').click();
  await page.locator('#de').waitFor();
  assert.equal(await page.locator('#de').inputValue(), esperado, '#de diferente do ano_confiavel do índice');

  await page.locator('#jogar:not([disabled])').click();
  await page.locator('#chute').fill('Hulk');
  await page.locator('#chute').press('Enter');
  await page.locator('#recado').filter({ hasText: /^✓ Hulk/ }).waitFor({ timeout: 5000 });

  page.once('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('#tela-fim:not([hidden])').waitFor();

  assert.deepEqual(erros, []);
  console.log('ao vivo: OK');
} catch (e) {
  console.error('ao vivo: FALHOU\n', e);
  codigo = 1;
} finally {
  await browser.close();
}
process.exit(codigo);
