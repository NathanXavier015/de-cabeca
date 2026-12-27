// testes/tela/mix-criar.mjs — uso: node testes/tela/mix-criar.mjs (porta 8793)
// Os escudos de teste e o que há em cada um: testes/apoio/escudos.js.
import assert from 'node:assert/strict';
import { lerAreas } from '../../js/mix/areas.js';
import { abrirReceita, escreverCodigo, escreverMontagem, lerCodigo, lerMontagem } from '../../js/mix/codigo.js';
import { comporGrade } from '../../js/mix/criacao.js';
import { areaEm, arquivosDeCriar } from '../apoio/escudos.js';
import { abrir, abrirDetalhes, anotarImagem, rodar } from './apoio.mjs';

const perto = (cor, esperada, folga = 6, recado = '') => assert.ok(cor.every((v, i) => Math.abs(v - esperada[i]) <= folga), `${recado} ${cor} ≠ ${esperada}`);
const [BRANCO, AMARELO, AZUL, COROA] = [[255, 255, 255, 255], [250, 210, 0, 255], [20, 60, 170, 255], [220, 170, 40, 255]];
const vermelho = (y) => [220 - y / 2, 20, 30, 255]; // o fundo do Q101, que escurece para baixo
const LETRA = { escudo: 'Q102', areas: [areaEm('Q102', 100, 100)], x: 100, y: 50, tamanho: 60, giro: 0, espelho: false }; // a caixa dela é 30×100

/** Roda `funcao(modulos, args)` em uma página do site, com os escudos de teste abertos. */
async function noSite(browser, url, funcao, args) {
  const { contexto, page, erros } = await abrir(browser, { width: 800, height: 600 });
  await page.goto(url);
  const resultado = await page.evaluate(async ([corpo, a]) => {
    const [pintura, criacao, areas, uiMix] = await Promise.all(['pintura', 'criacao', 'areas', 'ui-mix'].map((m) => import(`/js/mix/${m}.js`)));
    const abrirEscudo = async (id) => [id, { imagem: await uiMix.abrirImagem(`/img/mix/escudos/${id}.png`), areas: areas.lerAreas(await (await fetch(`/dados/mix/areas/${id}.json`)).json()) }];
    const escudos = Object.fromEntries(await Promise.all(['Q101', 'Q102', 'Q103', 'Q105'].map(abrirEscudo)));
    const ponto = (tela, x, y) => [...tela.getContext('2d').getImageData(Math.floor(x), Math.floor(y), 1, 1).data];
    return new Function('m', 'a', `return (${corpo})(m, a)`)({ ...pintura, ...criacao, ...uiMix, escudos, ponto }, a); // eslint-disable-line no-new-func
  }, [funcao.toString(), args]);
  assert.deepEqual(erros, []);
  await contexto.close();
  return resultado;
}

async function recortar(browser, url) {
  const r = await noSite(browser, url, ({ cortar, escudos, ponto }, { bola, letra }) => {
    const c = cortar(escudos.Q101.imagem, escudos.Q101.areas, bola);
    const l = cortar(escudos.Q102.imagem, escudos.Q102.areas, letra);
    return { bola: [c.width, c.height], canto: ponto(c, 1, 1), meio: ponto(c, c.width / 2, 8), miolo: ponto(c, c.width / 2, c.height / 2), letra: [l.width, l.height], cheia: ponto(l, 15, 50) };
  }, { bola: [areaEm('Q101', 100, 108)], letra: LETRA.areas });
  assert.ok(r.bola.every((n) => n >= 59 && n <= 62), `só a caixa da peça: ${r.bola}`);
  assert.equal(r.canto[3], 0, 'fora da peça não há nada');
  perto(r.meio, AMARELO);
  assert.equal(r.miolo[3], 0, 'o miolo não foi escolhido');
  assert.deepEqual(r.letra, [30, 100]);
  perto(r.cheia, BRANCO);
}

async function apagar(browser, url) {
  const [bola, miolo, quadrado] = [areaEm('Q101', 100, 108), areaEm('Q101', 100, 130), areaEm('Q101', 100, 50)];
  const r = await noSite(browser, url, ({ semAreas, escudos: { Q101 }, ponto }, { bola, miolo, quadrado, colunas }) => {
    const semBola = semAreas(Q101.imagem, Q101.areas, [[bola, miolo]]);
    const semNada = semAreas(Q101.imagem, Q101.areas, []);
    const furado = semAreas(Q101.imagem, Q101.areas, [[quadrado]]);
    return {
      tamanho: [semBola.width, semBola.height], coluna: colunas.map((y) => ponto(semBola, 100, y)), quadrado: ponto(semBola, 100, 50), fora: ponto(semBola, 3, 3),
      inteira: ponto(semNada, 100, 108), semQuadrado: ponto(furado, 100, 50), beira: ponto(furado, 60, 50),
    };
  }, { bola, miolo, quadrado, colunas: [95, 100, 101, 115, 130, 145, 160, 161, 165] });
  assert.deepEqual(r.tamanho, [200, 200]);
  r.coluna.forEach((cor, i) => perto(cor, vermelho([95, 100, 101, 115, 130, 145, 160, 161, 165][i]), 7, 'o buraco segue o degradê, sem fantasma na beira:'));
  perto(r.quadrado, BRANCO, 1, 'o resto não muda');
  assert.equal(r.fora[3], 0);
  perto(r.inteira, AMARELO, 1);
  perto(r.semQuadrado, vermelho(50), 10); // no meio de um buraco grande vale a mistura do que há em volta
  perto(r.beira, vermelho(50), 7);
}

async function montarMix(browser, url) {
  const coroa = { escudo: 'Q103', areas: [areaEm('Q103', 100, 100)], x: 150, y: 100, tamanho: 40, giro: 0, espelho: false };
  const listra = { escudo: 'Q105', areas: [areaEm('Q105', 60, 60)], x: 60, y: 160, tamanho: 80, giro: 90, espelho: false }; // deitada: 80×40
  const receita = { base: 'Q101', apagadas: [[areaEm('Q101', 100, 50)]], pecas: [LETRA, coroa, listra, { ...coroa, x: 220, y: 100 }] };
  const r = await noSite(browser, url, ({ pintarMix, comporGrade, escudos, ponto }, { receita, olhar }) => {
    const grade = comporGrade(receita, (e) => escudos[e].areas);
    const tela = pintarMix(receita, new Map(Object.entries(escudos).map(([id, e]) => [id, e.imagem])), (e) => escudos[e].areas, grade);
    const escala = tela.width / grade.lado;
    return { lado: [tela.width, tela.height], cores: olhar.map(([x, y]) => ponto(tela, (x - grade.x0) * escala, (y - grade.y0) * escala)) };
  }, { receita, olhar: [[100, 50], [75, 50], [150, 100], [60, 160], [30, 160], [60, 130], [100, 108], [232, 100], [205, 60]] });
  assert.deepEqual(r.lado, [1000, 1000]);
  const VERMELHA = [230, 30, 30, 255];
  [BRANCO, vermelho(50), COROA, VERMELHA, VERMELHA, vermelho(130), AMARELO, COROA].forEach((cor, i) => perto(r.cores[i], cor, 8, `ponto ${i}:`));
  assert.equal(r.cores[8][3], 0, 'fora da base é transparente');
}

// Uma janela que encolhe até quase sumir ainda pede um desenho: ele não pode dar erro.
async function pintarMinusculo(browser, url) {
  const desenhou = await noSite(browser, url, ({ pintar, cortar, escudos: { Q101, Q102 } }, { peca }) => {
    const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
    pintar(ctx, { base: cortar(Q101.imagem, Q101.areas, [1]), pecas: [{ peca, corte: cortar(Q102.imagem, Q102.areas, peca.areas) }], escala: 1 / 250, x0: 0, y0: 0 });
    return true;
  }, { peca: { ...LETRA, tamanho: 16 } });
  assert.equal(desenhou, true);
}

// A partida, o fim e a ampliação recebem um canvas como recebem uma imagem.
async function quadroDeCanvas(browser, url) {
  const r = await noSite(browser, url, ({ montarQuadro, ampliar, escudos: { Q102 }, ponto }, { letra }) => {
    const desenho = Object.assign(document.createElement('canvas'), { width: 400, height: 400 });
    desenho.getContext('2d').drawImage(Q102.imagem, 0, 0, 400, 400);
    const raiz = document.body.appendChild(document.createElement('div'));
    const quadro = montarQuadro(raiz, { imagem: desenho, valores: Q102.areas.valores, l: 200, a: 200, texto: 'Escudo misturado' });
    const [foto, acesa] = raiz.children;
    quadro.acender([letra]);
    const aceso = { letra: ponto(acesa, 200, 200), fundo: ponto(acesa, 60, 60), tamanho: [acesa.width, acesa.height] };
    ampliar(desenho, 'Escudo misturado');
    const grande = document.querySelector('.ampliado .rolagem').firstElementChild;
    return { papel: [foto.getAttribute('role'), foto.getAttribute('aria-label')], cor: ponto(foto, 60, 60), razao: raiz.style.getPropertyValue('--razao'), aceso, grande: [grande.getAttribute('aria-label'), ...ponto(grande, 200, 200)] };
  }, { letra: LETRA.areas[0] });
  assert.deepEqual(r.papel, ['img', 'Escudo misturado']);
  perto(r.cor, AZUL);
  assert.equal(r.razao, '1');
  assert.deepEqual(r.aceso.tamanho, [400, 400]);
  perto(r.aceso.letra, BRANCO);
  assert.equal(r.aceso.fundo[3], 0);
  assert.deepEqual(r.grande, ['Escudo misturado', ...BRANCO]);
}

// ---- Jogar um mix criado ----
const CELULAR = { width: 390, height: 844 };
const COMPUTADOR = { width: 1280, height: 900 };
const pasta = (url) => `${url.replace('index.html', '')}mix/`;
const arquivos = arquivosDeCriar();
const areasDe = (escudo) => lerAreas(arquivos[`areas/${escudo}.json`]);
// Base Manchester United sem o quadrado; Porto (letra), Real Madrid (coroa) e São Paulo (listra).
const MIX = {
  base: 'Q101', apagadas: [[areaEm('Q101', 100, 50)]],
  pecas: [LETRA, { ...LETRA, escudo: 'Q103', areas: [areaEm('Q103', 100, 100)], x: 160, y: 100, tamanho: 40 }, { ...LETRA, escudo: 'Q105', areas: [areaEm('Q105', 60, 60)], x: 40, y: 150, tamanho: 60 }],
};
const CODIGO = escreverCodigo(MIX, areasDe);

async function entrar(browser, url, { viewport = COMPUTADOR, onde = `#desafio=${CODIGO}`, espera = '#titulo, #erro-dados:not([hidden])', opcoes = {}, antes } = {}) {
  const aberto = await abrir(browser, viewport, { permissions: ['clipboard-read', 'clipboard-write'], ...opcoes });
  aberto.page.setDefaultTimeout(6000);
  await aberto.page.clock.install({ time: new Date('2027-01-05T15:00:00Z') });
  await antes?.(aberto.page);
  await aberto.page.goto(`${pasta(url)}${onde}`);
  await aberto.page.locator(espera).first().waitFor();
  return aberto;
}
const texto = (page, seletor) => page.locator(seletor).innerText();
const chutar = async (page, nome) => { await page.locator('#jogador').fill(nome); await page.locator('#jogador').press('Enter'); };
const recado = (page, esperado) => page.locator('#recado').filter({ hasText: esperado }).waitFor();
const semRolagemLateral = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rolagem lateral');
/** Toca em um ponto do mix, em pontos da base (o quadrado tem 12 de margem em volta de 10 a 190). */
async function tocar(page, x, y) {
  const c = await page.locator('#mix .foto-do-quadro').boundingBox();
  const lado = 180 + 24;
  await page.mouse.click(c.x + ((x - 10 + 12) / lado) * c.width, c.y + ((y - 10 + 12) / lado) * c.height);
}

async function jogarCriado(browser, url) {
  for (const viewport of [CELULAR, COMPUTADOR]) {
    const { contexto, page, erros } = await entrar(browser, url, { viewport, antes: anotarImagem });
    assert.match(await texto(page, '.olho'), /^mix de um amigo$/i);
    assert.equal(await texto(page, 'h1'), 'QUAIS TIMES ESTÃO AQUI?');
    assert.ok(!/\b4\b|quatro/i.test(await texto(page, '#tela')), 'nada entrega o total');
    await chutar(page, 'porto');
    await recado(page, 'Boa! E ainda tem mais.');
    await chutar(page, 'benfica');
    await recado(page, 'Benfica não está aqui. 1º erro de 6.');
    await page.locator('#dica').click();
    await tocar(page, 160, 100);
    await page.locator('#acender').click();
    assert.equal(await texto(page, 'h1'), 'FALTAM 3 TIMES');
    await page.reload();
    await page.locator('#titulo').waitFor();
    assert.equal(await texto(page, 'h1'), 'FALTAM 3 TIMES', 'recarregar volta de onde parou');
    for (const nome of ['real madrid', 'manchester united', 'são paulo']) await chutar(page, nome);
    assert.equal(await texto(page, 'h1'), 'VOCÊ ACHOU TODOS!');
    assert.deepEqual(await page.locator('.gabarito b').allInnerTexts(), ['Manchester United', 'Porto', 'Real Madrid', 'São Paulo']);
    assert.equal(await page.locator('.gabarito small').count(), 0, 'sem descrição das peças');
    await page.locator('.gabarito button').nth(3).click();
    await page.locator('#origem .original .aceso:visible').waitFor();
    assert.equal(await page.locator('#origem .olho').isVisible(), false);
    const cor = await page.locator('#origem .original .aceso').evaluate((c) => [[60, 60], [150, 150]].map(([x, y]) => [...c.getContext('2d').getImageData(x, y, 1, 1).data]));
    perto(cor[0], [230, 30, 30, 255]);
    assert.equal(cor[1][3], 0, 'só a parte usada acende');
    await page.locator('#origem .dlg-fechar').click();
    await page.locator('.gabarito button').nth(0).click();
    await page.locator('#origem .original .aceso:visible').waitFor();
    assert.deepEqual(await page.locator('#origem .original .aceso').evaluate((c) => [[20, 20], [100, 50]].map(([x, y]) => c.getContext('2d').getImageData(x, y, 1, 1).data[3])), [255, 0], 'da base, o que saiu não conta');
    await page.locator('#origem .dlg-fechar').click();

    // Com detalhes, na ordem e com a hora da dica, que sobreviveu ao recarregar. Sem descrição, a peça acesa é a do time.
    const { escritos, tamanho, arquivo } = await abrirDetalhes(page);
    assert.equal(arquivo, 'de-cabeca-mix-de-um-amigo-detalhes.png');
    assert.ok(tamanho[1] > 1100, `${tamanho}`);
    assert.match(escritos, /COMPLETEI O MIX! \| 1 erro, com dica \| MEUS CHUTES \| 1 \| Porto \| 2 \| Benfica \| Pedi a dica: faltavam 3\. Peça acesa: Real Madrid \| 3 \| Real Madrid \| 4 \| Manchester United \| 5 \| São Paulo \| Jogue em/);
    await page.keyboard.press('Escape');

    assert.equal(await page.locator('.numeros').count(), 0, 'não conta na sequência');
    assert.equal(await page.evaluate(() => localStorage.getItem('decabeca:mix')), null, 'nem mexe no diário');
    assert.match(await texto(page, '.ingresso'), /mix de um amigo[\s\S]*completei o mix com\s+1 erro/i);
    await page.locator('#copiar').click();
    await page.locator('#copiado').filter({ hasText: 'Copiado' }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), `De Cabeça · Mix de um amigo\nCompletei o mix! ${'🟩'.repeat(10)} 1 erro, com dica\nhttps://nathanxavier015.github.io/de-cabeca/mix/#desafio=${CODIGO}`);
    assert.equal(await page.locator('.ligacoes a', { hasText: 'Criar o meu mix' }).getAttribute('href'), 'criar.html');
    await semRolagemLateral(page);
    await page.locator('.ligacoes a', { hasText: 'Jogar o mix de hoje' }).click();
    await page.locator('.olho').filter({ hasText: /nº 7/i }).waitFor();
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

async function imagemDoCriado(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url, { antes: (p) => p.addInitScript(([chave, valor]) => localStorage.setItem(chave, valor), ['decabeca:mix:criados', JSON.stringify({ [CODIGO]: { mix: 'Q101+Q102+Q103+Q105', chutes: ['Q101', 'Q102', 'Q103', 'Q105'], dica: null, desistiu: false, resultado: { achados: 4, total: 4, erros: 0, dica: false, completo: true, desistiu: false } } })]) });
  await page.locator('#imagem').click();
  await page.locator('#dialogo-imagem canvas').waitFor();
  await page.waitForFunction(() => { const c = document.querySelector('#dialogo-imagem canvas'); return c.width > 500 && c.getContext('2d').getImageData(c.width / 2, c.height * 0.33, 1, 1).data[3] === 255; });
  const cores = await page.locator('#dialogo-imagem canvas').evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height / 2).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 210 && d[i + 1] > 150 && d[i + 1] < 190 && d[i + 2] < 70) n++; return n; });
  assert.ok(cores > 1000, `a coroa aparece na imagem: ${cores} pontos`);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function codigoDeAmigo(browser, url) {
  const { contexto, page, erros } = await entrar(browser, url, { onde: '' });
  await page.locator('#codigo-recebido').fill('abc123');
  await page.locator('#abrir-codigo button').click();
  await page.locator('#codigo-ruim', { hasText: 'Esse código está incompleto ou errado.' }).waitFor();
  assert.equal(await page.locator('#jogador').count(), 1, 'a partida do dia continua na tela');
  await page.locator('#codigo-recebido').fill(`De Cabeça · Mix de escudos\nhttps://nathanxavier015.github.io/de-cabeca/mix/#desafio=${CODIGO}`);
  await page.locator('#abrir-codigo button').click();
  await page.locator('.olho').filter({ hasText: /mix de um amigo/i }).waitFor();
  for (const ruim of ['abc123', CODIGO.slice(0, -2)]) {
    await page.goto(`${pasta(url)}#desafio=${ruim}`);
    await page.locator('h1', { hasText: /código incompleto ou errado/i }).waitFor();
  }
  // Um time que não está mais na lista de chutes.
  const semNome = escreverCodigo({ ...MIX, pecas: MIX.pecas.map((p) => ({ ...p, escudo: p.escudo === 'Q103' ? 'Q999' : p.escudo })) }, (e) => areasDe(e === 'Q999' ? 'Q103' : e));
  await page.goto(`${pasta(url)}#desafio=${semNome}`);
  await page.locator('h1', { hasText: /este mix não abre mais/i }).waitFor();
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function escudoQueNaoCarrega(browser, url) {
  let falhar = true;
  const { contexto, page } = await entrar(browser, url, { antes: (p) => p.route('**/img/mix/escudos/Q103.png', (r) => (falhar ? r.abort() : r.continue())) });
  assert.match(await texto(page, '#erro-dados'), /Não foi possível carregar o mix/);
  falhar = false;
  await page.locator('#erro-dados button').click();
  await page.locator('#titulo').waitFor();
  assert.equal(await texto(page, 'h1'), 'QUAIS TIMES ESTÃO AQUI?');
  await contexto.close();
}

/** Abrir um link é demorado pela internet ou, no celular simples, pela conta: nos dois casos o aviso vem antes. */
async function abrindoComAviso(browser, url) {
  for (const demora of [0, 1200]) {
    const { contexto, page, erros } = await abrir(browser, CELULAR);
    await page.addInitScript(() => { // o que a tela mostrou em cada quadro desenhado
      window.quadros = [];
      const olhar = () => { window.quadros.push(document.querySelector('#tela')?.innerText ?? ''); requestAnimationFrame(olhar); };
      requestAnimationFrame(olhar);
    });
    await page.route('**/dados/mix/areas/*.json', async (r) => { await new Promise((ok) => setTimeout(ok, demora)); await r.continue(); });
    await page.goto(`${pasta(url)}#desafio=${CODIGO}`);
    await page.locator('#titulo').waitFor();
    assert.ok(await page.evaluate(() => window.quadros.includes('Abrindo o mix…')), `sem aviso, com demora de ${demora} ms`);
    assert.equal(await page.locator('#tela', { hasText: 'Abrindo' }).count(), 0);
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

/** Um mix que a tela de criar não deixaria mandar hoje, mas que alguém já mandou. */
async function linkDeRegraAntiga(browser, url) {
  const beirada = { base: 'Q101', apagadas: [], pecas: [{ ...LETRA, x: 60, y: 100, tamanho: 40 }, { escudo: 'Q103', areas: [areaEm('Q103', 100, 100)], x: 60, y: 102, tamanho: 42, giro: 0, espelho: false }] };
  const { visiveis } = comporGrade(beirada, areasDe);
  assert.ok(visiveis[0] > 0 && visiveis[0] < 40, `só uma beirada do Porto: ${visiveis}`);
  const { contexto, page, erros } = await entrar(browser, url, { onde: `#desafio=${escreverCodigo(beirada, areasDe)}` });
  assert.equal(await texto(page, 'h1'), 'QUAIS TIMES ESTÃO AQUI?');
  assert.deepEqual(erros, []);
  await contexto.close();
}

// ---- Criar ----
const RASCUNHO = 'decabeca:mix:montagem';
const criar = (browser, url, o = {}) => entrar(browser, url, { onde: 'criar.html', espera: '#jogador, #mesa canvas, #erro-dados:not([hidden])', ...o });
const comRascunho = (receita) => (p) => p.addInitScript(([chave, valor]) => { if (!localStorage.getItem(chave)) localStorage.setItem(chave, valor); }, [RASCUNHO, JSON.stringify(receita)]);
/** A conta de quem aparece no mix terminou? Só então o recado e o link valem. */
const conferido = (page) => page.locator('#passo-mix:not([hidden]) #caixa-mandar:not([inert])').waitFor({ state: 'attached' });
const rascunho = (page) => page.evaluate((chave) => JSON.parse(localStorage.getItem(chave)), RASCUNHO);
/** O lugar na tela de um ponto do escudo aberto no recorte (200×200) ou da mesa (a base com 24 pontos de margem). */
async function lugarDe(page, seletor, x, y, [x0, lado]) {
  await page.locator(seletor).scrollIntoViewIfNeeded();
  const c = await page.locator(seletor).boundingBox();
  return [c.x + ((x - x0) / lado) * c.width, c.y + ((y - x0) / lado) * c.height];
}
const noRecorte = (page, x, y) => lugarDe(page, '.recorte .foto-do-quadro', x, y, [0, 200]);
const naMesa = (page, x, y) => lugarDe(page, '#mesa canvas', x, y, [-24, 248]);
const tocarRecorte = async (page, x, y) => page.mouse.click(...await noRecorte(page, x, y));
const corDaMesa = (page, x, y) => page.locator('#mesa canvas').evaluate((c, [fx, fy]) => [...c.getContext('2d').getImageData(Math.round(fx * c.width), Math.round(fy * c.height), 1, 1).data], [(x + 24) / 248, (y + 24) / 248]);
const acesos = (page, pontos) => page.locator('.recorte .aceso').evaluate((c, ps) => ps.map(([x, y]) => !c.hidden && c.getContext('2d').getImageData(x, y, 1, 1).data[3] > 0), pontos);
async function escolherClube(page, nome) {
  await page.locator('#jogador').fill(nome);
  await page.locator('#jogador').press('Enter');
}
/** Do botão da mesa até a peça posta: o clube e o ponto do escudo dele. */
async function pegar(page, clube, x, y) {
  await escolherClube(page, clube);
  await page.locator('.recorte .foto-do-quadro').waitFor();
  await tocarRecorte(page, x, y);
  await page.locator('#usar').click();
}
async function arrastar(page, de, ate) {
  await page.mouse.move(...await naMesa(page, ...de));
  await page.mouse.down();
  await page.mouse.move(...await naMesa(page, (de[0] + ate[0]) / 2, (de[1] + ate[1]) / 2));
  await page.mouse.move(...await naMesa(page, ...ate));
  await page.mouse.up();
}

async function montarDoComeco(browser, url) {
  for (const viewport of [COMPUTADOR, CELULAR]) {
    const { contexto, page, erros } = await criar(browser, url, { viewport });
    assert.equal(await page.locator('#passo-mix').isVisible(), false);
    assert.equal(await page.locator('.clubes button').count(), 5, 'os mais conhecidos à mostra');
    await page.locator('.clubes button', { hasText: 'Manchester United' }).click();
    await page.locator('#mesa canvas').waitFor();
    await conferido(page);
    assert.match(await texto(page, '#faltam'), /Faltam 2 times/);
    await semRolagemLateral(page);

    // Troca: a letra do Porto entra no lugar do quadrado branco, do tamanho que cabe.
    await page.locator('#trocar-parte').click();
    await page.locator('.recorte .foto-do-quadro').waitFor();
    assert.equal(await page.locator('#usar').isDisabled(), true);
    await tocarRecorte(page, 100, 50);
    await semRolagemLateral(page);
    await page.locator('#usar').click();
    await pegar(page, 'porto', 100, 100);
    await page.locator('.recorte').waitFor({ state: 'hidden' });
    assert.deepEqual((await rascunho(page)).pecas, [{ escudo: 'Q102', areas: LETRA.areas, x: 100, y: 50, tamanho: 40, giro: 0, espelho: false }]);
    perto(await corDaMesa(page, 100, 50), BRANCO);
    perto(await corDaMesa(page, 75, 50), vermelho(50), 12, 'o quadrado saiu:');
    assert.match(await texto(page, '#peca-nome'), /porto/i);
    await conferido(page);
    assert.match(await texto(page, '#faltam'), /Falta 1 time/);

    // Solta: entra no meio, a pessoa leva para o lado e repete do outro.
    await page.locator('#por').click();
    await pegar(page, 'real madrid', 100, 100);
    perto(await corDaMesa(page, 100, 100), COROA);
    await arrastar(page, [100, 100], [45, 110]);
    perto(await corDaMesa(page, 45, 110), COROA);
    await page.locator('[data-acao="repetir"]').click();
    perto(await corDaMesa(page, 155, 110), COROA);
    const { pecas } = await rascunho(page);
    assert.deepEqual([pecas.length, pecas[1].x + pecas[2].x, pecas[1].y - pecas[2].y, pecas[2].espelho], [3, 200, 0, true], 'simétrica');

    // O link abre a mesma receita.
    await conferido(page);
    assert.equal(await page.locator('#mandar').isVisible(), true);
    const codigo = await texto(page, '#codigo');
    assert.deepEqual(abrirReceita(lerCodigo(codigo), areasDe), await rascunho(page));
    await page.locator('#copiar-link').click();
    await page.locator('#copiado').filter({ hasText: 'Copiado' }).waitFor();
    const convite = await page.evaluate(() => navigator.clipboard.readText());
    assert.ok(convite.endsWith(`mix/#desafio=${codigo}`) && !/porto|madrid|manchester|\b3\b/i.test(convite.split('https')[0]), convite);
    assert.equal(await page.locator('#testar').getAttribute('href'), `./#desafio=${codigo}`);
    await semRolagemLateral(page);
    await page.goto(`${pasta(url)}#desafio=${codigo}`);
    await page.locator('.olho').filter({ hasText: /mix de um amigo/i }).waitFor();
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

async function soTeclado(browser, url) {
  const { contexto, page, erros } = await criar(browser, url);
  await page.keyboard.type('manchester');
  await page.keyboard.press('Enter');
  await page.locator('#mesa canvas').waitFor();
  await page.locator('#por').focus();
  await page.keyboard.press('Enter');
  await page.locator('.recorte #jogador').waitFor();
  await page.keyboard.type('porto');
  await page.keyboard.press('Enter');
  await page.locator('.recorte .foto-do-quadro').waitFor();
  await page.keyboard.press('ArrowRight'); // entra na primeira parada
  assert.equal(await page.locator('.recorte .anel').isVisible(), true);
  for (const seta of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { // até acender só a letra
    await page.keyboard.press('Enter');
    const [letra, fundo] = await acesos(page, [[100, 100], [30, 30]]);
    if (letra && !fundo) break;
    await page.keyboard.press('Enter'); // era o fundo: tira
    await page.keyboard.press(seta);
  }
  assert.deepEqual(await acesos(page, [[100, 100], [30, 30]]), [true, false]);
  await page.locator('.recorte .recado', { hasText: /Enter/ }).waitFor(); // recado repetido some por um quadro, para ser lido de novo
  await page.locator('#usar').focus();
  await page.keyboard.press('Enter');
  await page.locator('.recorte').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains('mesa')), true, 'o foco vai para a mesa, com a peça escolhida');
  const antes = (await rascunho(page)).pecas[0];
  for (const tecla of ['ArrowRight', 'ArrowRight', 'Shift+ArrowDown', 'ArrowLeft']) await page.keyboard.press(tecla);
  const depois = (await rascunho(page)).pecas[0];
  assert.deepEqual([depois.x - antes.x, depois.y - antes.y], [1, 10]);
  await page.locator('#giro').focus();
  for (let k = 0; k < 3; k++) await page.keyboard.press('ArrowRight');
  await page.locator('#tamanho').focus();
  await page.keyboard.press('ArrowLeft');
  const mexida = (await rascunho(page)).pecas[0];
  assert.equal(mexida.giro, 6);
  assert.ok(mexida.tamanho < depois.tamanho);
  await page.locator('.mesa').focus();
  await page.keyboard.press('Delete');
  assert.deepEqual((await rascunho(page)).pecas, []);
  await page.keyboard.press('Control+z');
  assert.equal((await rascunho(page)).pecas.length, 1);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function recorte(browser, url) {
  const { contexto, page, erros } = await criar(browser, url, { viewport: CELULAR });
  await escolherClube(page, 'porto');
  await page.locator('#por').click();
  await escolherClube(page, 'manchester');
  await page.locator('.recorte .foto-do-quadro').waitFor();
  const [BOLA, NO_MIOLO, QUADRADO, FUNDO] = [[100, 108], [100, 130], [100, 50], [30, 100]];
  const estado = () => acesos(page, [BOLA, NO_MIOLO, QUADRADO, FUNDO]);
  await tocarRecorte(page, ...BOLA);
  assert.deepEqual(await estado(), [true, true, false, false], 'a bola vem com o miolo');
  await tocarRecorte(page, ...NO_MIOLO);
  assert.deepEqual(await estado(), [true, false, false, false], 'tocar no que está aceso tira');
  await tocarRecorte(page, ...BOLA);
  assert.deepEqual(await estado(), [false, false, false, false]);
  await page.locator('#com-dentro').uncheck();
  await tocarRecorte(page, ...BOLA);
  assert.deepEqual(await estado(), [true, false, false, false], 'sem o que está dentro');
  await page.locator('#limpar').click();
  assert.deepEqual([await estado(), await page.locator('#usar').isDisabled()], [[false, false, false, false], true]);
  await tocarRecorte(page, ...NO_MIOLO);
  await page.locator('#em-volta').click();
  assert.deepEqual(await estado(), [true, true, false, false], 'o miolo pega a bola em volta');
  await page.locator('#limpar').click();
  await page.mouse.move(...await noRecorte(page, 60, 80)); // arrasta do fundo até o miolo da bola
  await page.mouse.down();
  await page.mouse.move(...await noRecorte(page, 80, 105));
  await page.mouse.move(...await noRecorte(page, 100, 130)); // o mouse pula: vale também o caminho
  await page.mouse.up();
  assert.deepEqual(await estado(), [false, true, false, false], 'arrastar soma as partes pequenas do caminho; a bola inteira e o fundo pedem um toque');
  await page.locator('#limpar').click();
  await page.mouse.move(...await noRecorte(page, 95, 50)); // o toque que escorrega em cima de uma parte grande ainda é um toque
  await page.mouse.down();
  await page.mouse.move(...await noRecorte(page, 105, 52));
  await page.mouse.up();
  assert.deepEqual(await estado(), [false, false, true, false]);
  await semRolagemLateral(page);

  await page.locator('#outro-escudo').click();
  assert.equal(await page.locator('.recorte #jogador').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.recorte').isVisible(), false);
  assert.deepEqual((await rascunho(page)).pecas, [], 'fechar não põe nada');
  // A parte que já saiu da base não volta a ser escolhida.
  await page.locator('#apagar-parte').click();
  await page.locator('.recorte .foto-do-quadro').waitFor();
  await tocarRecorte(page, 100, 100);
  await page.locator('#usar').click();
  await page.locator('.recorte').waitFor({ state: 'hidden' });
  perto(await corDaMesa(page, 100, 100), AZUL, 8);
  await page.locator('#apagar-parte').click();
  await page.locator('.recorte .foto-do-quadro').waitFor();
  await tocarRecorte(page, 100, 100);
  assert.deepEqual(await acesos(page, [[100, 100], [30, 30]]), [true, true], 'agora ali é o fundo');
  await page.locator('.recorte .dlg-fechar').click();
  await page.locator('#pecas button', { hasText: 'Devolver' }).click();
  perto(await corDaMesa(page, 100, 100), BRANCO);
  assert.deepEqual(erros, []);
  await contexto.close();
}

const PECA = (escudo, x, y, tamanho, ponto) => ({ escudo, areas: [areaEm(escudo, ...ponto)], x, y, tamanho, giro: 0, espelho: false });
const TRES = { base: 'Q101', apagadas: [], pecas: [PECA('Q102', 60, 100, 40, [100, 100]), PECA('Q103', 60, 100, 100, [100, 100])] };

async function pecaEscondida(browser, url) {
  const { contexto, page, erros } = await criar(browser, url, { antes: comRascunho(TRES) });
  await page.locator('#mesa canvas').waitFor();
  await conferido(page);
  assert.match(await texto(page, '#faltam'), /não dá para ver uma peça: .*Porto/);
  await conferido(page);
  assert.equal(await page.locator('#mandar').isVisible(), false);
  await page.locator('#pecas .escolher', { hasText: 'Real Madrid' }).click();
  await page.locator('[data-acao="tras"]').click();
  await conferido(page);
  assert.deepEqual([await page.locator('#mandar').isVisible(), await texto(page, '#faltam')], [true, '']);
  await page.locator('[data-acao="frente"]').click();
  await conferido(page);
  assert.equal(await page.locator('#mandar').isVisible(), false);
  await page.locator('[data-acao="excluir"]').click();
  await conferido(page);
  assert.match(await texto(page, '#faltam'), /Falta 1 time/);
  assert.deepEqual(erros, []);
  await contexto.close();
}

/** O controle que volta para onde estava não avisa que terminou (o navegador só avisa se o valor mudou). */
async function desfazerDepoisDoControle(browser, url) {
  const { contexto, page, erros } = await criar(browser, url, { antes: comRascunho({ ...TRES, pecas: [TRES.pecas[0]] }) });
  await page.locator('#mesa canvas').waitFor();
  const inicio = await rascunho(page);
  const experimentar = async (id) => {
    await page.locator('#pecas .escolher', { hasText: 'Porto' }).click();
    await page.locator(id).scrollIntoViewIfNeeded();
    const valor = await page.locator(id).inputValue();
    const c = await page.locator(id).boundingBox();
    const [menor, maior] = await page.locator(id).evaluate((r) => [Number(r.min), Number(r.max)]);
    const x = c.x + 8 + ((valor - menor) / (maior - menor)) * (c.width - 16);
    await page.mouse.move(x, c.y + c.height / 2);
    await page.mouse.down();
    await page.mouse.move(x + 60, c.y + c.height / 2, { steps: 3 });
    assert.notEqual(await page.locator(id).inputValue(), valor);
    await page.mouse.move(x, c.y + c.height / 2, { steps: 3 });
    await page.mouse.up();
    assert.equal(await page.locator(id).inputValue(), valor, 'voltou ao começo');
  };
  await experimentar('#giro');
  assert.equal(await page.locator('#desfazer').isDisabled(), true, 'nada mudou: não há o que desfazer');
  await page.locator('[data-acao="excluir"]').click();
  await page.locator('#desfazer').click();
  assert.deepEqual(await rascunho(page), inicio, 'a peça excluída volta');
  await experimentar('#giro');
  await page.locator('[data-acao="espelhar"]').click();
  await page.keyboard.press('Control+z');
  assert.deepEqual(await rascunho(page), inicio);
  // Desfazer no meio de um arrasto: a peça volta, e o resto do arrasto não vale.
  await page.mouse.move(...await naMesa(page, 60, 100));
  await page.mouse.down();
  await page.mouse.move(...await naMesa(page, 80, 110), { steps: 3 });
  await page.keyboard.press('Control+z');
  await page.mouse.move(...await naMesa(page, 120, 120), { steps: 3 });
  await page.mouse.up();
  assert.deepEqual(await rascunho(page), inicio);
  assert.deepEqual(erros, []);
  await contexto.close();
}

/** O desenho muda na hora; a conta de quem aparece vem depois, e até lá não dá para mandar o link de antes. */
async function conferirDepois(browser, url) {
  const { contexto, page, erros } = await criar(browser, url, { antes: comRascunho({ ...TRES, pecas: [TRES.pecas[0], { ...TRES.pecas[1], x: 150 }] }) });
  await conferido(page);
  const antes = await texto(page, '#codigo');
  await page.locator('#pecas .escolher', { hasText: 'Porto' }).click();
  const naHora = await page.evaluate((chave) => {
    document.querySelector('[data-acao="espelhar"]').click();
    document.querySelector('[data-acao="espelhar"]').click();
    document.querySelector('[data-acao="tras"]').click();
    document.querySelector('[data-acao="espelhar"]').click();
    return { parado: document.querySelector('#caixa-mandar').inert, codigo: document.querySelector('#codigo').textContent, espelho: JSON.parse(localStorage.getItem(chave)).pecas[0].espelho };
  }, RASCUNHO);
  assert.deepEqual(naHora, { parado: true, codigo: antes, espelho: true }, 'o rascunho já mudou e o link de antes não dá para usar');
  await conferido(page);
  assert.deepEqual(abrirReceita(lerCodigo(await texto(page, '#codigo')), areasDe), await rascunho(page));
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function voltarERecarregar(browser, url) {
  const { contexto, page, erros } = await criar(browser, url, { antes: comRascunho({ ...TRES, pecas: [TRES.pecas[0]] }) });
  await page.locator('#mesa canvas').waitFor();
  await page.locator('#pecas .escolher', { hasText: 'Porto' }).click();
  await arrastar(page, [60, 100], [40, 60]);
  await page.locator('[data-acao="espelhar"]').click();
  // As alças: a de tamanho estica, a de giro gira.
  const alca = async (qual, dx, dy) => { const c = await page.locator(`[data-alca="${qual}"]`).boundingBox(); const [x, y] = [c.x + c.width / 2, c.y + c.height / 2]; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up(); };
  const antes = (await rascunho(page)).pecas[0];
  await alca('tamanho', 40, 60);
  await alca('giro', 80, 60);
  const mexida = await rascunho(page);
  assert.ok(mexida.pecas[0].tamanho > antes.tamanho + 10 && mexida.pecas[0].giro > 20 && mexida.pecas[0].giro < 180, JSON.stringify(mexida.pecas[0]));
  await page.reload();
  await page.locator('#mesa canvas').waitFor();
  assert.deepEqual(await rascunho(page), mexida, 'recarregar não perde nada');
  await page.locator('#pecas .escolher', { hasText: 'Porto' }).click();
  await page.locator('[data-acao="excluir"]').click();
  await page.locator('#desfazer').click();
  assert.deepEqual(await rascunho(page), mexida);
  assert.equal(await page.locator('#desfazer').isDisabled(), true);
  // Começar outro pergunta antes.
  page.once('dialog', (d) => d.dismiss());
  await page.locator('#outro').click();
  assert.equal(await page.locator('#passo-mix').isVisible(), true);
  page.once('dialog', (d) => d.accept());
  await page.locator('#outro').click();
  assert.equal(await page.locator('#passo-base').isVisible(), true);
  assert.equal(await rascunho(page), null);
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function peloToque(browser, url) {
  for (const largura of [320, 390]) {
    const { contexto, page, erros } = await criar(browser, url, { viewport: { width: largura, height: 700 }, opcoes: { hasTouch: true, colorScheme: 'dark' }, antes: comRascunho(TRES) });
    await page.locator('#mesa canvas').waitFor();
    await page.touchscreen.tap(...await naMesa(page, 60, 100));
    assert.match(await texto(page, '#peca-nome'), /real madrid/i, 'a da frente');
    await semRolagemLateral(page);
    await page.touchscreen.tap(...await naMesa(page, 190, 190));
    assert.equal(await page.locator('#com-peca').isVisible(), false, 'tocar fora solta');
    await page.locator('#por').tap();
    await page.locator('.recorte .clubes button', { hasText: 'Benfica' }).tap();
    await page.locator('.recorte .foto-do-quadro').waitFor();
    await page.touchscreen.tap(...await noRecorte(page, 130, 80));
    assert.deepEqual(await acesos(page, [[130, 80]]), [true]);
    const [corpo, janela] = await page.locator('.recorte').evaluate((d) => [d.scrollWidth, d.clientWidth]);
    assert.ok(corpo <= janela, 'rolagem lateral na janela');
    await page.locator('#usar').tap();
    assert.match(await texto(page, '#peca-nome'), /benfica/i);
    assert.deepEqual(erros, []);
    await contexto.close();
  }
}

/** Quem não lembra dos escudos de cabeça procura pela liga ou pelo que há neles. */
async function filtrar(browser, url) {
  const mostrados = (page) => page.locator('.clubes button').allInnerTexts();
  for (const viewport of [COMPUTADOR, CELULAR]) {
    const { contexto, page, erros } = await criar(browser, url, { viewport });
    const [liga, elemento] = [page.getByLabel('Liga'), page.getByLabel('No escudo')];
    assert.equal((await mostrados(page)).length, 5);
    assert.equal(await page.locator('.limpar-filtros').isVisible(), false);
    await liga.selectOption({ label: 'Liga Portugal (2)' });
    assert.deepEqual(await mostrados(page), ['Porto', 'Benfica']);
    assert.equal(await texto(page, '.achados span'), '2 escudos');
    assert.deepEqual(await elemento.locator('option').evaluateAll((l) => l.map((o) => [o.textContent, o.disabled])),
      [['Qualquer coisa', false], ['Pássaros (1)', false], ['Bola (0)', true], ['Coroa (0)', true], ['Iniciais (2)', false]], 'só dá para escolher o que tem escudo');
    await elemento.selectOption('Pássaros');
    assert.deepEqual(await mostrados(page), ['Benfica']);
    assert.equal(await texto(page, '.achados span'), '1 escudo');
    assert.equal(await liga.locator('option', { hasText: 'Portugal' }).textContent(), 'Liga Portugal (1)');
    await semRolagemLateral(page);
    await page.locator('.clubes button').click();
    await page.locator('#mesa canvas').waitFor();
    assert.equal((await rascunho(page)).base, 'Q113');

    // Nas peças, o filtro é outro, e fica de uma peça para a outra.
    await page.locator('#por').click();
    assert.deepEqual([await liga.inputValue(), await elemento.inputValue()], ['', '']);
    await elemento.selectOption('Bola');
    assert.deepEqual(await mostrados(page), ['Manchester United']);
    const [corpo, janela] = await page.locator('.recorte').evaluate((d) => [d.scrollWidth, d.clientWidth]);
    assert.ok(corpo <= janela, 'rolagem lateral na janela');
    await page.locator('.clubes button').click();
    await page.locator('#outro-escudo').click();
    assert.equal(await elemento.inputValue(), 'Bola');
    assert.deepEqual(await mostrados(page), ['Manchester United']);
    await page.locator('.limpar-filtros').click();
    assert.equal((await mostrados(page)).length, 5, 'de volta aos conhecidos');
    assert.equal(await texto(page, '.achados span'), '');
    assert.equal(await elemento.evaluate((e) => e === document.activeElement || e.closest('.filtros').contains(document.activeElement)), true, 'o foco não se perde');
    assert.deepEqual(erros, []);
    await contexto.close();
  }

  // Sem a lista dos filtros, a tela funciona como antes.
  const sem = await criar(browser, url, { antes: (page) => page.route('**/filtros.json', (r) => r.abort()) });
  assert.equal(await sem.page.locator('.filtros').count(), 0);
  assert.equal((await mostrados(sem.page)).length, 5);
  await sem.contexto.close();
}

/** O link de continuar leva a montagem para outro navegador, mesmo antes de dar para mandar. */
async function continuarPeloLink(browser, url) {
  const naBarra = (page) => page.evaluate(() => location.hash);
  const aberta = (page) => page.locator('#mesa canvas').waitFor();
  const codigoDe = (link) => link.split('#montagem=')[1];
  const DOIS = { ...TRES, pecas: TRES.pecas.slice(0, 1) };
  for (const viewport of [COMPUTADOR, CELULAR]) {
    const daqui = await criar(browser, url, { viewport, antes: comRascunho(DOIS) });
    await aberta(daqui.page);
    await conferido(daqui.page);
    assert.equal(await daqui.page.locator('#mandar').isVisible(), false, 'ainda não dá para mandar');
    await daqui.page.locator('#guardar-link').click();
    await daqui.page.locator('#guardado').filter({ hasText: 'Copiado' }).waitFor();
    await semRolagemLateral(daqui.page);
    const link = await daqui.page.evaluate(() => navigator.clipboard.readText());
    assert.match(link, /^https:\/\/\S+\/mix\/criar\.html#montagem=[0-9A-Za-z]+$/, 'só o endereço');
    assert.deepEqual(abrirReceita(lerMontagem(codigoDe(link)), areasDe), DOIS);
    // Mudou depois: o link copiado ficou para trás, e o recado de copiado sai.
    await daqui.page.locator('#pecas .escolher').first().click();
    await daqui.page.locator('[data-acao="espelhar"]').click();
    assert.equal(await texto(daqui.page, '#guardado'), '');
    assert.deepEqual(daqui.erros, []);
    await daqui.contexto.close();

    const la = await criar(browser, url, { viewport, onde: `criar.html#montagem=${codigoDe(link)}` });
    await aberta(la.page);
    assert.deepEqual(await rascunho(la.page), DOIS, 'fica guardada neste também');
    assert.equal(await naBarra(la.page), '', 'a barra de endereço não entrega a resposta');
    await la.page.locator('#pecas .escolher').first().click();
    await la.page.locator('[data-acao="espelhar"]').click();
    const mexida = await rascunho(la.page);
    assert.equal(mexida.pecas[0].espelho, true);
    await la.page.reload();
    await aberta(la.page);
    assert.deepEqual(await rascunho(la.page), mexida, 'recarregar não volta ao que veio no link');
    assert.deepEqual(la.erros, []);
    await la.contexto.close();
  }

  // Já havia outra montagem aqui: pergunta antes de trocar. A mesma, ou só uma base escolhida, não pergunta.
  const OUTRA = { base: 'Q113', apagadas: [], pecas: [{ ...LETRA, x: 80 }] };
  const abrirCom = async (guardada, resposta) => {
    const perguntas = [];
    const o = await criar(browser, url, {
      onde: `criar.html#montagem=${escreverMontagem(DOIS, areasDe)}`,
      antes: async (page) => { await comRascunho(guardada)(page); page.on('dialog', (d) => { perguntas.push(d.message()); return resposta ? d.accept() : d.dismiss(); }); },
    });
    await aberta(o.page);
    const fim = { perguntas: perguntas.length, base: (await rascunho(o.page)).base, barra: await naBarra(o.page) };
    assert.deepEqual(o.erros, []);
    await o.contexto.close();
    return fim;
  };
  assert.deepEqual(await abrirCom(OUTRA, true), { perguntas: 1, base: 'Q101', barra: '' });
  assert.deepEqual(await abrirCom(OUTRA, false), { perguntas: 1, base: 'Q113', barra: '' });
  assert.deepEqual(await abrirCom(DOIS, false), { perguntas: 0, base: 'Q101', barra: '' });
  assert.deepEqual(await abrirCom({ ...OUTRA, pecas: [] }, false), { perguntas: 0, base: 'Q101', barra: '' });

  // Link cortado, ou o de jogar no lugar do de continuar: avisa e não mexe no que está guardado.
  for (const ruim of [escreverMontagem(DOIS, areasDe).slice(0, -3), CODIGO]) {
    const o = await criar(browser, url, { onde: `criar.html#montagem=${ruim}`, antes: comRascunho(OUTRA) });
    await aberta(o.page);
    assert.match(await texto(o.page, '#erro-dados'), /incompleto ou errado/);
    assert.equal((await rascunho(o.page)).base, 'Q113');
    assert.equal(await naBarra(o.page), '');
    await o.contexto.close();
  }

  // Sem conexão na hora de abrir: tentar de novo ainda abre a do link. Colado com a tela já aberta: também abre.
  let falhar = true;
  const o = await criar(browser, url, { onde: `criar.html#montagem=${escreverMontagem(DOIS, areasDe)}`, antes: (page) => page.route('**/dados/mix/areas/Q102.json', (r) => (falhar ? r.abort() : r.continue())) });
  assert.match(await texto(o.page, '#erro-dados'), /Não foi possível carregar/);
  falhar = false;
  await o.page.locator('#erro-dados button').click();
  await aberta(o.page);
  assert.deepEqual(await rascunho(o.page), DOIS);
  o.page.once('dialog', (d) => d.accept());
  await o.page.evaluate((codigo) => { location.hash = `montagem=${codigo}`; }, escreverMontagem(OUTRA, areasDe));
  await o.page.locator('#pecas li', { hasText: 'Base: Benfica' }).waitFor();
  assert.deepEqual(await rascunho(o.page), OUTRA);
  await o.contexto.close();
}

async function limitesEFalhas(browser, url) {
  const cheia = { ...TRES, pecas: Array.from({ length: 24 }, (_, k) => PECA(['Q102', 'Q103'][k % 2], 20 + 7 * k, 60 + 40 * (k % 3), 20, [100, 100])) };
  const { contexto, page } = await criar(browser, url, { antes: comRascunho(cheia) });
  await page.locator('#mesa canvas').waitFor();
  await page.locator('#por').click();
  await recado(page, 'O mix já tem 24 peças, que é o máximo.');
  assert.equal(await page.locator('.recorte').isVisible(), false);
  await contexto.close();

  // Rascunho estragado: começa do zero. Escudo que não abre: avisa, e tentar de novo funciona.
  const outro = await criar(browser, url, { antes: comRascunho({ base: 'Q101', apagadas: [], pecas: [{ ...TRES.pecas[0], areas: [240] }] }) });
  assert.equal(await outro.page.locator('#passo-base').isVisible(), true);
  await outro.page.locator('.clubes button', { hasText: 'Porto' }).click();
  await outro.page.locator('#mesa canvas').waitFor();
  let falhar = true;
  await outro.page.route('**/dados/mix/areas/Q113.json', (r) => (falhar ? r.abort() : r.continue()));
  await outro.page.locator('#por').click();
  await outro.page.locator('.recorte .clubes button', { hasText: 'Benfica' }).click();
  await outro.page.locator('.recorte .recado', { hasText: 'Não foi possível abrir este escudo' }).waitFor();
  falhar = false;
  await outro.page.locator('.recorte .clubes button', { hasText: 'Benfica' }).click();
  await outro.page.locator('.recorte .foto-do-quadro').waitFor();
  await outro.contexto.close();
}

rodar('mix-criar', 8793, [recortar, apagar, montarMix, pintarMinusculo, quadroDeCanvas, jogarCriado, imagemDoCriado, codigoDeAmigo, escudoQueNaoCarrega,
  abrindoComAviso, linkDeRegraAntiga,
  montarDoComeco, filtrar, soTeclado, recorte, pecaEscondida, desfazerDepoisDoControle, conferirDepois, voltarERecarregar, continuarPeloLink, peloToque, limitesEFalhas]);
