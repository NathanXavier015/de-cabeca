// testes/tela/sobre.mjs — uso: node testes/tela/sobre.mjs (porta 8785)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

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
  assert.deepEqual(erros, []);
  await page.screenshot({ path: '/tmp/claude-0/s/110604818865/scratchpad/telas/sobre-desktop.png', fullPage: true });
  await contexto.close();
}

async function celular(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.goto(`${base(url)}escalacoes/sobre.html`);
  const [largura, janela] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  assert.ok(largura <= janela, `rolagem horizontal: ${largura} > ${janela}`);
  assert.deepEqual(erros, []);
  await page.screenshot({ path: '/tmp/claude-0/s/110604818865/scratchpad/telas/sobre-celular.png', fullPage: true });
  await contexto.close();
}

await rodar('sobre', 8785, [pagina, celular]);
