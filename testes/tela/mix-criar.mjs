// testes/tela/mix-criar.mjs — uso: node testes/tela/mix-criar.mjs (porta 8793)
// Os escudos de teste e o que há em cada um: testes/apoio/escudos.js.
import assert from 'node:assert/strict';
import { areaEm } from '../apoio/escudos.js';
import { abrir, rodar } from './apoio.mjs';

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

rodar('mix-criar', 8793, [recortar, apagar, montarMix, quadroDeCanvas]);
