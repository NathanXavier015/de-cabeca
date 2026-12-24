// testes/tela/fim.mjs — uso: node testes/tela/fim.mjs (porta 8783)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

const base = (url) => url.replace('index.html', '');
async function fimDeJogo(browser, url) {
  const contexto = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await contexto.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2018`);
  await page.locator('#jogar:not([disabled])').click();
  for (const n of ['Victor', 'Fred', 'Robinho', 'Elias', 'Cazares']) { await page.locator('#chute').fill(n); await page.locator('#chute').press('Enter'); }
  page.once('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('#tela-fim:not([hidden])').waitFor();
  assert.deepEqual([await page.locator('#placar-final').innerText(), await page.locator('#percentual').innerText(), await page.locator('#motivo').textContent()], ['12 / 33', '36%', 'Você desistiu']);
  assert.equal(await page.locator('#grafico-temporadas .coluna').count(), 3);
  assert.equal(await page.locator('#esquecidos li').count(), 6);
  assert.match(await page.locator('#esquecidos li').first().innerText(), /Leonardo Silva.*13\.500 min/s);
  assert.equal(await page.locator('#gabarito .vaga.errou').count(), 21);
  assert.equal(await page.locator('#gabarito .vaga.acertou').count(), 12);
  assert.equal(await page.locator('#recorde').innerText(), 'Primeiro recorde neste período.');
  const ingresso = page.locator('.ingresso');
  assert.match(await ingresso.innerText(), /Escalações[\s\S]*Atlético-MG\s+2016–2018[\s\S]*12 \/ 33[\s\S]*Acerto\s+36%\s+Tempo\s+\d:\d\d/i);
  assert.deepEqual(await ingresso.locator('.temporadas li').evaluateAll((l) => l.map((e) => [e.getAttribute('aria-label'), e.querySelectorAll('i').length, e.querySelectorAll('i.ok').length])),
    [['2016: 4 de 11', 11, 4], ['2017: 5 de 11', 11, 5], ['2018: 3 de 11', 11, 3]]);
  assert.ok(await page.evaluate(() => document.querySelector('.ingresso').getBoundingClientRect().bottom + scrollY < innerHeight), 'o resultado e os botões aparecem sem rolar');
  await page.locator('#copiar').click();
  await page.locator('#copiado', { hasText: 'Copiado' }).waitFor();
  const copiado = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copiado, /^De Cabeça · Escalações\nAtlético-MG 2016–2018 · 12\/33 \(36%\)/);
  assert.equal(await page.locator('#whatsapp').getAttribute('href'), `https://wa.me/?text=${encodeURIComponent(copiado)}`);
  await page.locator('#jogar-de-novo').click();
  await page.locator('#tela-partida:not([hidden])').waitFor();
  assert.equal(await page.locator('#placar').innerText(), '0 / 33');
  page.once('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('#trocar').click();
  await page.locator('#tela-escolha:not([hidden])').waitFor();
  assert.match(await page.locator('#recorde-escolha').innerText(), /^Seu recorde: 12\/33 em /);
  assert.deepEqual(erros, []);
  await contexto.close();
}
// Sem área de transferência: o texto aparece numa caixa selecionada; sem localStorage: o jogo segue sem recorde.
async function semCopiarNemGuardar(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('NotAllowedError')) } });
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('SecurityError'); } });
  });
  await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2018`);
  await page.locator('#jogar:not([disabled])').click();
  page.once('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('#tela-fim:not([hidden])').waitFor();
  assert.equal(await page.locator('#recorde').innerText(), '');
  await page.locator('#copiar').click();
  const caixa = page.locator('textarea.texto-copiar');
  await caixa.waitFor();
  assert.match(await caixa.inputValue(), /^De Cabeça · Escalações\nAtlético-MG 2016–2018 · 0\/33 \(0%\)/);
  assert.ok(await caixa.evaluate((el) => el === document.activeElement && el.selectionEnd - el.selectionStart === el.value.length));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
  await page.locator('#trocar').click();
  assert.equal(await page.locator('#recorde-escolha').isHidden(), true);
  assert.deepEqual(erros, []);
  await contexto.close();
}
rodar('fim', 8783, [fimDeJogo, semCopiarNemGuardar]);
