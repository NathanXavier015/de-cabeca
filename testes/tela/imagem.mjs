// testes/tela/imagem.mjs — uso: node testes/tela/imagem.mjs (porta 8784)
// Imagem de resumo: diálogo, formatos story e post, desenho no canvas e download do PNG.
// Com SALVAR_IMAGENS=<pasta>, grava resumo-story.png e resumo-post.png nessa pasta.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { abrir, abrirDetalhes, anotarImagem, rodar } from './apoio.mjs';

const base = (url) => url.replace('index.html', '');
const tamanho = (page) => page.locator('#dialogo-imagem canvas').evaluate((c) => [c.width, c.height]);
const pronto = (page) => page.locator('#baixar[href^="blob:"]').waitFor({ state: 'attached' });

async function salvar(page, nome) {
  const pasta = process.env.SALVAR_IMAGENS;
  if (!pasta) return;
  const download = page.waitForEvent('download');
  await page.locator('#baixar').click();
  await (await download).saveAs(join(pasta, nome));
}

async function imagemDoResumo(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2018`);
  await page.locator('#jogar:not([disabled])').click();
  for (const n of ['Victor', 'Fred', 'Robinho', 'Elias', 'Cazares']) { await page.locator('#chute').fill(n); await page.locator('#chute').press('Enter'); }
  page.once('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('#tela-fim:not([hidden])').waitFor();

  await page.locator('#imagem').click();
  const dialogo = page.locator('dialog#dialogo-imagem');
  await dialogo.waitFor();
  assert.equal(await dialogo.evaluate((d) => d.open), true);
  assert.equal(await page.locator('canvas').count(), 1);
  await pronto(page);
  assert.deepEqual(await tamanho(page), [1080, 1920]);
  await salvar(page, 'resumo-story.png');

  await page.locator('button[data-formato="post"]').click();
  assert.equal(await page.locator('button[data-formato="post"]').getAttribute('aria-pressed'), 'true');
  await pronto(page);
  assert.deepEqual(await tamanho(page), [1080, 1350]);
  const alfa = await page.locator('#dialogo-imagem canvas').evaluate((c) => c.getContext('2d').getImageData(540, 40, 1, 1).data[3]);
  assert.equal(alfa, 255);

  const download = page.waitForEvent('download');
  await page.locator('#baixar').click();
  const arquivo = await download;
  assert.equal(arquivo.suggestedFilename(), 'de-cabeca-escalacoes-CAM-2016-2018.png');
  if (process.env.SALVAR_IMAGENS) await arquivo.saveAs(join(process.env.SALVAR_IMAGENS, 'resumo-post.png'));

  // Sem Web Share com arquivos (Chromium de teste), o botão de compartilhar a imagem fica escondido.
  assert.equal(await page.locator('#compartilhar-imagem').isHidden(), true);
  await page.keyboard.press('Escape');
  assert.equal(await dialogo.evaluate((d) => d.open), false);
  assert.deepEqual(erros, []);
  await contexto.close();
}

// Com Web Share de arquivos: o botão aparece e manda o PNG para navigator.share.
async function compartilharImagem(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.addInitScript(() => {
    window.__compartilhado = null;
    navigator.canShare = (d) => Array.isArray(d?.files) && d.files.length > 0;
    navigator.share = async (d) => { window.__compartilhado = { nome: d.files[0].name, tipo: d.files[0].type, tamanho: d.files[0].size, texto: d.text }; };
  });
  await page.goto(`${base(url)}escalacoes/#clube=CAM&de=2016&ate=2018`);
  await page.locator('#jogar:not([disabled])').click();
  page.once('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('#tela-fim:not([hidden])').waitFor();
  await page.locator('#imagem').click();
  await pronto(page);
  const botao = page.locator('#compartilhar-imagem');
  await botao.waitFor({ state: 'visible' });
  await botao.click();
  await page.waitForFunction(() => window.__compartilhado);
  const enviado = await page.evaluate(() => window.__compartilhado);
  assert.equal(enviado.nome, 'de-cabeca-escalacoes-CAM-2016-2018.png');
  assert.equal(enviado.tipo, 'image/png');
  assert.ok(enviado.tamanho > 10_000);
  assert.match(enviado.texto, /escalacoes\/#clube=CAM&de=2016&ate=2018$/, 'o link vai junto');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
  assert.deepEqual(erros, []);
  await contexto.close();
}

// Com detalhes: as escalações com a ordem em que cada um foi lembrado e o que a pessoa tentou e não estava.
async function comDetalhes(browser, url) {
  for (const [periodo, viewport] of [['de=2016&ate=2018', { width: 390, height: 844 }], ['de=2016&ate=2016', { width: 1280, height: 900 }]]) {
    const { contexto, page, erros } = await abrir(browser, viewport);
    await anotarImagem(page);
    await page.goto(`${base(url)}escalacoes/#clube=CAM&${periodo}`);
    await page.locator('#jogar:not([disabled])').click();
    for (const n of ['Fred', 'neto berola', 'Victor']) { await page.locator('#chute').fill(n); await page.locator('#chute').press('Enter'); }
    page.once('dialog', (d) => d.accept());
    await page.locator('#desistir').click();
    const { escritos, desenhados, tamanho, arquivo } = await abrirDetalhes(page);
    assert.match(arquivo, /^de-cabeca-escalacoes-CAM-2016-201\d-detalhes\.png$/);
    assert.ok(tamanho[0] === 1080 && tamanho[1] > 800, `${tamanho}`);
    assert.match(escritos, /ATLÉTICO-MG 2016/);
    assert.match(escritos, /2016 \| \d+\/11 \| 2 \| Victor/, 'o goleiro foi o segundo');
    assert.match(escritos, /TENTEI, MAS NÃO ESTAVA \| Neto Berola/);
    assert.equal(desenhados.filter((e) => e.includes('/img/escudos/')).length, 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

rodar('imagem', 8784, [imagemDoResumo, compartilharImagem, comDetalhes]);
