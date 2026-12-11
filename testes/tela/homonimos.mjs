// testes/tela/homonimos.mjs — detalhe dos homônimos na revelação e no fim de jogo, escapado. Uso: node testes/tela/homonimos.mjs (porta 8791)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';
import { clubeDeTeste } from '../apoio/clube.js';

const base = (url) => url.replace('index.html', '');
const HOSTIL = 'goleiro <img src=x onerror="window.invadido=1">, nascido em 1985';

async function detalheEscapado(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  const clube = clubeDeTeste();
  clube.jogadores['101'].detalhe = HOSTIL; // Victor
  clube.jogadores['110'].detalhe = 'atacante, no clube em 2016–2017'; // Fred (esquecido: só aparece no fim)
  await page.route('**/dados/clubes/CAM.json', (rota) => rota.fulfill({ contentType: 'application/json', body: JSON.stringify(clube) }));
  await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2018`);
  await page.locator('#jogar:not([disabled])').click();
  await page.locator('#chute').fill('Victor');
  await page.locator('#chute').press('Enter');
  const vaga = page.locator('.vaga.acertou .nome').first();
  assert.equal(await vaga.locator('small.detalhe').count(), 1);
  assert.equal(await vaga.locator('small.detalhe').innerText(), HOSTIL);
  assert.equal(await page.locator('.vaga .nome img').count(), 0);
  assert.equal(await page.evaluate(() => window.invadido), undefined);
  page.once('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('#tela-fim:not([hidden])').waitFor();
  assert.equal(await page.locator('#gabarito .nome small.detalhe').first().innerText(), HOSTIL);
  assert.equal(await page.locator('#gabarito .vaga[data-id="110"] small.detalhe').first().innerText(), 'atacante, no clube em 2016–2017');
  assert.equal(await page.locator('#gabarito .vaga[data-id="102"] small.detalhe').count(), 0); // sem homônimo, sem detalhe
  assert.equal(await page.locator('#gabarito img, #esquecidos img').count(), 0);
  assert.equal(await page.evaluate(() => window.invadido), undefined);
  assert.deepEqual(erros, []);
  await contexto.close();
}

rodar('homonimos', 8791, [detalheEscapado]);
