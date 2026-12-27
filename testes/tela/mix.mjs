// testes/tela/mix.mjs — uso: node testes/tela/mix.mjs (porta 8792)
import assert from 'node:assert/strict';
import { diaDeTeste } from '../apoio/mix.js';
import { abrir, abrirDetalhes, anotarImagem, rodar } from './apoio.mjs';

const CELULAR = { width: 390, height: 844 };
const COMPUTADOR = { width: 1280, height: 900 };
const HOJE = '2027-01-05T15:00:00Z';
const pagina = (url, hash = '') => `${url.replace('index.html', '')}mix/${hash}`;

async function entrar(browser, url, { viewport = COMPUTADOR, hora = HOJE, hash = '', guardado, opcoes, antes } = {}) {
  const aberto = await abrir(browser, viewport, opcoes);
  aberto.page.setDefaultTimeout(6000);
  await aberto.page.clock.install({ time: new Date(hora) });
  if (guardado) await aberto.page.addInitScript((v) => { if (!localStorage.getItem('decabeca:mix')) localStorage.setItem('decabeca:mix', v); }, JSON.stringify(guardado));
  await antes?.(aberto.page);
  await aberto.page.goto(pagina(url, hash));
  await aberto.page.locator('#titulo, #erro-dados:not([hidden])').first().waitFor();
  return aberto;
}
const texto = (page, seletor) => page.locator(seletor).innerText();
const chutar = async (page, nome) => { await page.locator('#jogador').fill(nome); await page.locator('#jogador').press('Enter'); };
const recado = (page, esperado) => page.waitForFunction((t) => document.querySelector('#recado').innerText === t, esperado, { timeout: 3000 })
  .catch(async () => assert.equal(await texto(page, '#recado'), esperado));
const semRolagemLateral = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rolagem lateral');
/** Toca no mix, em frações da largura e da altura. */
async function tocarNoMix(page, x, y) {
  const img = page.locator('#mix img');
  await img.scrollIntoViewIfNeeded();
  const c = await img.boundingBox();
  await page.mouse.click(c.x + c.width * x, c.y + c.height * y);
}
const aceso = (page) => page.locator('#mix canvas').isVisible();
const anel = (page) => page.locator('#mix .anel').isVisible();
const vagos = (page) => page.locator('.vago').count();
const erros = (page) => page.locator('.vidas i.foi').count();
const CLUBES = 'Q101+Q102+Q103+Q105';
const registro = (o = {}) => ({ mix: CLUBES, chutes: ['Q102', 'Q113'], dica: null, desistiu: false, resultado: null, noDia: true, ...o });

async function jogarComDica(browser, url) {
  for (const viewport of [CELULAR, COMPUTADOR]) {
    const { contexto, page, erros: doConsole } = await entrar(browser, url, { viewport });
    assert.match(await texto(page, '.olho'), /5 de janeiro de 2027 · nº 7/i);
    assert.equal(await texto(page, 'h1'), 'QUAIS TIMES ESTÃO AQUI?');
    assert.equal(await page.locator('#mix img').getAttribute('alt'), 'Escudo misturado');
    assert.equal(await vagos(page), 0);
    assert.ok(!/\b4\b|quatro/i.test(await texto(page, '#tela')), 'nada entrega o total');
    await chutar(page, 'porto');
    await recado(page, 'Boa! E ainda tem mais.');
    assert.equal(await aceso(page), true);
    assert.deepEqual(await page.locator('.achado').allInnerTexts().then((l) => l.map((t) => t.trim())), ['Porto']);
    await page.clock.runFor(2500);
    assert.equal(await aceso(page), false, 'apaga sozinho');
    await page.locator('.achado').click();
    assert.equal(await aceso(page), true, 'tocar no achado acende de novo');
    await page.clock.runFor(2500);
    await chutar(page, 'benfica');
    await recado(page, 'Benfica não está aqui. 1º erro de 6.');
    assert.equal(await erros(page), 1);
    await chutar(page, 'benfica');
    await recado(page, 'Benfica você já chutou.');
    await chutar(page, 'atlético');
    await recado(page, 'Mais de um time com esse nome. Escolha na lista.');
    assert.equal(await page.locator('[role="option"]').count(), 2);
    await page.keyboard.press('Escape');
    await chutar(page, 'fulano');
    await recado(page, 'Não achei “fulano”. Confira o nome e escolha na lista.');
    assert.equal(await erros(page), 1, 'nada disso é erro');
    await page.locator('#jogador').fill('');
    assert.ok(!/\b4\b|quatro/i.test(await texto(page, '#tela')), 'continua sem entregar o total');
    await semRolagemLateral(page);

    await page.locator('#dica').click();
    assert.equal(await texto(page, 'h1'), 'TOQUE EM UMA PEÇA');
    assert.equal(await page.locator('.intro').isVisible(), false);
    assert.equal(await page.locator('#acender').isDisabled(), true);
    await tocarNoMix(page, 0.5, 0.5);
    assert.deepEqual([await anel(page), await aceso(page)], [true, false], 'marca, mas não acende');
    await tocarNoMix(page, 0.17, 0.17);
    await page.locator('#acender').click();
    await recado(page, 'Essa peça você já achou: Porto. Escolha outra.');
    assert.equal(await vagos(page), 0, 'não gastou');
    await tocarNoMix(page, 0.5, 0.5);
    await page.locator('#acender').click();
    assert.equal(await texto(page, 'h1'), 'FALTAM 3 TIMES');
    await recado(page, 'As peças acesas são do mesmo time.');
    assert.equal(await texto(page, '.intro'), 'As casas vazias são os que faltam. Digite um de cada vez: no 6º erro, acaba.');
    assert.deepEqual([await vagos(page), await aceso(page)], [3, true]);
    await semRolagemLateral(page);
    await page.clock.runFor(5000);
    assert.equal(await aceso(page), true, 'a dica não apaga sozinha');
    await page.reload();
    assert.equal(await texto(page, 'h1'), 'FALTAM 3 TIMES', 'recarregar não devolve a dica');
    assert.deepEqual([await vagos(page), await aceso(page), await texto(page, '#dica')], [3, true, 'Ver o mix inteiro']);
    await page.locator('#dica').click();
    assert.deepEqual([await aceso(page), await texto(page, '#dica')], [false, 'Ver a dica']);
    await chutar(page, 'real madrid');
    assert.equal(await texto(page, 'h1'), 'FALTAM 2 TIMES');
    await page.clock.runFor(2500);
    await chutar(page, 'manchester');
    assert.equal(await texto(page, 'h1'), 'FALTA 1 TIME');
    assert.deepEqual(doConsole, []);
    await contexto.close();
  }
}

async function guardarADica(browser, url) {
  const { contexto, page, erros: doConsole } = await entrar(browser, url, { viewport: CELULAR });
  await page.locator('#dica').click();
  await tocarNoMix(page, 0.005, 0.005);
  assert.equal(await anel(page), true, 'na borda, vale a peça mais próxima');
  await page.locator('#guardar').click();
  assert.equal(await texto(page, 'h1'), 'QUAIS TIMES ESTÃO AQUI?');
  assert.deepEqual([await anel(page), await vagos(page), await texto(page, '#dica')], [false, 0, 'Usar a dica']);
  await page.locator('#dica').click();
  await page.keyboard.press('Escape');
  assert.equal(await texto(page, 'h1'), 'QUAIS TIMES ESTÃO AQUI?', 'Esc também volta');
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

/** Peça vazada: o toque no buraco dela marca a peça, e não o fundo que aparece no meio. */
async function toqueNoBuraco(browser, url) {
  const { gradeDeTeste } = await import('../apoio/mix.js');
  const { desembaralhar, embaralhar } = await import('../../js/comum/embaralho.js');
  const dia = diaDeTeste('2027-01-05');
  dia.d = embaralhar({ ...desembaralhar(dia.d), grade: gradeDeTeste([[2, 10, 30, 10, 30], [3, 80, 100, 80, 82], [3, 80, 100, 88, 90], [3, 80, 82, 80, 90], [4, 140, 170, 140, 170]]) });
  const { contexto, page } = await entrar(browser, url, { viewport: CELULAR, antes: (p) => p.route('**/dias/2027-01-05.json', (r) => r.fulfill({ json: dia })) });
  await page.locator('#dica').click();
  await tocarNoMix(page, 90 / 180, 85 / 180);
  await page.locator('#acender').click();
  await chutar(page, 'real madrid');
  assert.equal(await page.locator('#dica').isVisible(), false, 'a dica era o Real Madrid, a peça vazada');
  await contexto.close();
}

/** Longe de tudo: sem anel. O mix de teste ocupa quase o quadro inteiro, então aqui sobra só a peça do meio. */
async function toqueNoVazio(browser, url) {
  const { gradeDeTeste } = await import('../apoio/mix.js');
  const { desembaralhar, embaralhar } = await import('../../js/comum/embaralho.js');
  const dia = diaDeTeste('2027-01-05');
  dia.d = embaralhar({ ...desembaralhar(dia.d), grade: gradeDeTeste([[1, 70, 80, 70, 110], [3, 80, 110, 70, 110]], 0) });
  const { contexto, page } = await entrar(browser, url, { viewport: CELULAR, antes: (p) => p.route('**/dias/2027-01-05.json', (r) => r.fulfill({ json: dia })) });
  await page.locator('#dica').click();
  await tocarNoMix(page, 0.1, 0.1);
  assert.deepEqual([await anel(page), await page.locator('#acender').isDisabled()], [false, true]);
  await recado(page, 'Toque em cima do escudo.');
  await tocarNoMix(page, 0.65, 0.5);
  assert.equal(await anel(page), true, 'a 7 pontos da peça ainda vale');
  await contexto.close();
}

async function dicaPeloTeclado(browser, url) {
  const { contexto, page, erros: doConsole } = await entrar(browser, url);
  await page.locator('#dica').focus();
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#mix button').evaluate((e) => e === document.activeElement), 'o foco vai para o mix');
  await page.keyboard.press('ArrowRight');
  await recado(page, 'Peça no alto, à esquerda. Enter acende.');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await recado(page, 'Peça no alto, à direita. Enter acende.');
  await page.keyboard.press('Enter');
  assert.equal(await texto(page, 'h1'), 'FALTAM 4 TIMES');
  assert.equal(await aceso(page), true);
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

async function ampliar(browser, url) {
  for (const viewport of [CELULAR, COMPUTADOR]) {
    const { contexto, page } = await entrar(browser, url, { viewport });
    await tocarNoMix(page, 0.5, 0.5);
    const janela = page.locator('dialog.ampliado');
    assert.equal(await janela.isVisible(), true);
    const [grande, pequeno] = [await janela.locator('img').boundingBox(), await page.locator('#mix img').boundingBox()];
    assert.ok(grande.width > pequeno.width * 1.3, `ampliado: ${grande.width} x ${pequeno.width}`);
    await semRolagemLateral(page);
    await janela.getByRole('button', { name: 'Fechar' }).click();
    assert.equal(await janela.isVisible(), false);
    await contexto.close();
  }
}

async function selecoes(browser, url) {
  const { contexto, page, erros: doConsole } = await entrar(browser, url, { viewport: CELULAR, hash: '#dia=2027-01-03' });
  assert.equal(await texto(page, 'h1'), 'QUAIS SELEÇÕES ESTÃO AQUI?');
  await chutar(page, 'porto');
  await recado(page, 'Não achei “porto”. Confira o nome e escolha na lista.');
  await chutar(page, 'argentina');
  await recado(page, 'Argentina não está aqui. 1º erro de 6.');
  await chutar(page, 'mexico');
  await recado(page, 'Boa! E ainda tem mais.');
  await page.locator('#dica').click();
  await tocarNoMix(page, 0.5, 0.5);
  await page.locator('#acender').click();
  assert.equal(await texto(page, 'h1'), 'FALTAM 3 SELEÇÕES');
  await recado(page, 'As peças acesas são da mesma seleção.');
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

async function imagemQueNaoVem(browser, url) {
  let falhar = true;
  const { contexto, page } = await entrar(browser, url, { viewport: CELULAR, antes: (p) => p.route('**/img/mix/dias/*', (r) => (falhar ? r.fulfill({ status: 404, body: '' }) : r.continue())) });
  assert.match(await texto(page, '#erro-dados'), /Não foi possível carregar o mix/);
  assert.equal(await page.locator('#titulo').count(), 0, 'nada de jogo vazio');
  falhar = false;
  await page.locator('#erro-dados').getByRole('button', { name: 'Tentar de novo' }).click();
  await page.locator('#titulo').waitFor();
  assert.equal(await page.locator('#erro-dados').isVisible(), false);
  await contexto.close();
}

async function dadosQueNaoVem(browser, url) {
  let falhar = true;
  const { contexto, page } = await entrar(browser, url, { viewport: CELULAR, antes: (p) => p.route('**/dados/mix/times.json', (r) => (falhar ? r.fulfill({ status: 500, body: '' }) : r.continue())) });
  falhar = false;
  await page.locator('#erro-dados').getByRole('button', { name: 'Tentar de novo' }).click();
  await page.locator('#titulo').waitFor();
  await contexto.close();
}

async function celularEstreito(browser, url) {
  const { contexto, page, erros: doConsole } = await entrar(browser, url, { viewport: { width: 320, height: 640 } });
  await semRolagemLateral(page);
  await chutar(page, 'manchester');
  await page.locator('#dica').click();
  await semRolagemLateral(page);
  await tocarNoMix(page, 0.5, 0.5);
  await page.locator('#acender').click();
  await semRolagemLateral(page);
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

async function temaEscuro(browser, url) {
  const { contexto, page } = await entrar(browser, url, { opcoes: { colorScheme: 'dark' } });
  const cor = await page.locator('#mix .mix').evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.ok(cor.match(/\d+/g).slice(0, 3).every((c) => Number(c) > 240), `fundo claro atrás do mix: ${cor}`);
  await contexto.close();
}

async function semArmazenamento(browser, url) {
  const { contexto, page, erros: doConsole } = await entrar(browser, url, {
    antes: (p) => p.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado'); } })),
  });
  await chutar(page, 'porto');
  await recado(page, 'Boa! E ainda tem mais.');
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

async function viradaDoDia(browser, url) {
  const { contexto, page, erros: doConsole } = await entrar(browser, url, { hora: '2027-01-06T02:58:00Z' });
  await chutar(page, 'porto');
  assert.equal(await page.locator('#aviso-novo').isVisible(), false);
  await page.clock.runFor(4 * 60000);
  assert.match(await texto(page, '#aviso-novo'), /Chegou o mix novo\./);
  assert.equal(await page.locator('.achado').count(), 1, 'a partida continua');
  await page.locator('#ir-novo').click();
  await page.locator('.olho').filter({ hasText: /nº 8/i }).waitFor();
  assert.equal(await page.locator('.achado').count(), 0);
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

async function filaVazia(browser, url) {
  const acabou = { achados: 4, total: 4, erros: 0, dica: false, completo: true, desistiu: false };
  const guardado = { '2027-01-06': registro({ chutes: ['Q101', 'Q102', 'Q103', 'Q105'], resultado: acabou }) };
  const { contexto, page, erros: doConsole } = await entrar(browser, url, { hora: '2027-01-09T15:00:00Z', guardado });
  assert.equal(await texto(page, 'h1'), 'HOJE NÃO HÁ MIX NOVO');
  await page.locator('#tela .btn.primary').click();
  await page.locator('.olho').filter({ hasText: /5 de janeiro de 2027/i }).waitFor();
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

const resultado = (o = {}) => ({ achados: 1, total: 4, erros: 6, dica: false, completo: false, desistiu: false, ...o });
const casas = (page) => page.locator('.ingresso .casa[data-tipo="acerto"]').count();

async function perder(browser, url) {
  for (const viewport of [CELULAR, COMPUTADOR]) {
    const { contexto, page, erros: doConsole } = await entrar(browser, url, { viewport, opcoes: { permissions: ['clipboard-read', 'clipboard-write'] } });
    const pedidos = [];
    page.on('request', (r) => pedidos.push(r.url()));
    for (const t of ['porto', 'benfica', 'santos', 'milan', 'ajax', 'boca']) await chutar(page, t);
    assert.equal(await page.locator('#jogador').count(), 1, 'cinco erros ainda não encerram');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000)); // com o computador ocupado, o relógio passava do primeiro time
    await chutar(page, 'galo');
    assert.equal(await texto(page, 'h1'), 'VOCÊ ACHOU 1 DE 4');
    assert.equal(await texto(page, '#legenda'), 'Manchester United', 'os que faltaram acendem um a um');
    assert.equal(await aceso(page), true);
    await page.clock.runFor(950);
    assert.equal(await texto(page, '#legenda'), 'Real Madrid');
    await page.clock.resume();
    await page.getByRole('button', { name: 'Pular' }).click();
    assert.equal(await texto(page, '#legenda'), 'Toque em um time ou em uma peça para ver de onde veio.');
    assert.equal(await aceso(page), false);
    const linhas = (await page.locator('.gabarito button').allInnerTexts()).map((t) => t.split('\n').map((x) => x.trim()).filter(Boolean).join(' | '));
    assert.deepEqual(linhas, ['Manchester United | a base | Faltou', 'Porto | os dois dragões | Achou', 'Real Madrid | a coroa | Faltou', 'São Paulo | as letras | Faltou']);
    await semRolagemLateral(page);

    assert.equal(pedidos.filter((u) => u.includes('/img/mix/escudos/Q102')).length, 0, 'escudo grande só depois do toque');
    await page.locator('.gabarito button', { hasText: 'Porto' }).click();
    await page.locator('#origem canvas').nth(1).waitFor();
    assert.deepEqual([await texto(page, '#origem h2'), await texto(page, '#origem .olho')], ['PORTO', 'OS DOIS DRAGÕES']);
    assert.equal(await page.locator('#origem canvas:visible').count(), 2);
    await semRolagemLateral(page);
    await page.locator('#origem').getByRole('button', { name: 'Escudo inteiro' }).click();
    assert.equal(await page.locator('#origem canvas:visible').count(), 1);
    await page.locator('#origem').getByRole('button', { name: 'Só a parte usada' }).click();
    assert.equal(await page.locator('#origem canvas:visible').count(), 2);
    await page.locator('#origem').getByRole('button', { name: 'Próximo' }).click();
    assert.equal(await texto(page, '#origem h2'), 'REAL MADRID');
    await page.locator('#origem').getByRole('button', { name: 'Anterior' }).click();
    assert.equal(await texto(page, '#origem h2'), 'PORTO');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#origem').isVisible(), false);
    await tocarNoMix(page, 0.5, 0.78);
    assert.equal(await texto(page, '#origem h2'), 'SÃO PAULO', 'tocar na peça também abre');
    await page.keyboard.press('Escape');

    assert.match(await texto(page, '.ingresso'), /Mix de escudos[\s\S]*5 de janeiro de 2027[\s\S]*6 erros[\s\S]*Mix\s+nº 7\s+Dica\s+Não\s+Sequência\s+1/i);
    assert.ok(!/ 4\b|de 4/.test(await texto(page, '.ingresso')), 'o ingresso não traz o total');
    assert.equal(await casas(page), 3);
    assert.deepEqual(await page.locator('.numeros dd').allInnerTexts(), ['1', '1', '0', '0', '25%']);
    await page.locator('#copiar').click();
    await page.locator('#copiado').filter({ hasText: 'Copiado' }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'De Cabeça · Mix de escudos nº 7\n🟩🟩🟩⬜⬜⬜⬜⬜⬜⬜ 6 erros, sem dica\nhttps://nathanxavier015.github.io/de-cabeca/mix/#dia=2027-01-05');
    await page.reload();
    await page.locator('.gabarito').waitFor();
    assert.equal(await aceso(page), false, 'reabrir não anima');
    assert.equal(await page.getByRole('button', { name: 'Pular' }).isVisible(), false);
    await page.locator('.ligacoes a').first().click();
    await page.locator('.olho').filter({ hasText: /nº 6/i }).waitFor();
    assert.deepEqual(doConsole, []);
    await contexto.close();
  }
}

async function completar(browser, url) {
  const { contexto, page, erros: doConsole } = await entrar(browser, url, { viewport: CELULAR });
  for (const t of ['porto', 'manchester', 'real madrid', 'são paulo']) await chutar(page, t);
  assert.equal(await texto(page, 'h1'), 'VOCÊ ACHOU TODOS!');
  assert.equal(await aceso(page), true, 'festa: as peças acendem em sequência');
  await page.clock.runFor(1500);
  assert.equal(await aceso(page), false);
  assert.match(await texto(page, '.ingresso'), /Completei o mix/i);
  assert.equal(await casas(page), 10);
  assert.deepEqual(await page.locator('.numeros dd').allInnerTexts(), ['1', '1', '1', '1', '100%']);
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

async function desistir(browser, url) {
  const { contexto, page, erros: doConsole } = await entrar(browser, url, { viewport: CELULAR, opcoes: { reducedMotion: 'reduce' } });
  page.once('dialog', (d) => d.dismiss());
  await page.locator('#desistir').click();
  assert.equal(await page.locator('#jogador').count(), 1, 'cancelar não desiste');
  page.once('dialog', (d) => { assert.equal(d.message(), 'Desistir e ver os times?'); d.accept(); });
  await page.locator('#desistir').click();
  assert.equal(await texto(page, 'h1'), 'VOCÊ ACHOU 0 DE 4');
  assert.equal(await aceso(page), false, 'com menos movimento, vai direto');
  assert.equal(await page.locator('.numeros dd').first().innerText(), '0', 'desistir sem tentar não conta na sequência');
  await page.route('**/img/mix/escudos/*', (r) => r.abort());
  await page.locator('.gabarito button').first().click();
  await page.locator('#origem', { hasText: 'Não foi possível abrir o escudo original.' }).waitFor();
  assert.equal(doConsole.filter((e) => !/ERR_FAILED/.test(e)).length, 0);
  await contexto.close();
}

async function gabaritoCorrigido(browser, url) {
  const terminou = { '2027-01-05': registro({ mix: 'Q101+Q102+Q99', chutes: ['Q102', 'Q99'], resultado: resultado({ achados: 2, total: 3 }) }) };
  const a = await entrar(browser, url, { guardado: terminou });
  assert.equal(await texto(a.page, '#trocado'), 'Este gabarito foi corrigido depois que você jogou. Seu resultado continua valendo.');
  assert.equal(await texto(a.page, 'h1'), 'VOCÊ ACHOU 2 DE 3');
  assert.equal(await a.page.locator('.gabarito button').count(), 4, 'o gabarito é o novo');
  assert.equal(await a.page.locator('#detalhes').count(), 0, 'os chutes eram para outro gabarito: não há detalhes para mostrar');
  await a.contexto.close();
  const noMeio = { '2027-01-05': registro({ mix: 'Q101+Q102+Q99', chutes: ['Q99', 'Q103'], dica: 'Q99' }) };
  const b = await entrar(browser, url, { guardado: noMeio });
  assert.deepEqual([await b.page.locator('.achado').allInnerTexts().then((l) => l.map((t) => t.trim())), await erros(b.page), await texto(b.page, '#dica')], [['Real Madrid'], 1, 'Usar a dica'], 'quem estava no meio tem os chutes recontados');
  await b.contexto.close();
}

async function anteriores(browser, url) {
  const guardado = {
    '2027-01-04': registro({ resultado: resultado({ achados: 4, erros: 0, completo: true }) }),
    '2027-01-03': registro({ resultado: resultado() }), '2027-01-02': registro(),
  };
  const { contexto, page, erros: doConsole } = await entrar(browser, url, { viewport: CELULAR, hash: '#anteriores', guardado });
  const linhas = await page.locator('.dias li').allInnerTexts();
  assert.deepEqual(linhas.map((l) => l.split(/\s*\n\s*/).filter(Boolean).join(' | ')), [
    'Nº 6 | 4 de janeiro de 2027 | Completou', 'Nº 5 | 3 de janeiro de 2027 | Achou 1 de 4', 'Nº 4 | 2 de janeiro de 2027 | Começou',
    'Nº 3 | 1º de janeiro de 2027 | Não jogou', 'Nº 2 | 31 de dezembro de 2026 | Não jogou', 'Nº 1 | 30 de dezembro de 2026 | Não jogou',
  ]);
  await semRolagemLateral(page);
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

async function imagemDoResultado(browser, url) {
  const guardado = { '2027-01-05': registro({ resultado: resultado() }) };
  const { contexto, page, erros: doConsole } = await entrar(browser, url, {
    viewport: CELULAR, guardado,
    antes: (p) => p.addInitScript(() => {
      window.escritos = [];
      const original = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function anotar(t, ...resto) { window.escritos.push(String(t)); return original.call(this, t, ...resto); };
    }),
  });
  await page.locator('#imagem').click();
  const pronto = () => page.locator('#baixar[href^="blob:"]').waitFor({ state: 'attached' });
  const tamanho = () => page.locator('#dialogo-imagem canvas').evaluate((c) => [c.width, c.height]);
  await pronto();
  assert.deepEqual(await tamanho(), [1080, 1920]);
  await page.locator('[data-formato="post"]').click();
  await pronto();
  assert.deepEqual(await tamanho(), [1080, 1350]);
  assert.equal(await page.locator('#baixar').getAttribute('download'), 'de-cabeca-mix-7.png');
  const escritos = await page.evaluate(() => window.escritos.join(' | '));
  assert.match(escritos, /6 ERROS/);
  assert.ok(!/Porto|Manchester|Madrid|Paulo|\b4\b/i.test(escritos.replaceAll('5 de janeiro de 2027', '')), `entrega algo: ${escritos}`);
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

/** Com detalhes: os chutes na ordem, a dica na hora em que foi pedida e quem faltou. */
async function comDetalhes(browser, url) {
  const { contexto, page, erros: doConsole } = await entrar(browser, url, { viewport: CELULAR, antes: anotarImagem });
  await chutar(page, 'porto');
  await chutar(page, 'benfica');
  page.on('dialog', (d) => d.accept());
  await page.locator('#desistir').click();
  await page.locator('#detalhes').waitFor();
  const { escritos, tamanho, arquivo } = await abrirDetalhes(page);
  assert.equal(arquivo, 'de-cabeca-mix-7-detalhes.png');
  assert.ok(tamanho[0] === 1080 && tamanho[1] > 1100, `${tamanho}`);
  assert.match(escritos, /ACHEI 1 DE 4 \| 1 erro, sem dica, e desisti \| MEUS CHUTES \| 1 \| Porto .*\| 2 \| Benfica \| FALTARAM \|/);
  await semRolagemLateral(page);
  await page.keyboard.press('Escape');

  // Recarregar mostra o mesmo; com a dica no meio, ela tem lugar.
  await page.evaluate(() => {
    const g = JSON.parse(localStorage.getItem('decabeca:mix'));
    const r = g['2027-01-05'];
    g['2027-01-05'] = { ...r, dica: 'Q101', dicaApos: 1, resultado: { ...r.resultado, dica: true } };
    localStorage.setItem('decabeca:mix', JSON.stringify(g));
  });
  await page.reload();
  await page.locator('#detalhes').waitFor();
  assert.match((await abrirDetalhes(page)).escritos, /1 \| Porto .*\| Pedi a dica: faltavam 3\. Peça acesa: [^|]+\| 2 \| Benfica/);
  assert.deepEqual(doConsole, []);
  await contexto.close();
}

/** Uma peça branca acesa (as estrelas do Cruzeiro, o I da Inter) tem que aparecer no fundo claro. */
async function pecaBrancaApareceAcesa(browser, url) {
  const { contexto, page } = await entrar(browser, url);
  await page.evaluate(async () => {
    const { montarQuadro } = await import(new URL('../js/mix/ui-mix.js', location.href).href);
    const c = Object.assign(document.createElement('canvas'), { width: 200, height: 200 });
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0a4fa0'; ctx.fillRect(0, 0, 200, 200);
    ctx.fillStyle = '#fff'; ctx.fillRect(70, 70, 60, 60);
    const imagem = Object.assign(new Image(), { src: c.toDataURL() });
    await imagem.decode();
    const valores = Uint8Array.from({ length: 400 }, (_, p) => (p % 20 >= 7 && p % 20 < 13 && p >= 140 && p < 260 ? 2 : 1));
    const caixa = Object.assign(document.createElement('div'), { id: 'prova' });
    caixa.style.cssText = 'position:fixed;inset:0 auto auto 0;z-index:99;width:200px;height:200px;background:#FBFCFA';
    const raiz = document.createElement('div');
    caixa.append(raiz); document.body.append(caixa);
    montarQuadro(raiz, { imagem, valores, l: 20, a: 20, texto: 'prova' }).acender([2]);
  });
  await page.waitForTimeout(400); // o escurecer do fundo
  const foto = await page.locator('#prova').screenshot();
  const linha = await page.evaluate(async (url) => {
    const img = Object.assign(new Image(), { src: url }); await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    const y = Math.floor(img.height / 2);
    return Array.from({ length: 30 }, (_, i) => { const [r, g, b] = ctx.getImageData(Math.round((50 + i) * img.width / 200), y, 1, 1).data; return Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b); });
  }, `data:image/png;base64,${foto.toString('base64')}`);
  assert.ok(linha.at(-1) > 240, `a peça continua branca: ${linha}`);
  assert.ok(Math.min(...linha) < 140, `falta um contorno em volta da peça branca: ${linha}`);
  await contexto.close();
}

rodar('mix', 8792, [toqueNoBuraco, perder, completar, desistir, gabaritoCorrigido, anteriores, imagemDoResultado, comDetalhes,
  jogarComDica, guardarADica, toqueNoVazio, dicaPeloTeclado, ampliar, selecoes, imagemQueNaoVem, dadosQueNaoVem, celularEstreito, temaEscuro, semArmazenamento, viradaDoDia, filaVazia, pecaBrancaApareceAcesa]);
