// testes/tela/escolha.mjs — uso: node testes/tela/escolha.mjs (porta 8781)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

const semRuidoDeRede = (erros) => erros.filter((e) => !e.includes('Failed to load resource'));
const base = (url) => url.replace('index.html', '');

async function escolher(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(`${base(url)}escalacoes/`);
  assert.equal(await page.locator('button.clube').count(), 13);
  assert.equal(await page.locator('button.clube:not([disabled])').count(), 1);
  assert.equal(await page.locator('#jogar').isDisabled(), true);
  assert.equal(await page.locator('#atualizado').innerText(), '15/12/2026');
  await page.locator('button.clube[data-sigla="CAM"]').click();
  await page.locator('#de').waitFor();
  assert.deepEqual([await page.locator('#de').inputValue(), await page.locator('#ate').inputValue()], ['2017', '2018']);
  assert.equal(await page.locator('#resumo-escolha').innerText(), '2 temporadas · 1:30');
  assert.equal(await page.locator('#aviso-periodo').isHidden(), true);
  assert.equal(new URL(page.url()).hash, '#clube=CAM&de=2017&ate=2018');
  await page.locator('#de').selectOption('2016');
  assert.match(await page.locator('#aviso-periodo').innerText(), /^Antes de 2017, os dados do Atlético-MG têm lacunas\. Das 3 temporadas escolhidas, 1 tem dados parciais/);
  assert.equal(await page.locator('#aviso-periodo a').getAttribute('href'), 'sobre.html#lacunas');
  assert.equal(await page.locator('#resumo-escolha').innerText(), '3 temporadas · 2:15');
  assert.equal(await page.locator('#jogar').isDisabled(), false);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function linkCompartilhado(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2099&ate=1990`);
  await page.locator('button.clube[data-sigla="CAM"][aria-pressed="true"]').waitFor();
  assert.deepEqual([await page.locator('#de').inputValue(), await page.locator('#ate').inputValue()], ['2016', '2018']);
  await page.goto(`${base(url)}#clube=CAM`);                           // raiz redireciona mantendo o #
  await page.waitForURL(/\/escalacoes\/#clube=CAM$/);
  assert.equal(await page.locator('#de').inputValue(), '2017');
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function falhaDeDados(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/dados/clubes/CAM.json', (r) => r.fulfill({ status: 500, body: 'erro' }));
  await page.goto(`${base(url)}escalacoes/`);
  await page.locator('button.clube[data-sigla="CAM"]').click();
  await page.locator('#erro-dados').waitFor();
  assert.match(await page.locator('#erro-dados').innerText(), /Não foi possível carregar os dados/);
  assert.deepEqual(semRuidoDeRede(erros), []);
  await contexto.close();
}

async function celular(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.goto(`${base(url)}escalacoes/#clube=CAM`);
  await page.locator('#de').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
  assert.deepEqual(erros, []);
  await contexto.close();
}

rodar('escolha', 8781, [escolher, linkCompartilhado, falhaDeDados, celular]);
