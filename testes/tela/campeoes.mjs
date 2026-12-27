// testes/tela/campeoes.mjs — o 14º time (Campeões brasileiros): botão, link de desafio, campeão em cada cartão e no gabarito.
// Uso: node testes/tela/campeoes.mjs (porta 8794)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';
import { clubeDeTeste, indiceDeTeste } from '../apoio/clube.js';

const base = (url) => url.replace('index.html', '');

// As 3 temporadas do clube de teste viram 2019 e 2020 (Flamengo) e 2024 (Botafogo), só com o Brasileirão.
function campeoesDeTeste() {
  const c = clubeDeTeste();
  const anos = [[2019, 'FLA'], [2020, 'FLA'], [2024, 'COR']];
  const aviso = [{ tipo: 'jogos-descartados', texto: '12 jogos sem escalação confiável ficaram fora da conta.' }];
  c.temporadas = c.temporadas.map((t, k) => ({ ...t, ano: anos[k][0], clube: anos[k][1], avisos: k === 0 ? [] : aviso,
    competicoes: [{ liga: 'bra.1', nome: 'Brasileirão', jogos: 38, usados: 38 }] }));
  return { ...c, sigla: 'CBR', nome: 'Campeões brasileiros', ano_confiavel: 2019, nota: 'Só jogos do Brasileirão: cada ano traz o time do campeão daquele ano.' };
}

// Elemento visível e sem texto cortado (nada escondido além da largura).
async function inteiro(page, seletor, largura) {
  const el = page.locator(seletor).first();
  await el.scrollIntoViewIfNeeded();
  const m = await el.evaluate((n) => ({ sobra: n.scrollWidth - n.clientWidth, largura: n.getBoundingClientRect().width }));
  assert.ok(m.largura > 0 && m.sobra <= 0, `${seletor} cortado em ${largura}px: ${JSON.stringify(m)}`);
}

async function preparar(page) {
  const indice = indiceDeTeste();
  indice.clubes.CBR = { anos: [2019, 2020, 2024], ano_confiavel: 2019 };
  await page.route('**/dados/indice.json', (rota) => rota.fulfill({ contentType: 'application/json', body: JSON.stringify(indice) }));
  await page.route('**/dados/clubes/CBR.json', (rota) => rota.fulfill({ contentType: 'application/json', body: JSON.stringify(campeoesDeTeste()) }));
}

async function botaoNaEscolha(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await preparar(page);
  await page.goto(`${base(url)}escalacoes/`);
  const ultimo = page.locator('.clubes button.clube').last();
  assert.equal(await ultimo.getAttribute('data-sigla'), 'CBR');
  assert.equal(await ultimo.locator('.clube-nome').innerText(), 'Campeões brasileiros');
  assert.match(await ultimo.locator('img.escudo').getAttribute('src'), /campeoes\.svg$/);
  assert.equal(await ultimo.isDisabled(), false);
  // O nome inteiro cabe no botão em qualquer largura.
  for (const largura of [375, 600, 1280]) {
    await page.setViewportSize({ width: largura, height: 900 });
    await inteiro(page, '.clubes button.clube[data-sigla="CBR"] .clube-nome', largura);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await ultimo.click();
  await page.locator('#nota-clube:not([hidden])').waitFor();
  assert.match(await page.locator('#nota-clube').innerText(), /Brasileirão/);
  assert.match(page.url(), /#clube=CBR&de=2019&ate=2024$/);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function campeaoNosCartoes(browser, url) {
  for (const largura of [375, 1280]) {
    const { contexto, page, erros } = await abrir(browser, { width: largura, height: 900 });
    await preparar(page);
    await page.goto(`${base(url)}escalacoes/#clube=cbr&de=2019&ate=2024`); // sigla em minúsculas também vale
    await page.locator('#jogar:not([disabled])').click();
    assert.equal(await page.locator('.grade-temporadas .temporada').count(), 3);
    const campeao = (ano) => page.locator(`.temporada[data-ano="${ano}"] .campeao`);
    assert.equal((await campeao(2019).innerText()).trim(), 'Flamengo');
    assert.equal((await campeao(2024).innerText()).trim(), 'Corinthians');
    assert.match(await campeao(2024).locator('img').getAttribute('src'), /cor\.png$/);
    // O nome do campeão aparece inteiro, mesmo com o selo "dados parciais" no cartão.
    for (const ano of [2019, 2020, 2024]) await inteiro(page, `.temporada[data-ano="${ano}"] .campeao`, largura);
    assert.equal(await campeao(2024).locator('img').getAttribute('alt'), '');
    assert.match(await page.locator('.barra-chute img.escudo').getAttribute('src'), /campeoes\.svg$/);
    for (const ano of [2019, 2020, 2024]) {
      const m = await page.locator(`.temporada[data-ano="${ano}"] header`).evaluate((n) => ({ sobra: n.scrollWidth - n.clientWidth }));
      assert.ok(m.sobra <= 0, `cabeçalho de ${ano} cortado em ${largura}px`);
    }
    assert.match(await page.locator('.temporada[data-ano="2019"] .competicoes').innerText(), /^Brasileirão 38$/);
    // Fred está nos times de 2019 e 2020: um chute acerta os dois.
    await page.locator('#chute').fill('Fred');
    await page.locator('#chute').press('Enter');
    assert.equal(await page.locator('.temporada[data-ano="2019"] .vaga.acertou[data-id="110"]').count(), 1);
    assert.equal(await page.locator('.temporada[data-ano="2020"] .vaga.acertou[data-id="110"]').count(), 1);
    page.once('dialog', (d) => d.accept());
    await page.locator('#desistir').click();
    await page.locator('#tela-fim:not([hidden])').waitFor();
    assert.equal((await page.locator('#gabarito .temporada[data-ano="2024"] .campeao').innerText()).trim(), 'Corinthians');
    for (const ano of [2019, 2020, 2024]) await inteiro(page, `#gabarito .temporada[data-ano="${ano}"] .campeao`, largura);
    assert.match(await page.locator('.do-clube img').getAttribute('src'), /campeoes\.svg$/);
    assert.match(await page.locator('.do-clube').textContent(), /Campeões brasileiros/);
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

rodar('campeoes', 8794, [botaoNaEscolha, campeaoNosCartoes]);
