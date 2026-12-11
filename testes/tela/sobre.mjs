// testes/tela/sobre.mjs — uso: node testes/tela/sobre.mjs (porta 8785)
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { abrir, rodar } from './apoio.mjs';

// Com SALVAR_IMAGENS=<pasta>, grava sobre-desktop.png e sobre-celular.png nessa pasta.
const pasta = process.env.SALVAR_IMAGENS;
const base = (url) => url.replace('index.html', '');
const ANCORAS = ['fonte', 'regra', 'minutos', 'posicoes', 'nomes', 'lacunas', 'sem-estadual', 'estadual-incompleto',
  'brasileirao-incompleto', 'jogos-descartados', 'paranaense', 'atualizacao', 'creditos'];

async function pagina(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(`${base(url)}escalacoes/sobre.html`);
  for (const id of ANCORAS) assert.equal(await page.locator(`[id="${id}"]`).count(), 1, `âncora #${id}`);
  assert.match(await page.locator('#posicoes').innerText(), /Guilherme Arana/);
  assert.match(await page.locator('#fonte').innerText(), /ESPN/);
  assert.ok(await page.locator('a[href="./"]').count() >= 1);
  const creditos = await page.locator('#creditos').innerText();
  assert.match(creditos, /Wikidata/);
  assert.match(creditos, /Barlow/);
  await page.locator('#atualizado').filter({ hasText: /\d/ }).waitFor();
  assert.match(await page.locator('#atualizado').innerText(), /^\d{2}\/\d{2}\/\d{4}$/);
  await page.locator('#conferido:not([hidden])').waitFor();
  assert.match(await page.locator('#conferido').innerText(), /conferido em 16\/12\/2026$/);
  assert.deepEqual(erros, []);
  if (pasta) await page.screenshot({ path: join(pasta, 'sobre-desktop.png'), fullPage: true });
  await contexto.close();
}

async function celular(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.goto(`${base(url)}escalacoes/sobre.html`);
  const [largura, janela] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  assert.ok(largura <= janela, `rolagem horizontal: ${largura} > ${janela}`);
  assert.deepEqual(erros, []);
  if (pasta) await page.screenshot({ path: join(pasta, 'sobre-celular.png'), fullPage: true });
  await contexto.close();
}

await rodar('sobre', 8785, [pagina, celular]);
