// Confere o site publicado. Uso: node ferramentas/conferir-ao-vivo.mjs https://nathanxavier015.github.io/de-cabeca/
// Verifica: a página inicial, o desafio de hoje do Companheiros, a tela de criar, o mix de hoje, um mix criado e uma partida do Escalações, sem erros no navegador.
import assert from 'node:assert/strict';
import { hojeEmBrasilia } from '../js/comum/dias.js';
import { desembaralhar } from '../js/comum/embaralho.js';
import { carregarPlaywright } from './playwright.mjs';

const entrada = process.argv[2];
if (!entrada) { console.error('Uso: node ferramentas/conferir-ao-vivo.mjs <url>'); process.exit(2); }
const raiz = entrada.endsWith('/') ? entrada : `${entrada}/`;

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

  // O mix de hoje: um acerto, um erro, a dica e o fim, com o escudo original de cada time.
  const mix = await (await fetch(`${raiz}dados/mix/dias/${hojeEmBrasilia()}.json`)).json();
  const { times } = desembaralhar(mix.d);
  await page.goto(raiz);
  await page.locator('.jogo[href="mix/"]').click();
  await page.locator('#mix img').waitFor();
  await page.locator('#busca input').fill(times[0].nome);
  await page.locator('#busca input').press('Enter');
  await page.locator('#achados .achado', { hasText: times[0].nome }).waitFor();
  await page.locator('#dica').click();
  for (let i = 0; i < 30 && !/^falta/i.test(await page.locator('#titulo').innerText()); i++) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
  }
  assert.match(await page.locator('#titulo').innerText(), new RegExp(`^Faltam? ${times.length - 1} `, 'i'));
  page.once('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('.gabarito').waitFor();
  assert.equal(await page.locator('.gabarito li').count(), times.length);
  for (let k = 0; k < times.length; k++) {
    await page.locator('.gabarito button').nth(k).click();
    await page.locator('#origem .original canvas:not([hidden])').waitFor();
    await page.locator('#origem .dlg-fechar').click();
  }

  // Um mix criado: a base e uma peça de cada um de dois clubes; o link abre a partida.
  await page.goto(`${raiz}mix/criar.html`);
  const clube = async (nome) => { await page.locator('#jogador').fill(nome); await page.locator('#jogador').press('Enter'); };
  await clube('Barcelona');
  for (const [nome, x, y] of [['Botafogo', 0.5, 0.5], ['Valencia', 0.5, 0.15]]) {
    await page.locator('#por').click();
    await clube(nome);
    await page.locator('.recorte .foto-do-quadro').waitFor();
    const quadro = await page.locator('.recorte .foto-do-quadro').boundingBox();
    await page.mouse.click(quadro.x + quadro.width * x, quadro.y + quadro.height * y);
    await page.locator('#usar').click();
    await page.locator('#com-peca').waitFor();
    if (nome === 'Botafogo') for (let i = 0; i < 12; i++) await page.keyboard.press('Shift+ArrowUp'); // a segunda peça não pode tapar a primeira
  }
  await page.locator('#codigo').filter({ hasText: /./ }).waitFor();
  await page.goto(`${raiz}mix/#desafio=${await page.locator('#codigo').textContent()}`);
  await page.locator('#mix canvas').first().waitFor();
  await clube('Botafogo');
  await page.locator('#achados .achado', { hasText: 'Botafogo' }).waitFor();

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
