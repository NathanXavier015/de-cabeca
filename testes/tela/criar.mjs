// testes/tela/criar.mjs — uso: node testes/tela/criar.mjs (porta 8789)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

const CELULAR = { width: 390, height: 844 };
const COMPUTADOR = { width: 1280, height: 900 };
const HOJE = '2027-01-05T15:00:00Z';
const pasta = (url) => `${url.replace('index.html', '')}companheiros/`;
const texto = (page, seletor) => page.locator(seletor).innerText();
const umaLinha = (t) => t.replace(/\s+/g, ' ').trim();
const semRolagemLateral = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rolagem lateral');
const chutar = async (page, quem) => { await page.locator('#jogador').fill(quem); await page.locator('#jogador').press('Enter'); };
const time = (page, nome) => page.locator('#times > li').filter({ has: page.locator('.time b', { hasText: nome }) });
const pistas = (page) => page.locator('#pistas .quem b').allInnerTexts();

async function entrar(browser, url, { viewport = COMPUTADOR, onde = 'criar.html', espera = '#criar h2', opcoes = { permissions: ['clipboard-read', 'clipboard-write'] } } = {}) {
  const aberto = await abrir(browser, viewport, opcoes);
  await aberto.page.clock.install({ time: new Date(HOJE) });
  await aberto.page.goto(pasta(url) + onde);
  await aberto.page.locator(espera).first().waitFor();
  return aberto;
}
async function misterioso(page, quem = 'Casemiro') {
  await chutar(page, quem);
  await page.locator('#montagem:not([hidden])').waitFor();
}
async function por(page, nomeDoTime, quem) {
  await time(page, nomeDoTime).locator('.time').click();
  await time(page, nomeDoTime).locator('.elenco li button:not(.foto)', { hasText: quem }).click();
}

async function celularEstreito(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url, { viewport: { width: 320, height: 640 } });
  await misterioso(page);
  await por(page, 'Porto', 'Quaresma');
  assert.ok(await page.locator('#pistas .quem').evaluate((e) => e.getBoundingClientRect().width) > 130, 'espaço para o nome');
  await semRolagemLateral(page);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function montar(browser, url) {
  for (const viewport of [CELULAR, COMPUTADOR]) {
    const { contexto, page, erros } = await entrar(browser, url, { viewport });
    await misterioso(page);
    assert.deepEqual(await page.locator('.time b').allInnerTexts(), ['São Paulo', 'Real Madrid', 'Porto', 'Manchester United', 'Seleção Brasileira'], 'na ordem da carreira, seleção no fim');
    assert.equal(await texto(page, '#titulo-pistas'), 'NENHUMA PISTA AINDA');
    assert.equal(await texto(page, '#faltam'), 'Faltam 3 pistas para o link ficar pronto.');
    assert.equal(await page.locator('#copiar-link').isVisible(), false);

    const real = time(page, 'Real Madrid');
    await real.locator('.time').click();
    assert.deepEqual(await real.locator('.chip').allInnerTexts(), ['Todas', '2013/14', '2015/16', '2016/17', '2017/18', '2018/19', '2019/20', '2020/21', '2021/22']);
    assert.equal(await real.locator('.elenco li').count(), 4);
    await real.locator('.chip', { hasText: '2013/14' }).click();
    assert.equal(await real.locator('.chip[aria-pressed="true"]').innerText(), '2013/14');
    assert.deepEqual((await real.locator('.elenco .quem b').allInnerTexts()).sort(), ['Luka Modrić', 'Pepe'], 'só quem estava naquela temporada');
    assert.match(umaLinha(await real.locator('.elenco li', { hasText: 'Pepe' }).innerText()), /^Pepe ~\d+ jogos (Médio|Muito fácil) W$/);
    await semRolagemLateral(page);
    assert.equal(await real.locator('.elenco .tambem').count(), 0, 'nenhum deles esteve em outro time dele');
    await real.locator('.chip', { hasText: 'Todas' }).click();
    const danilo = real.locator('.elenco li', { hasText: 'Danilo' });
    assert.equal(await danilo.locator('.estrela').count(), 1);
    assert.match(umaLinha(await danilo.locator('.tambem').textContent()), /Também jogou com ele em Porto e Seleção Brasileira/);
    assert.equal(await danilo.locator('.tambem .escudo').count(), 2, 'os escudos dos outros times');
    assert.equal(await real.locator('.elenco li .estrela').count(), 1);
    assert.match(await real.locator('.legenda-estrela').innerText(), /mais de um time/);
    assert.match(await danilo.locator('a.wiki').getAttribute('href'), /\/Q8$/);
    assert.match(await danilo.locator('button.foto img').getAttribute('src'), /120px-Danilo/);
    assert.equal(await real.locator('.elenco li', { hasText: 'Pepe' }).locator('span.foto').count(), 1, 'sem foto: silhueta');
    await danilo.locator('button.foto').click();
    assert.match(await page.locator('dialog.foto-grande').innerText(), /Danilo/);
    await page.locator('dialog.foto-grande .fechar').click();
    assert.equal(await page.locator('#pistas li').count(), 0, 'ampliar a foto não escolhe a pista');
    assert.equal(await page.locator('.escolhido .foto img').count(), 1);
    await real.locator('.elenco li button:not(.foto)', { hasText: 'Pepe' }).click();
    assert.equal(await real.locator('.time').isDisabled(), true, 'um por time');
    assert.match(await real.locator('.time em').innerText(), /Pista: Pepe/);

    const selecao = time(page, 'Seleção Brasileira');
    await selecao.locator('.time').click();
    assert.deepEqual(await selecao.locator('.chip').allInnerTexts(), ['Todos', 'Copa do Mundo 2018', 'Copa do Mundo 2022']);
    await selecao.locator('.elenco li button:not(.foto)', { hasText: 'Oscar' }).click();
    assert.equal(await texto(page, '#faltam'), 'Falta 1 pista para o link ficar pronto.');
    await por(page, 'Porto', 'Quaresma');
    assert.equal(await texto(page, '#titulo-pistas'), '3 DE 5 PISTAS');
    assert.equal(await page.locator('#copiar-link').isVisible(), true);
    assert.equal(await texto(page, '#outras'), 'Cuidado: Danilo também jogou com todos eles, nesses mesmos times. Só Casemiro vale como resposta.');
    await por(page, 'São Paulo', 'Cícero');
    assert.equal(await page.locator('#outras').isVisible(), false);

    const antes = await pistas(page);
    await page.locator('#pistas li').nth(3).locator('[data-acao="subir"]').click();
    assert.deepEqual(await pistas(page), [antes[0], antes[1], antes[3], antes[2]]);
    await page.locator('#pistas li').filter({ hasText: 'Pepe' }).locator('[data-acao="tirar"]').click();
    assert.equal(await real.locator('.time').isDisabled(), false, 'tirou a pista, o time volta');
    await semRolagemLateral(page);

    const montadas = await pistas(page);
    assert.equal(new URL(page.url()).hash, '', 'o endereço da barra não entrega a resposta');
    await page.reload();
    await page.locator('#montagem:not([hidden])').waitFor();
    assert.deepEqual(await pistas(page), montadas, 'recarregar não perde a montagem');
    await page.locator('#trocar').click();
    assert.equal(await page.locator('#montagem').isVisible(), false);
    await misterioso(page);
    await por(page, 'Porto', 'Quaresma');
    await page.reload();
    await page.locator('#montagem:not([hidden])').waitFor();
    assert.deepEqual(await pistas(page), ['Ricardo Quaresma'], 'vale também para a montagem pela metade');
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

async function poucosTimes(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url);
  await chutar(page, 'Toni Kroos');
  await page.locator('#recado').filter({ hasText: 'são precisos 3' }).waitFor();
  assert.equal(await texto(page, '#recado'), 'Toni Kroos não serve: na nossa base, ele só tem companheiros em 1 time, e são precisos 3.');
  await chutar(page, 'James');
  await page.locator('#recado').filter({ hasText: 'James' }).waitFor();
  assert.equal(await page.locator('#montagem').isVisible(), false);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function criarEJogar(browser, url) {
  for (const modo of ['uma', 'todas']) {
    const { contexto, page, erros } = await entrar(browser, url, { viewport: CELULAR });
    await misterioso(page);
    await page.locator(`input[value="${modo}"]`).check();
    for (const [t, quem] of [['Manchester', 'Martial'], ['Porto', 'Quaresma'], ['São Paulo', 'Cícero']]) await por(page, t, quem);
    const montadas = await pistas(page);
    await page.locator('#copiar-codigo').click();
    await page.locator('#copiado').filter({ hasText: 'Copiado' }).waitFor();
    const codigo = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(codigo, /^[0-9A-Za-z]+$/);
    await page.locator('#copiar-link').click();
    await page.waitForFunction(async () => (await navigator.clipboard.readText()).includes('https'));
    const convite = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(convite, `De Cabeça · Companheiros\nEscolhi um jogador. Descubra quem é pelos companheiros dele:\nhttps://nathanxavier015.github.io/de-cabeca/companheiros/#desafio=${codigo}`);
    assert.ok(!convite.includes('Casemiro'), 'o convite não entrega a resposta');

    await page.goto(pasta(url));
    await page.locator('#pular').waitFor();
    await page.locator('#codigo-recebido').fill(modo === 'uma' ? codigo : convite);
    await page.locator('#abrir-codigo button').click();
    await page.locator('.olho').filter({ hasText: /desafio de um amigo/i }).waitFor();
    await page.locator('#pular').waitFor();
    assert.equal(await texto(page, '.pista >> nth=0 >> b'), montadas[0]);
    await semRolagemLateral(page);
    if (modo === 'uma') {
      assert.equal(await page.locator('.pista:not(.fechada)').count(), 1);
      await chutar(page, 'bruno');
      await page.reload();
      await page.locator('#pular').waitFor();
      assert.equal(await page.locator('.pista:not(.fechada)').count(), 2, 'recarregar não devolve chance');
      await chutar(page, 'casemiro');
      assert.match(await texto(page, '#como-foi'), /acertou na 2ª pista/);
    } else {
      assert.deepEqual(await pistas(page), montadas, 'todas de uma vez');
      assert.equal(await texto(page, '#pular'), 'Ver os clubes');
      for (const quem of ['bruno', 'modri', 'kroos']) await chutar(page, quem);
      await page.locator('#recado', { hasText: 'Toni Kroos não é ele: nunca jogou com nenhum deles. 3 chutes até agora.' }).waitFor();
      assert.match(await texto(page, '.palpite >> nth=2'), /Bruno Fernandes[\s\S]*Bate com 1 de 3/, 'com tudo aberto, todas as pistas contam');
      await chutar(page, 'casemiro');
      assert.match(await texto(page, '#como-foi'), /acertou no 4º chute/);
      assert.match(await texto(page, '.ingresso'), /Desafio de um amigo[\s\S]*Acertei no\s+4º chute[\s\S]*Pistas\s+3\s+Chutes\s+4/i);
      assert.match(decodeURIComponent(await page.locator('#whatsapp').getAttribute('href')), /desafio de um amigo\nAcertei no 4º chute 🟥🟥🟥🟩\nhttps/);
    }
    assert.equal(await texto(page, 'h1'), 'ERA O CASEMIRO!');
    assert.match(umaLinha(await texto(page, '#pistas')), /São Paulo · 2011 e 2012/);
    assert.equal(await page.locator('#sequencia').count(), 0, 'não conta na sequência');
    assert.equal(await page.evaluate(() => localStorage.getItem('decabeca:companheiros')), null, 'nem mexe no diário');
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

async function codigoRuim(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url, { onde: '', espera: '#pular' });
  await page.locator('#codigo-recebido').fill('abc123');
  await page.locator('#abrir-codigo button').click();
  assert.equal(await texto(page, '#codigo-ruim'), 'Esse código está incompleto ou errado.');
  assert.equal(await page.locator('#pular').count(), 1, 'a partida continua na tela');
  await page.goto(`${pasta(url)}#desafio=abc123`);
  await page.locator('h1', { hasText: /código incompleto ou errado/i }).waitFor();
  assert.deepEqual(erros, []);
  await contexto.close();
}

await rodar('criar', 8789, [montar, celularEstreito, poucosTimes, criarEJogar, codigoRuim]);
