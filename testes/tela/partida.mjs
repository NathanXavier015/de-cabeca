// testes/tela/partida.mjs — uso: node testes/tela/partida.mjs (porta 8782)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

const base = (url) => url.replace('index.html', '');
async function comecar(browser, url, viewport = { width: 1280, height: 900 }, relogio = false) {
  const aberto = await abrir(browser, viewport);
  if (relogio) await aberto.page.clock.install();
  await aberto.page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2018`);
  await aberto.page.locator('#jogar:not([disabled])').click();
  await aberto.page.locator('#tela-partida:not([hidden])').waitFor();
  return aberto;
}
const chutar = async (page, texto) => { await page.locator('#chute').fill(texto); await page.locator('#chute').press('Enter'); };

async function jogar(browser, url) {
  const { contexto, page, erros } = await comecar(browser, url);
  assert.equal(await page.locator('.temporada').count(), 3);
  assert.equal(await page.locator('.temporada[data-ano="2016"] .selo-parcial').getAttribute('href'), 'sobre.html#sem-estadual');
  assert.equal(await page.locator('.temporada[data-ano="2017"] .selo-parcial').count(), 0);
  assert.match(await page.locator('.temporada[data-ano="2016"] .competicoes').innerText(), /Brasileirão 37/);
  assert.deepEqual([await page.locator('#placar').innerText(), await page.locator('#relogio').innerText()], ['0 / 33', '2:15']);
  assert.ok(await page.locator('#chute').evaluate((el) => el === document.activeElement));
  await chutar(page, 'fred');
  assert.equal(await page.locator('.vaga.acertou[data-id="110"]').count(), 2);
  assert.equal(await page.locator('.vaga.acertou[data-id="110"]').first().innerText(), 'Fred');
  assert.equal(await page.locator('#placar').innerText(), '2 / 33');
  assert.equal(await page.locator('#recado').innerText(), '✓ Fred: 2 temporadas');
  assert.equal(await page.locator('#chute').inputValue(), '');
  assert.ok(await page.locator('#chute').evaluate((el) => el === document.activeElement));
  await chutar(page, 'fred');
  assert.equal(await page.locator('#recado').innerText(), 'Fred já foi.');
  await chutar(page, 'Pelé');
  assert.equal(await page.locator('#recado').innerText(), '“Pelé” não está em nenhum destes times.');
  // mensagem idêntica seguida: a região viva é esvaziada e preenchida de novo (senão o leitor de tela não repete)
  await page.evaluate(() => {
    window.__recado = [];
    new MutationObserver(() => window.__recado.push(document.getElementById('recado').textContent))
      .observe(document.getElementById('recado'), { childList: true, characterData: true, subtree: true });
  });
  await chutar(page, 'Pelé');
  await page.waitForFunction(() => window.__recado.at(-1) === '“Pelé” não está em nenhum destes times.');
  assert.ok((await page.evaluate(() => window.__recado)).includes(''));
  assert.equal(await page.locator('#recado').innerText(), '“Pelé” não está em nenhum destes times.');
  page.once('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('#tela-fim:not([hidden])').waitFor();
  assert.equal(await page.locator('#placar-final').innerText(), '2 / 33');
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function acabaOTempo(browser, url) {
  const { contexto, page, erros } = await comecar(browser, url, undefined, true);
  await page.clock.fastForward('02:16');
  await page.locator('#tela-fim:not([hidden])').waitFor();
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function celular(browser, url) {
  const { contexto, page, erros } = await comecar(browser, url, { width: 390, height: 844 });
  await chutar(page, 'Victor');
  await page.locator('.temporada[data-ano="2018"]').scrollIntoViewIfNeeded();
  const caixa = await page.locator('.barra-chute').boundingBox();
  assert.ok(caixa.y >= 0 && caixa.y <= 10, `barra fora do topo: ${caixa.y}`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
  assert.deepEqual(erros, []);
  await contexto.close();
}

rodar('partida', 8782, [jogar, acabaOTempo, celular]);
