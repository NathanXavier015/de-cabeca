// testes/tela/companheiros.mjs — uso: node testes/tela/companheiros.mjs (porta 8787)
import assert from 'node:assert/strict';
import { embaralhar } from '../../js/comum/embaralho.js';
import { desafioDeTeste } from '../apoio/companheiros.js';
import { abrir, abrirDetalhes, anotarImagem, rodar } from './apoio.mjs';

const CELULAR = { width: 390, height: 844 };
const COMPUTADOR = { width: 1280, height: 900 };
const HOJE = '2027-01-05T15:00:00Z';
const pagina = (url, hash = '') => `${url.replace('index.html', '')}companheiros/${hash}`;

async function entrar(browser, url, { viewport = COMPUTADOR, hora = HOJE, hash = '', guardado, opcoes } = {}) {
  const aberto = await abrir(browser, viewport, opcoes);
  await aberto.page.clock.install({ time: new Date(hora) });
  if (guardado) await aberto.page.addInitScript((v) => { if (!localStorage.getItem('decabeca:companheiros')) localStorage.setItem('decabeca:companheiros', v); }, JSON.stringify(guardado));
  await aberto.page.goto(pagina(url, hash));
  await aberto.page.locator('#titulo').waitFor();
  return aberto;
}
const chutar = async (page, texto) => { await page.locator('#jogador').fill(texto); await page.locator('#jogador').press('Enter'); };
const abertas = (page) => page.locator('.pista:not(.fechada)').count();
const texto = (page, seletor) => page.locator(seletor).innerText();
const semRolagemLateral = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rolagem lateral');
const recado = (page, esperado) => page.waitForFunction((t) => document.querySelector('#recado').innerText === t, esperado, { timeout: 3000 })
  .catch(async () => assert.equal(await texto(page, '#recado'), esperado));
const marcas = (page, linha) => page.locator('.palpite').nth(linha).locator('.sinal').evaluateAll((l) => l.map((e) => `${e.innerText.trim()[0]}${e.dataset.v}`).join(' '));
const casas = (page) => page.locator('.ingresso .casa').evaluateAll((l) => l.map((e) => e.dataset.tipo).join(' '));
const registro = (o = {}) => ({ resposta: 'Q1', lances: ['Q2', null], resultado: null, noDia: true, ...o });
const acertou = { acertou: true, pista: 3, ajuda: false, chutes: 2 };

async function acertarNaTerceira(browser, url) {
  for (const viewport of [CELULAR, COMPUTADOR]) {
    const { contexto, page, erros } = await entrar(browser, url, { viewport, opcoes: { permissions: ['clipboard-read', 'clipboard-write'] } });
    assert.match(await texto(page, '.olho'), /5 de janeiro de 2027 · nº 36/i);
    assert.equal(await abertas(page), 1);
    assert.match(await texto(page, '.pista >> nth=0'), /^1\s*Anthony Martial$/);
    assert.equal(await page.locator('#pistas').getByText('Manchester United').count(), 0, 'o clube fica escondido');
    await chutar(page, 'bruno f');
    assert.equal(await page.locator('#recado[aria-live="polite"]').count(), 1);
    await recado(page, 'Bom palpite! Bruno Fernandes jogou com Anthony Martial, mas não é ele. Pista 2: Ricardo Quaresma.');
    assert.equal(await marcas(page, 0), '1sim');
    assert.match(await texto(page, '.palpite >> nth=0'), /^Bruno Fernandes\s+1[\s\S]*Bom palpite$/);
    assert.equal(await page.locator('.palpite .foto img').count(), 1);
    assert.equal(await page.locator('#chutes').getByText('Manchester United').count(), 0, 'o clube só aparece no fim');
    assert.equal(await page.locator('.pista.nova').innerText().then((t) => /Quaresma/.test(t)), true);
    await chutar(page, 'Bruno Fernandes');
    assert.equal(await texto(page, '#recado'), 'Bruno Fernandes você já chutou.');
    await chutar(page, 'martial');
    assert.equal(await texto(page, '#recado'), 'Anthony Martial é uma das pistas.');
    await chutar(page, 'fulano');
    assert.match(await texto(page, '#recado'), /Não achei “fulano”/);
    assert.equal(await abertas(page), 2, 'nada disso gasta chance');
    assert.equal(await texto(page, '#pular'), 'Pular e ver a próxima pista');
    await page.locator('#pular').click();
    assert.equal(await abertas(page), 3);
    assert.deepEqual((await page.locator('#chutes .palpite, #chutes .pulou').allInnerTexts()).map((l) => l.trim().split('\n')[0]), ['Pulou', 'Bruno Fernandes'], 'o mais novo em cima');
    assert.equal(await marcas(page, 0), '1sim', 'a marca vale pelas pistas abertas na hora do chute');
    await semRolagemLateral(page);
    await chutar(page, 'casem');
    assert.equal(await texto(page, 'h1'), 'ERA O CASEMIRO!');
    assert.match(await texto(page, '#como-foi'), /acertou na 3ª pista/);
    assert.match(await texto(page, '.pista >> nth=1'), /Porto · 2014\/15\s*~32 jogos/);
    assert.match(await texto(page, '.pista >> nth=3'), /Oscar Emboaba/);
    assert.equal(await page.locator('.pista img.escudo').count(), 4);
    assert.equal(await page.locator('.pista svg.escudo').count(), 1, 'sem imagem: escudo neutro');
    assert.equal(await page.locator('main').getByText(/19[89]\d/).count(), 0, 'nenhum ano de nascimento');
    assert.match(await page.locator('#wikipedia').getAttribute('href'), /GoToLinkedPage.*\/Q1$/);
    assert.equal(await page.locator('.pista a.nome[target="_blank"]').count(), 5);
    assert.match(await texto(page, '.pista >> nth=4'), /São Paulo · 2011 e 2012\s*53 jogos/);
    assert.ok(!/~53/.test(await texto(page, '.pista >> nth=4')));
    assert.deepEqual([await texto(page, '#sequencia'), await texto(page, '#melhor')], ['1', '1']);
    assert.match(await texto(page, '#por-pista .agora'), /3ª pista\s*1/);
    await semRolagemLateral(page);
    assert.match(await texto(page, '.ingresso'), /Companheiros[\s\S]*5 de janeiro de 2027[\s\S]*Acertei na\s+3ª pista[\s\S]*Desafio\s+nº 36\s+Chutes\s+2\s+Sequência\s+1/i);
    assert.equal(await casas(page), 'quase pulo acerto vazia vazia');
    assert.ok(!/Casemiro|Martial/.test(await texto(page, '.ingresso')), 'o ingresso não entrega nada');
    const resultado = 'De Cabeça · Companheiros nº 36\nAcertei na 3ª pista 🟧🟥🟩⬜⬜\nhttps://nathanxavier015.github.io/de-cabeca/companheiros/#dia=2027-01-05';
    assert.equal(await page.locator('main').getByText('🟩').count(), 0, 'nada de texto cru na tela');
    await page.locator('#copiar').click();
    await page.locator('#copiado').filter({ hasText: 'Copiado' }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), resultado);
    assert.equal(await page.locator('#whatsapp').getAttribute('href'), `https://wa.me/?text=${encodeURIComponent(resultado)}`);
    assert.deepEqual((await page.locator('#chutes .palpite b').allInnerTexts()), ['Bruno Fernandes', 'Casemiro'], 'no fim, na ordem em que foram feitos');
    assert.match(await texto(page, '#chutes .palpite >> nth=0'), /Bom palpite[\s\S]*Anthony Martial\s*Manchester United/);
    await page.reload();
    await page.locator('#como-foi').waitFor();
    assert.equal(await texto(page, 'h1'), 'ERA O CASEMIRO!', 'recarregar mostra o fim');
    await page.locator('.casa[data-tipo="quase"]').waitFor();
    await page.locator('.ligacoes a').first().click();
    await page.locator('.olho').filter({ hasText: /nº 35/i }).waitFor();
    assert.equal(await abertas(page), 1);
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

async function fotos(browser, url) {
  for (const viewport of [CELULAR, COMPUTADOR]) {
    const { contexto, page, erros } = await entrar(browser, url, { viewport });
    const pedidas = [];
    page.on('request', (r) => { if (r.url().includes('upload.wikimedia.org')) pedidas.push(r.url()); });
    const foto = page.locator('.pista >> nth=0').locator('button.foto');
    assert.match(await foto.locator('img').getAttribute('src'), /\/thumb\/5\/55\/Martial\.jpg\/250px-Martial\.jpg$/);
    await foto.click();
    const janela = page.locator('dialog.foto-grande');
    await janela.locator('.credito a', { hasText: 'CC BY-SA 4.0' }).waitFor();
    assert.match(await janela.innerText(), /Anthony Martial\s+Foto: Ana Souza · CC BY-SA 4\.0 · Wikimedia Commons/);
    assert.equal(await janela.getByRole('link', { name: 'Wikimedia Commons' }).getAttribute('href'), 'https://commons.wikimedia.org/wiki/File:Martial.jpg');
    assert.match(await janela.locator('img').getAttribute('src'), /500px-Martial/);
    await semRolagemLateral(page);
    await page.keyboard.press('Escape');
    assert.equal(await janela.isVisible(), false);
    assert.ok(await foto.evaluate((e) => e === document.activeElement), 'o foco volta para a foto');
    await foto.click();
    await page.mouse.click(4, 4);
    assert.equal(await janela.isVisible(), false, 'tocar fora fecha');

    await page.locator('#jogador').fill('paul');
    const naLista = page.locator('[role="option"] .foto img');
    assert.equal(await naLista.first().getAttribute('src'), null, 'espera a pessoa parar de digitar');
    await page.clock.runFor(400);
    assert.match(await naLista.first().getAttribute('src'), /120px-Paulinho_1/);
    await page.locator('#jogador').fill('');

    for (let k = 0; k < 4; k++) await page.locator('#pular').click();
    assert.equal(await page.locator('.pista .foto').count(), 5);
    assert.equal(await page.locator('.pista >> nth=2').locator('.foto img').count(), 0, 'sem foto: silhueta');
    assert.equal(await page.locator('.pista >> nth=3').locator('.foto img').count(), 0, 'o misterioso está na foto: só no fim');
    await page.waitForFunction(() => !document.querySelectorAll('.pista')[4].querySelector('img:not(.escudo), button.foto'), null, { timeout: 5000 }); // não abriu: silhueta
    assert.ok(!pedidas.some((u) => u.includes('Casemiro')), 'a foto da resposta não é pedida antes da hora');
    await semRolagemLateral(page);
    await page.locator('#pular').click();
    await chutar(page, 'casemiro');
    assert.match(await page.locator('.revelado button.foto img').getAttribute('src'), /330px-Casemiro_2022/);
    assert.equal(await page.locator('.pista >> nth=3').locator('.foto img').count(), 1, 'agora pode');
    assert.equal(pedidas.filter((u) => u.includes('Nao_abre')).length, 1, 'não insiste na foto que falhou');
    assert.equal(await page.locator('.pista .cracha .escudo').count(), 5, 'o escudo vira crachá da foto');
    await page.locator('.revelado button.foto').click();
    await janela.locator('.credito', { hasText: 'Autor e licença na página da foto' }).waitFor();
    await semRolagemLateral(page);
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

async function celularEstreito(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url, { viewport: { width: 320, height: 640 } });
  await page.locator('#jogador').fill('paul');
  assert.ok(await page.locator('[role="option"] > span:not(.foto)').first().evaluate((e) => e.getBoundingClientRect().width) > 100, 'espaço para o nome na lista');
  await page.locator('#jogador').fill('');
  await chutar(page, 'casemiro');
  for (const largura of await page.locator('.reveladas .quem').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().width))) assert.ok(largura > 130, `nome espremido: ${largura}`);
  await semRolagemLateral(page);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function semLista(browser, url) {
  const { contexto, page } = await abrir(browser, CELULAR);
  await page.route('**/dados/companheiros/fotos.json', (r) => r.fulfill({ status: 500, body: '' }));
  await page.clock.install({ time: new Date(HOJE) });
  await page.goto(pagina(url));
  await page.locator('#pular').waitFor();
  assert.equal(await page.locator('.pista span.foto').count(), 1, 'silhueta, e o jogo segue');
  await contexto.close();
}

async function perderTudo(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url, { viewport: CELULAR });
  for (const quem of ['bruno', 'modri', 'kroos', 'james']) await chutar(page, quem);
  await recado(page, 'James Rodríguez não é ele: nunca jogou com nenhum deles. Pista 5: Cícero.');
  assert.equal(await abertas(page), 5);
  assert.equal(await texto(page, '#pular'), 'Pular e ver os clubes');
  assert.equal(await page.locator('.clube').count(), 0);
  await chutar(page, 'danilo');
  await recado(page, 'Danilo não é ele: bate com 3 das 5 pistas. Última chance, agora com os clubes.');
  assert.deepEqual([await marcas(page, 0), await marcas(page, 2), await marcas(page, 3)], ['1nao 2sim 3sim 4sim 5nao', '1nao 2nao 3sim', '1nao 2nao']);
  assert.match(await texto(page, '.palpite >> nth=0'), /Bate com 3 de 5/);
  assert.equal(await page.locator('.sinal').first().getAttribute('title'), 'Nunca jogou com Anthony Martial');
  assert.deepEqual(await page.locator('.clube img').evaluateAll((l) => l.map((i) => i.alt)), ['Manchester United', 'Porto', 'Real Madrid', 'Seleção Brasileira']);
  assert.deepEqual((await page.locator('.clube').allInnerTexts()).map((t) => t.trim()), ['', '', '', '', 'São Paulo'], 'o escudo no lugar do nome; sem imagem, o nome');
  assert.equal(await page.locator('main a[href*="wiki"]').count(), 0, 'a Wikipédia entregaria os clubes');
  await page.locator('.clube').nth(1).click();
  assert.equal(await page.locator('.clube').nth(1).innerText(), 'Porto');
  assert.equal(await page.locator('.clube').nth(1).getAttribute('aria-expanded'), 'true');
  await semRolagemLateral(page);
  assert.equal(await texto(page, '#pular'), 'Desistir');
  page.once('dialog', (d) => d.dismiss());
  await page.locator('#pular').click();
  assert.equal(await page.locator('#pular').count(), 1, 'cancelar não desiste');
  await chutar(page, 'marcelo');
  assert.equal(await texto(page, 'h1'), 'ERA O CASEMIRO.');
  assert.equal(await texto(page, '#como-foi'), 'Não foi dessa vez.');
  assert.match(await texto(page, '.ingresso'), /Não acertei/i);
  assert.equal(await casas(page), 'quase erro erro erro erro erro');
  assert.match(decodeURIComponent(await page.locator('#whatsapp').getAttribute('href')), /Não acertei 🟧🟥🟥🟥🟥🟥/);
  assert.equal(await texto(page, '#sequencia'), '0');
  assert.deepEqual(erros, []);
  await contexto.close();
}

// Sem carreiras.json (ou sem os times), o jogo segue como antes, sem as marcas.
async function semCarreiras(browser, url) {
  const { contexto, page } = await abrir(browser, CELULAR);
  await page.route('**/dados/companheiros/carreiras.json', (r) => r.fulfill({ status: 500, body: '' }));
  await page.clock.install({ time: new Date(HOJE) });
  await page.goto(pagina(url));
  await page.locator('#titulo').waitFor();
  await chutar(page, 'bruno');
  await recado(page, 'Bruno Fernandes não é ele. Pista 2: Ricardo Quaresma.');
  assert.deepEqual([await page.locator('.palpite').count(), await page.locator('.sinal').count()], [1, 0]);
  await chutar(page, 'marcelo');
  await page.locator('.palpite').nth(1).waitFor();
  assert.equal(await page.locator('.palpite').first().locator('.foto img').count(), 0, 'o misterioso está na foto do chute: escondida');
  await contexto.close();
}

// Rede lenta: a pista abre na hora, e o recado não espera para sempre.
async function redeLenta(browser, url) {
  const { contexto, page, erros } = await abrir(browser, CELULAR);
  let soltar;
  const espera = new Promise((ok) => { soltar = ok; });
  await page.route('**/dados/companheiros/times/*.json', async (r) => { await espera; await r.continue(); });
  await page.clock.install({ time: new Date(HOJE) });
  await page.goto(pagina(url));
  await page.locator('#jogador').waitFor();
  await chutar(page, 'bruno');
  assert.equal(await abertas(page), 2);
  await recado(page, 'Bruno Fernandes não é ele. Pista 2: Ricardo Quaresma.');
  soltar();
  await page.locator('.sinal[data-v="sim"]').waitFor();
  assert.deepEqual(erros, []);
  await contexto.close();
}

// As marcas de um resultado chegam quando a pessoa já está em outro dia: não mexem na tela nova.
async function trocarDeDiaAntesDasMarcas(browser, url) {
  const fim = (lances) => registro({ lances, resultado: { ...acertou, pista: lances.length, chutes: lances.length } });
  const { contexto, page, erros } = await abrir(browser, CELULAR);
  let soltar;
  const espera = new Promise((ok) => { soltar = ok; });
  await page.route('**/dados/companheiros/times/*.json', async (r) => { await espera; await r.continue(); });
  await page.clock.install({ time: new Date(HOJE) });
  await page.addInitScript((v) => localStorage.setItem('decabeca:companheiros', v), JSON.stringify({ '2027-01-05': fim(['Q2', 'Q1']), '2027-01-04': fim(['Q1']) }));
  await page.goto(pagina(url));
  await page.locator('.ligacoes a').first().click();
  await page.locator('.olho').filter({ hasText: /nº 35/i }).waitFor();
  const chegou = page.waitForResponse('**/times/Q101.json');
  soltar();
  await chegou;
  await page.waitForTimeout(150);
  assert.match(decodeURIComponent(await page.locator('#whatsapp').getAttribute('href')), /nº 35\n[\s\S]*dia=2027-01-04$/);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function compartilharNoCelular(browser, url) {
  const { contexto, page, erros } = await abrir(browser, CELULAR, { hasTouch: true, isMobile: true });
  await page.addInitScript(() => {
    window.enviados = [];
    navigator.canShare = () => true;
    navigator.share = async (d) => { window.enviados.push({ texto: d.text, arquivos: (d.files ?? []).map((f) => `${f.name} ${f.type} ${f.size > 10000}`) }); };
  });
  await page.clock.install({ time: new Date(HOJE) });
  await page.goto(pagina(url));
  await page.locator('#jogador').waitFor();
  await chutar(page, 'casemiro');
  await page.locator('#compartilhar').click();
  assert.equal(await texto(page, '#copiar'), 'Copiar');
  await page.locator('#imagem').click();
  const janela = page.locator('dialog#dialogo-imagem');
  const pronto = () => page.locator('#baixar[href^="blob:"]').waitFor({ state: 'attached' });
  const tamanho = () => janela.locator('canvas').evaluate((c) => [c.width, c.height]);
  await pronto();
  assert.deepEqual(await tamanho(), [1080, 1920]);
  await janela.locator('[data-formato="post"]').click();
  await pronto();
  assert.deepEqual(await tamanho(), [1080, 1350]);
  await semRolagemLateral(page);
  await janela.locator('#compartilhar-imagem').click();
  await page.waitForFunction(() => window.enviados.length === 2);
  const enviados = await page.evaluate(() => window.enviados);
  assert.match(enviados[0].texto, /Acertei na 1ª pista 🟩⬜⬜⬜⬜\nhttps/);
  assert.deepEqual(enviados[1], { texto: enviados[0].texto, arquivos: ['de-cabeca-companheiros-36.png image/png true'] });
  assert.deepEqual(erros, []);
  await contexto.close();
}

/** A imagem com detalhes mostra a resposta e a tabela dos chutes; a janela e o texto avisam, e a imagem de sempre não muda. */
async function comDetalhes(browser, url) {
  const { contexto, page, erros } = await abrir(browser, CELULAR, { hasTouch: true, isMobile: true });
  await anotarImagem(page);
  await page.addInitScript(([v]) => {
    localStorage.setItem('decabeca:companheiros', v);
    window.enviados = [];
    navigator.canShare = () => true;
    navigator.share = async (d) => { window.enviados.push([d.text, ...(d.files ?? []).map((f) => f.name)]); };
  }, [JSON.stringify({ '2027-01-05': registro({ lances: ['Q2', null, 'Q1'], resultado: acertou }) })]);
  await page.route('**/creditos/*.json', (r) => r.fulfill({ json: { Q1: ['Fulano', 'CC BY 4.0'], Q2: [null, 'CC BY-SA 3.0'] } }));
  await page.clock.install({ time: new Date(HOJE) });
  await page.goto(pagina(url));
  assert.match(await texto(page, '#detalhes'), /Com detalhes\s+Mostra a resposta e os seus chutes/);
  const resposta = desafioDeTeste().resposta.nome.toUpperCase();
  const { escritos, desenhados, tamanho, arquivo } = await abrirDetalhes(page);
  assert.equal(arquivo, 'de-cabeca-companheiros-36-detalhes.png');
  assert.ok(tamanho[0] === 1080 && tamanho[1] > 900 && tamanho[1] < 1500, `${tamanho}`);
  for (const t of [resposta, 'Acertei na 3ª pista', 'É ELE!', 'Bruno', 'Pulou', 'Fotos do Wikimedia Commons: Fulano (CC BY 4.0)', 'a de Bruno Fernandes', '(CC BY-SA 3.0)']) assert.ok(escritos.includes(t), `falta ${t}: ${escritos}`);
  assert.ok(desenhados.some((e) => e.includes('upload.wikimedia.org')) && desenhados.some((e) => e.includes('/img/times/')), 'fotos e escudos');
  const janela = page.locator('#dialogo-imagem');
  assert.match(await janela.innerText(), /Resultado com detalhes[\s\S]*Tem spoiler/i);
  assert.equal(await janela.locator('.seg').isVisible(), false, 'um tamanho só');
  await semRolagemLateral(page);
  await janela.locator('#compartilhar-imagem').click();
  await page.waitForFunction(() => window.enviados.length === 1);
  const [[mensagem, nome]] = await page.evaluate(() => window.enviados);
  assert.equal(nome, 'de-cabeca-companheiros-36-detalhes.png');
  assert.match(mensagem, /nº 36\nTem spoiler: a imagem mostra a resposta\.\nAcertei na 3ª pista .+\nhttps/);

  // A de sempre continua sem entregar nada.
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.escritos = []; });
  await page.locator('#imagem').click();
  await page.locator('#baixar[href^="blob:"]').waitFor({ state: 'attached' });
  assert.deepEqual(await janela.locator('canvas').evaluate((c) => [c.width, c.height]), [1080, 1920]);
  assert.doesNotMatch(await janela.innerText(), /spoiler/i);
  assert.ok(!(await page.evaluate(() => window.escritos.join(' '))).toUpperCase().includes(resposta));
  assert.equal(await page.locator('#baixar').getAttribute('download'), 'de-cabeca-companheiros-36.png');
  assert.deepEqual(erros, []);
  await contexto.close();
}

/** Fotos que não vêm ou demoram: a imagem sai com silhuetas, e a que atrasou não estraga a que a pessoa abriu depois. */
async function detalhesSemFotos(browser, url) {
  const guardado = { '2027-01-05': registro({ lances: ['Q2', null, 'Q1'], resultado: acertou }) };
  const { contexto, page } = await abrir(browser, COMPUTADOR);
  await anotarImagem(page);
  let soltar;
  const espera = new Promise((ok) => { soltar = ok; });
  await page.route('https://upload.wikimedia.org/**', async (r) => { if (r.request().headers()['sec-fetch-mode'] === 'cors') await espera; await r.abort(); });
  await page.addInitScript((v) => localStorage.setItem('decabeca:companheiros', v), JSON.stringify(guardado));
  await page.clock.setFixedTime(new Date(HOJE));
  await page.goto(pagina(url));
  await page.locator('#detalhes').waitFor();
  // Enquanto as fotos não vêm, a pessoa troca para a imagem de sempre.
  await page.locator('#detalhes').click();
  await page.locator('.dlg-status', { hasText: 'Gerando' }).waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#imagem').click();
  const pronta = page.locator('#baixar[href^="blob:"]');
  await pronta.waitFor({ state: 'attached' });
  soltar();
  await page.waitForTimeout(300);
  assert.deepEqual([await pronta.getAttribute('download'), await page.locator('#dialogo-imagem canvas').evaluate((c) => c.height)], ['de-cabeca-companheiros-36.png', 1920]);
  await page.keyboard.press('Escape');
  const { escritos, desenhados } = await abrirDetalhes(page);
  assert.ok(escritos.includes('É ELE!') && !escritos.includes('Commons'), escritos);
  assert.ok(!desenhados.some((e) => e.includes('wikimedia')));
  await contexto.close();
}

/** Desafio corrigido depois: os chutes eram de outro, então não há detalhes para mostrar. */
async function semDetalhesDoCorrigido(browser, url) {
  const { contexto, page } = await entrar(browser, url, { guardado: { '2027-01-05': registro({ resposta: 'Q99', resultado: acertou }) } });
  await page.locator('#trocado').waitFor();
  assert.equal(await page.locator('#detalhes').count(), 0);
  await contexto.close();
}

async function continuar(browser, url) {
  const { contexto, page } = await entrar(browser, url);
  await chutar(page, 'bruno');
  await chutar(page, 'modric');
  await page.reload();
  await page.locator('#pular').waitFor();
  assert.equal(await abertas(page), 3, 'recarregar não devolve chance');
  await contexto.close();
}

async function desafioCorrigido(browser, url) {
  const antigo = (o) => ({ '2027-01-05': registro({ resposta: 'Q99', ...o }) });
  const a = await entrar(browser, url, { guardado: antigo({ resultado: acertou }) });
  assert.equal(await texto(a.page, '#trocado'), 'Este desafio foi corrigido depois que você jogou. Seu resultado continua valendo.');
  assert.equal(await casas(a.page), 'erro erro acerto vazia vazia');
  assert.equal(await a.page.locator('#chutes').count(), 0, 'os chutes eram de outro desafio');
  await a.contexto.close();
  const b = await entrar(browser, url, { guardado: antigo() });
  assert.equal(await abertas(b.page), 1, 'quem estava no meio recomeça');
  await b.contexto.close();
}

// O desafio do dia 5 tinha quatro pistas e ganhou a do Martial.
async function desafioCompletado(browser, url) {
  const comAntigo = async (guardado) => {
    const { contexto, page, erros } = await abrir(browser, COMPUTADOR);
    await page.clock.install({ time: new Date(HOJE) });
    await page.route('**/dias/2027-01-05.json', (r) => r.fulfill({ json: { d: embaralhar({ ...desafioDeTeste('2027-01-05'), acrescentada: 'Q101' }) } }));
    if (guardado) await page.addInitScript((v) => { if (!localStorage.getItem('decabeca:companheiros')) localStorage.setItem('decabeca:companheiros', v); }, JSON.stringify({ '2027-01-05': guardado }));
    await page.goto(pagina(url));
    await page.locator('#titulo').waitFor();
    return { contexto, page, erros };
  };
  const aviso = 'Depois que você começou, este desafio ganhou mais uma pista: Anthony Martial (Manchester United). Seu resultado continua valendo.';
  const jogou = await comAntigo(registro({ lances: ['Q8', 'Q1'], resultado: { ...acertou, pista: 2 } }));
  assert.equal(await texto(jogou.page, '#ganhou'), aviso);
  assert.equal(await jogou.page.locator('.pista').count(), 4, 'vê as pistas que teve');
  await jogou.page.locator('.sinal').first().waitFor();
  assert.equal(await marcas(jogou.page, 0), '1sim', 'Danilo x Quaresma, a primeira pista de então');
  assert.equal(await casas(jogou.page), 'quase acerto vazia vazia');
  assert.deepEqual(jogou.erros, []);
  await jogou.contexto.close();
  const noMeio = await comAntigo(registro({ lances: ['Q8'] }));
  assert.equal(await texto(noMeio.page, '.pista:not(.fechada) >> nth=0').then((t) => /Quaresma/.test(t)), true);
  assert.equal(await noMeio.page.locator('.pista').count(), 4, 'continua de onde parou');
  await chutar(noMeio.page, 'casem');
  assert.equal(await texto(noMeio.page, '#ganhou'), aviso);
  await noMeio.page.reload();
  assert.equal(await texto(noMeio.page, '#ganhou'), aviso, 'recarregar não muda');
  await noMeio.contexto.close();
  const novo = await comAntigo();
  assert.equal(await novo.page.locator('.pista').count(), 5);
  assert.match(await texto(novo.page, '.pista >> nth=0'), /Anthony Martial/);
  await chutar(novo.page, 'casem');
  await novo.page.reload();
  await novo.page.locator('.ingresso').waitFor();
  assert.equal(await novo.page.locator('.pista').count(), 5);
  assert.equal(await novo.page.locator('#ganhou').count(), 0);
  await novo.contexto.close();
}

async function sugestoes(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url);
  const campo = page.getByRole('combobox', { name: 'Quem é o jogador misterioso?' });
  assert.ok(await campo.evaluate((el) => el === document.activeElement), 'no computador, já pode digitar');
  await campo.pressSequentially('paul');
  assert.equal(await campo.getAttribute('aria-expanded'), 'true');
  assert.match(await texto(page, '[role="option"] >> nth=0'), /^Paulinho\s+José Maciel$/);
  await campo.press('Enter');
  assert.equal(await texto(page, '#recado'), 'Mais de um jogador com esse nome. Escolha na lista.');
  assert.equal(await abertas(page), 1);
  await campo.press('ArrowDown');
  await campo.press('ArrowDown');
  assert.equal(await campo.getAttribute('aria-activedescendant'), 'sugestao-1');
  assert.equal(await page.locator('#sugestao-1').getAttribute('aria-selected'), 'true');
  await campo.press('ArrowUp');
  assert.equal(await campo.getAttribute('aria-activedescendant'), 'sugestao-0');
  await campo.press('Escape');
  assert.equal(await campo.getAttribute('aria-expanded'), 'false');
  assert.equal(await campo.inputValue(), 'paul', 'Esc só fecha a lista');
  await campo.press('ArrowDown');
  await campo.press('Enter');
  assert.equal(await abertas(page), 2);
  await campo.fill('kro');
  await page.locator('[role="option"]').click();
  await page.locator('#recado', { hasText: 'Toni Kroos não é ele' }).waitFor();
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function anteriores(browser, url) {
  const guardado = {
    '2027-01-04': registro({ resultado: acertou }), '2027-01-03': registro({ resultado: { ...acertou, pista: null, ajuda: true } }),
    '2027-01-02': registro({ resultado: { acertou: false, pista: null, ajuda: false, chutes: 5 } }), '2026-12-31': registro({ noDia: false }),
  };
  const { contexto, page, erros } = await entrar(browser, url, { viewport: CELULAR, hash: '#anteriores', guardado });
  const linhas = await page.locator('.dias li').allInnerTexts();
  assert.equal(linhas.length, 35);
  assert.deepEqual(linhas.slice(0, 5).map((l) => l.split(/\s*\n\s*/).filter(Boolean).join(' | ')), [
    'Nº 35 | 4 de janeiro de 2027 | Acertou na 3ª pista', 'Nº 34 | 3 de janeiro de 2027 | Acertou com ajuda', 'Nº 33 | 2 de janeiro de 2027 | Não acertou',
    'Nº 32 | 1º de janeiro de 2027 | Não jogou', 'Nº 31 | 31 de dezembro de 2026 | Começou',
  ]);
  assert.match(linhas.at(-1), /Nº 1\s/);
  await semRolagemLateral(page);
  await page.locator('.dias a').filter({ hasText: '31 de dezembro' }).click();
  await page.locator('#pular').waitFor();
  assert.equal(await abertas(page), 3);
  await chutar(page, 'casemiro');
  assert.equal(await texto(page, '#sequencia'), '2', 'desafio de outro dia não mexe na sequência');
  await page.goBack();
  await page.locator('.dias').waitFor();
  assert.match(await page.locator('.dias li').filter({ hasText: '31 de dezembro' }).innerText(), /Acertou na 3ª pista/);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function viradaDoDia(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url, { hora: '2027-01-06T02:58:00Z' });
  await chutar(page, 'bruno');
  assert.equal(await page.locator('#aviso-novo').isVisible(), false);
  await page.clock.runFor(4 * 60000);
  assert.match(await texto(page, '#aviso-novo'), /Chegou o desafio novo\./);
  assert.equal(await abertas(page), 2, 'a partida continua');
  await chutar(page, 'casemiro');
  assert.equal(await texto(page, '#sequencia'), '1', 'terminou na mesma aba: conta');
  await page.locator('#ir-novo').click();
  await page.locator('.olho').filter({ hasText: /nº 37/i }).waitFor();
  assert.equal(await page.locator('#aviso-novo').isVisible(), false);
  await chutar(page, 'casemiro');
  assert.equal(await texto(page, '#sequencia'), '2');
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function semDados(browser, url) {
  const a = await entrar(browser, url, { hora: '2027-01-08T15:00:00Z' });
  assert.match(await texto(a.page, 'h1'), /ainda não saiu/i);
  await a.page.locator('main a[href="#anteriores"]').click();
  await a.page.locator('.dias').waitFor();
  assert.match(await texto(a.page, '.dias li >> nth=0'), /6 de janeiro/, 'a lista começa no último que existe');
  await a.contexto.close();
  const { contexto, page } = await abrir(browser, CELULAR);
  await page.route('**/dados/companheiros/nomes.json', (r) => r.fulfill({ status: 500, body: '' }));
  await page.goto(pagina(url));
  await page.locator('#erro-dados:not([hidden])').waitFor();
  assert.match(await texto(page, '#erro-dados'), /Não foi possível carregar/);
  await contexto.close();
}

await rodar('companheiros', 8787, [acertarNaTerceira, fotos, celularEstreito, semLista, perderTudo, semCarreiras, redeLenta, trocarDeDiaAntesDasMarcas, compartilharNoCelular, comDetalhes, detalhesSemFotos, semDetalhesDoCorrigido, continuar, desafioCorrigido, desafioCompletado, sugestoes, anteriores, viradaDoDia, semDados]);
