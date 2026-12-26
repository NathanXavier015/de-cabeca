// testes/tela/escolha.mjs — uso: node testes/tela/escolha.mjs (porta 8781)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

const semRuidoDeRede = (erros) => erros.filter((e) => !e.includes('Failed to load resource'));
const base = (url) => url.replace('index.html', '');

async function escolher(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(`${base(url)}escalacoes/`);
  assert.equal(await page.locator('button.clube').count(), 14); // 13 clubes e os campeões brasileiros
  assert.equal(await page.locator('button.clube:not([disabled])').count(), 1);
  assert.equal(await page.locator('#jogar').isDisabled(), true);
  assert.equal(await page.locator('#atualizado').innerText(), '15/12/2026');
  await page.locator('#conferido:not([hidden])').waitFor();
  assert.equal(await page.locator('#conferido').innerText(), ' · conferido em 16/12/2026');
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
  // atalho "Mais confiável": selects, contagem de nomes distintos e # (ação do jogador)
  await page.locator('#atalhos .chip', { hasText: 'Mais confiável · 2017–2018' }).click();
  assert.deepEqual([await page.locator('#de').inputValue(), await page.locator('#ate').inputValue()], ['2017', '2018']);
  assert.equal(await page.locator('#atalhos .chip[aria-pressed="true"]').innerText(), 'Mais confiável · 2017–2018');
  assert.deepEqual([await page.locator('#r-temporadas').innerText(), await page.locator('#r-nomes').innerText(), await page.locator('#r-tempo').innerText()], ['2', '16', '1:30']);
  assert.equal(await page.locator('#aviso-periodo').isHidden(), true);
  assert.equal(new URL(page.url()).hash, '#clube=CAM&de=2017&ate=2018');
  // uma temporada só, parcial: aviso no singular
  await page.locator('#ate').selectOption('2016');
  assert.equal(await page.locator('#de').inputValue(), '2016');
  assert.match(await page.locator('#aviso-periodo').innerText(), /A temporada escolhida tem dados parciais: nela, o time/);
  assert.equal(await page.locator('#resumo-escolha').innerText(), '1 temporada · 0:45');
  assert.equal(await page.locator('#atalhos .chip[aria-pressed="true"]').count(), 0);
  assert.deepEqual(erros, []);
  await contexto.close();
}

// Índice real tem lacunas (ex.: CAM sem 2010–11): ano que não existe vira ano que existe, e o jogo nunca começa vazio.
async function anoInexistente(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  const comLacuna = { atualizado_em: '2026-12-15', clubes: { CAM: { anos: [2016, 2018], ano_confiavel: 2017 } } };
  await page.route('**/dados/indice.json', (r) => r.fulfill({ json: comLacuna }));
  await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2017&ate=2017`);
  await page.locator('button.clube[data-sigla="CAM"][aria-pressed="true"]').waitFor();
  assert.deepEqual([await page.locator('#de').inputValue(), await page.locator('#ate').inputValue()], ['2016', '2018']);
  assert.equal(await page.locator('#jogar').isDisabled(), false);
  await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2010&ate=2011`);
  await page.reload();
  await page.locator('button.clube[data-sigla="CAM"][aria-pressed="true"]').waitFor();
  assert.deepEqual([await page.locator('#de').inputValue(), await page.locator('#ate').inputValue()], ['2016', '2016']);
  assert.match(await page.locator('#resumo-escolha').innerText(), /^1 temporada · 0:45$/);
  assert.equal(await page.locator('#jogar').isDisabled(), false);
  assert.deepEqual(erros, []);
  await contexto.close();
}

// Rodapé sem ultima-execucao.json: nada quebra e "conferido em" não aparece.
async function semConferencia(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/dados/ultima-execucao.json', (r) => r.fulfill({ status: 404, body: 'não encontrado' }));
  await page.goto(`${base(url)}escalacoes/#clube=CAM`);
  await page.locator('#de').waitFor();
  assert.equal(await page.locator('#atualizado').innerText(), '15/12/2026');
  assert.equal(await page.locator('#conferido').isHidden(), true);
  assert.deepEqual(semRuidoDeRede(erros), []);
  await contexto.close();
}

// Link colado com a página já aberta (muda só o #): reaplica o desafio; durante a partida não interrompe.
async function hashMuda(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2016`);
  await page.locator('#de').waitFor();
  assert.deepEqual([await page.locator('#de').inputValue(), await page.locator('#ate').inputValue()], ['2016', '2016']);
  await page.evaluate(() => { location.hash = '#clube=CAM&de=2017&ate=2018'; });
  await page.waitForFunction(() => document.getElementById('de').value === '2017');
  assert.equal(await page.locator('#ate').inputValue(), '2018');
  await page.locator('#jogar').click();
  await page.locator('#tela-partida:not([hidden])').waitFor();
  await page.evaluate(() => { location.hash = '#clube=CAM&de=2016&ate=2016'; });
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#tela-partida').isHidden(), false);
  assert.equal(await page.locator('.temporada').count(), 2);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function siglaInexistente(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  const pedidos = [];
  page.on('request', (r) => pedidos.push(new URL(r.url()).pathname));
  await page.goto(`${base(url)}escalacoes/#clube=XYZ&de=2016`);
  await page.waitForLoadState('networkidle');
  assert.equal(await page.locator('button.clube[aria-pressed="true"]').count(), 0);
  assert.deepEqual(pedidos.filter((p) => p.startsWith('/dados/clubes/')), []);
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

rodar('escolha', 8781, [escolher, linkCompartilhado, anoInexistente, semConferencia, hashMuda, siglaInexistente, falhaDeDados, celular]);
