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
  clube.jogadores['103'].detalhe = HOSTIL; // Leonardo Silva (primeiro esquecido do fim)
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
  assert.equal(await page.locator('#esquecidos small.detalhe').first().innerText(), HOSTIL); // Leonardo Silva, o primeiro esquecido
  assert.equal(await page.locator('#gabarito img, #esquecidos img').count(), 0);
  assert.equal(await page.evaluate(() => window.invadido), undefined);
  assert.deepEqual(erros, []);
  await contexto.close();
}

// O nome e o detalhe curto aparecem inteiros (sem reticência) em 375, 600 e 1280 px, na partida e no fim.
async function detalheInteiro(browser, url) {
  for (const largura of [375, 600, 1280]) {
    const { contexto, page, erros } = await abrir(browser, { width: largura, height: 900 });
    const clube = clubeDeTeste();
    Object.assign(clube.jogadores['112'], { nome: 'Matheus Pereira', detalhe: 'defensor, n. 2000' });
    await page.route('**/dados/clubes/CAM.json', (rota) => rota.fulfill({ contentType: 'application/json', body: JSON.stringify(clube) }));
    await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2018`);
    await page.locator('#jogar:not([disabled])').click();
    await page.locator('#chute').fill('Matheus Pereira');
    await page.locator('#chute').press('Enter');
    const inteiro = async (seletor) => {
      const el = page.locator(seletor).first();
      await el.scrollIntoViewIfNeeded();
      const m = await el.evaluate((n) => ({ sobra: n.scrollWidth - n.clientWidth, texto: n.textContent, visivel: n.getBoundingClientRect().width > 0 }));
      assert.ok(m.visivel && m.sobra <= 0, `${seletor} cortado em ${largura}px: ${JSON.stringify(m)}`);
    };
    await inteiro('.vaga.acertou .nome');
    await inteiro('.vaga.acertou .nome small.detalhe');
    assert.equal(await page.locator('.vaga.acertou .nome small.detalhe').first().evaluate((n) => getComputedStyle(n).display), 'block'); // linha própria
    assert.equal(await page.locator('.vaga.acertou .nome').first().evaluate((n) => n.textContent), 'Matheus Pereira defensor, n. 2000'); // com espaço entre os dois
    assert.equal(await page.locator('.vaga.acertou .nome').first().evaluate((n) => n.firstChild.textContent), 'Matheus Pereira');
    page.once('dialog', (d) => d.accept());
    await page.locator('#desistir').click();
    await page.locator('#tela-fim:not([hidden])').waitFor();
    await inteiro('#gabarito .vaga[data-id="112"] .nome');
    await inteiro('#gabarito .vaga[data-id="112"] .nome small.detalhe');
    assert.equal(await page.locator('#gabarito .vaga[data-id="112"] .nome').evaluate((n) => n.textContent), 'Matheus Pereira defensor, n. 2000');
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

rodar('homonimos', 8791, [detalheEscapado, detalheInteiro]);
