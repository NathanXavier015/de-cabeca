// testes/tela/inicio.mjs — uso: node testes/tela/inicio.mjs (porta 8788)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

const CELULAR = { width: 390, height: 844 };
const COMPUTADOR = { width: 1280, height: 900 };
const raiz = (url) => url.replace('index.html', '');
const semRolagemLateral = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rolagem lateral');

async function entrar(browser, url, { viewport = COMPUTADOR, guardado, hora = '2027-01-05T15:00:00Z', opcoes } = {}) {
  const aberto = await abrir(browser, viewport, opcoes);
  await aberto.page.clock.install({ time: new Date(hora) });
  if (guardado) await aberto.page.addInitScript((v) => localStorage.setItem('decabeca:companheiros', v), JSON.stringify(guardado));
  await aberto.page.goto(raiz(url));
  return aberto;
}

async function escolher(browser, url) {
  for (const viewport of [CELULAR, COMPUTADOR]) {
    for (const jogo of ['companheiros', 'escalacoes']) {
      const { contexto, page, erros } = await entrar(browser, url, { viewport });
      assert.equal(await page.locator('.jogo').count(), 2);
      await page.locator('#hoje').filter({ hasText: 'Desafio de hoje: nº 36' }).waitFor();
      await semRolagemLateral(page);
      await page.locator(`.jogo[href="${jogo}/"]`).click();
      await page.waitForURL(new RegExp(`/${jogo}/$`));
      await page.locator('nav a', { hasText: 'Jogos' }).click();
      await page.locator('.jogo').first().waitFor();
      assert.deepEqual(erros, []);
      await contexto.close();
    }
  }
}

async function situacaoDeHoje(browser, url) {
  const registro = (resultado) => ({ '2027-01-05': { resposta: 'Q1', lances: ['Q2'], noDia: true, resultado } });
  const casos = [
    [registro({ acertou: true, pista: 1, ajuda: false, chutes: 1 }), 'Você já acertou o de hoje'],
    [registro({ acertou: false, pista: null, ajuda: false, chutes: 6 }), 'Você já jogou o de hoje'],
    [registro(null), 'Continue o de hoje: nº 36'],
  ];
  for (const [guardado, texto] of casos) {
    const { contexto, page } = await entrar(browser, url, { guardado });
    await page.locator('#hoje').filter({ hasText: texto }).waitFor();
    await contexto.close();
  }
  const { contexto, page, erros } = await entrar(browser, url, { hora: '2027-01-09T15:00:00Z' });
  await page.waitForLoadState('networkidle');
  assert.equal(await page.locator('#hoje').textContent(), 'Um desafio por dia', 'sem desafio pronto, não promete');
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function linksAntigos(browser, url) {
  const { contexto, page } = await abrir(browser, COMPUTADOR);
  await page.goto(`${raiz(url)}#clube=CAM`);
  await page.waitForURL(/\/escalacoes\/#clube=CAM/);
  await contexto.close();
  const sem = await abrir(browser, CELULAR, { javaScriptEnabled: false });
  await sem.page.goto(raiz(url));
  await sem.page.locator('.jogo[href="companheiros/"]').click();
  await sem.page.waitForURL(/\/companheiros\/$/);
  await sem.contexto.close();
}

async function sobreCompanheiros(browser, url) {
  const { contexto, page, erros } = await abrir(browser, CELULAR);
  await page.goto(`${raiz(url)}companheiros/sobre.html`);
  for (const id of ['fonte', 'pistas', 'jogos', 'niveis', 'dias', 'erros', 'creditos']) assert.equal(await page.locator(`section[id="${id}"]`).count(), 1, `âncora #${id}`);
  assert.match(await page.locator('#jogos').innerText(), /~/);
  assert.equal(await page.locator('#erros a[href="https://github.com/NathanXavier015/de-cabeca/issues"]').count(), 1);
  const creditos = await page.locator('#creditos').innerText();
  for (const quem of [/Wikipédia/, /CC BY-SA 4\.0/, /Wikidata/, /ESPN/, /Barlow/]) assert.match(creditos, quem);
  assert.ok(await page.locator('#creditos a[href*="creativecommons.org/licenses/by-sa/4.0"]').count() >= 1);
  await semRolagemLateral(page);
  assert.deepEqual(erros, []);
  await contexto.close();
}

await rodar('inicio', 8788, [escolher, situacaoDeHoje, linksAntigos, sobreCompanheiros]);
