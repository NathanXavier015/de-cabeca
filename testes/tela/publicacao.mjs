// testes/tela/publicacao.mjs — uso: node testes/tela/publicacao.mjs (porta 8786)
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { abrir, rodar } from './apoio.mjs';

const base = (url) => url.replace('index.html', '');
const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const SITE = 'https://nathanxavier015.github.io/de-cabeca';

// O cartão grande (img/og.png) é do Escalações; o resto do site usa o ícone.
const GRANDE = ['img/og.png', 'summary_large_image'];
const ICONE = ['apple-touch-icon.png', 'summary'];
const PAGINAS = [
  ['', 'De Cabeça', ICONE], ['escalacoes/', 'De Cabeça · Escalações', GRANDE], ['escalacoes/sobre.html', 'Sobre os dados · De Cabeça', GRANDE],
  ['companheiros/', 'De Cabeça · Companheiros', ICONE], ['companheiros/criar.html', 'Criar um desafio · Companheiros', ICONE], ['companheiros/sobre.html', 'Sobre os dados · Companheiros', ICONE],
  ['mix/', 'De Cabeça · Mix de escudos', ICONE], ['mix/criar.html', 'Criar um mix · Mix de escudos', ICONE], ['mix/sobre.html', 'Sobre os escudos · Mix de escudos', ICONE],
];

async function metaTags(browser, url) {
  for (const [pagina, titulo, [imagem, cartao]] of PAGINAS) {
    const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
    await page.clock.install({ time: new Date('2027-01-05T15:00:00Z') }); // um dia que os dados de teste têm
    await page.goto(`${base(url)}${pagina}`);
    assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'), `${SITE}/${imagem}`);
    assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), `${SITE}/${pagina}`);
    assert.equal(await page.locator('meta[property="og:title"]').getAttribute('content'), titulo);
    assert.ok((await page.locator('meta[name="description"]').getAttribute('content')).length > 20);
    assert.equal(await page.locator('meta[name="twitter:card"]').getAttribute('content'), cartao);
    assert.equal(await page.locator('link[rel="icon"][href$="favicon.svg"]').count(), 1);
    assert.equal(await page.locator('link[rel="apple-touch-icon"][href$="apple-touch-icon.png"]').count(), 1);
    if (pagina.startsWith('escalacoes/')) await page.locator('#atualizado').filter({ hasText: /\d/ }).waitFor();
    else await page.waitForLoadState('networkidle');
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

async function imagens() {
  for (const [arquivo, largura, altura] of [['img/og.png', 1200, 630], ['apple-touch-icon.png', 180, 180]]) {
    const png = await readFile(`${RAIZ}${arquivo}`);
    assert.equal(png.subarray(1, 4).toString(), 'PNG', arquivo);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [largura, altura], arquivo);
  }
}

async function erro404(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.goto(`${base(url)}404.html`);
  assert.equal(await page.locator('h1').innerText(), 'Página não encontrada');
  assert.ok(await page.locator('a[href="/de-cabeca/"]').count() >= 1);
  assert.equal(await page.locator('link[href="/de-cabeca/css/base.css"]').count(), 1);
  // No servidor de teste o CSS (caminho /de-cabeca/...) não existe; só esses 404 de rede são esperados.
  assert.deepEqual(erros.filter((e) => !e.includes('Failed to load resource')), []);
  await contexto.close();
}

await rodar('publicacao', 8786, [metaTags, imagens, erro404]);
