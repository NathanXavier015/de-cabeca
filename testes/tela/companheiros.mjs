// testes/tela/companheiros.mjs — uso: node testes/tela/companheiros.mjs (porta 8787)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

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
    assert.equal(await page.locator('#recado[aria-live="polite"]').innerText(), 'Bruno Fernandes não é ele. Pista 2: Ricardo Quaresma.');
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
    assert.match(await texto(page, '#chutes'), /Bruno Fernandes\s*pulou/);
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
    await page.locator('#copiar').click();
    await page.locator('#copiado').filter({ hasText: 'Copiado' }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'De Cabeça · Companheiros nº 36\nAcertei na 3ª pista 🟥🟥🟩⬜⬜\nhttps://nathanxavier015.github.io/de-cabeca/companheiros/#dia=2027-01-05');
    await page.reload();
    await page.locator('#como-foi').waitFor();
    assert.equal(await texto(page, 'h1'), 'ERA O CASEMIRO!', 'recarregar mostra o fim');
    await page.locator('.ligacoes a').first().click();
    await page.locator('.olho').filter({ hasText: /nº 35/i }).waitFor();
    assert.equal(await abertas(page), 1);
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

async function perderTudo(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url, { viewport: CELULAR });
  for (const quem of ['bruno', 'modri', 'kroos', 'james']) await chutar(page, quem);
  assert.equal(await abertas(page), 5);
  assert.equal(await texto(page, '#pular'), 'Pular e ver os clubes');
  assert.equal(await page.locator('.clube').count(), 0);
  await chutar(page, 'danilo');
  assert.equal(await texto(page, '#recado'), 'Danilo não é ele. Última chance, agora com os clubes.');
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
  assert.match(await texto(page, '#texto-compartilhar'), /Não acertei 🟥🟥🟥🟥🟥🟥/);
  assert.equal(await texto(page, '#sequencia'), '0');
  assert.deepEqual(erros, []);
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
  await a.contexto.close();
  const b = await entrar(browser, url, { guardado: antigo() });
  assert.equal(await abertas(b.page), 1, 'quem estava no meio recomeça');
  await b.contexto.close();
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
  assert.match(await texto(page, '#recado'), /Toni Kroos não é ele/);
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

await rodar('companheiros', 8787, [acertarNaTerceira, perderTudo, continuar, desafioCorrigido, sugestoes, anteriores, viradaDoDia, semDados]);
