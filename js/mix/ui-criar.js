// Montagem de um mix: a base, as peças e o link. As contas ficam em criacao.js; o desenho e os gestos, em ui-mesa.js.
import { compartilhar, copiar, temFolha } from '../comum/compartilhar.js';
import { criarRecado, escapar } from '../comum/tela.js';
import { montarMandar } from '../comum/ui-mandar.js';
import { caixa } from './areas.js';
import { escreverCodigo, escreverMontagem } from './codigo.js';
import { linkDaMontagem, textoDoConvite } from './compartilhar.js';
import {
  ajustar, comporGrade, eixoDe, LIMITES, MAXIMO_DE_PECAS, MAXIMO_DE_TIMES, MINIMO_DE_TIMES, noLugar, problemas, repetirDoOutroLado, temTrabalho, timesDa, transformar,
} from './criacao.js';
import { eSeta } from './grade.js';
import { abrirComRecado, montarClubes } from './ui-clubes.js';
import { montarMesa } from './ui-mesa.js';
import { criarRecorte } from './ui-recorte.js';

const A_MOSTRA = 12; // clubes conhecidos oferecidos sem digitar
const MAXIMO_DE_VOLTAS = 100; // de "Desfazer"
const MESMO_LANCE_MS = 1000; // setas em seguida desfazem de uma vez
const ESPERA_DA_CONTA_MS = 120; // depois da última mudança, para o desenho aparecer antes da conta
const [SOLTA_MENOR, SOLTA_MAIOR] = [0.12, 0.4]; // tamanho com que a peça entra solta, como parte do lado da base
const MINIATURA = 88;
const maiorLado = ([x0, y0, x1, y1]) => Math.max(x1 - x0, y1 - y0);
const PASSOS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/**
 * @param {HTMLElement} raiz
 * @param {{ acervo: Object, busca: Object, filtros: Object|null, oferecidos: string[], nome: (escudo: string) => string, mini: (escudo: string) => string,
 *   inicial: Object|null, aoMudar: (receita: Object|null) => void }} o  inicial: uma receita com os escudos já abertos no acervo
 */
export function montarCriacao(raiz, { acervo, busca, filtros, oferecidos, nome, mini, inicial, aoMudar }) {
  raiz.innerHTML = `
    <section id="passo-base"><h2>1. A base</h2><p class="nota">Escolha o escudo que vai receber partes dos outros.</p><div id="escolha-base"></div></section>
    <section id="passo-mix" hidden>
      <div class="montagem">
        <div class="da-mesa"><h2>2. A montagem</h2><div id="mesa"></div>
          <p id="como-mexer" class="nota">Arraste a peça para mover. Toque nela para mudar o tamanho, girar ou espelhar.</p></div>
        <div class="acoes"><button type="button" id="por" class="btn primary">Pôr uma peça</button>
          <button type="button" id="trocar-parte" class="btn">Trocar uma parte da base</button>
          <button type="button" id="apagar-parte" class="btn">Apagar uma parte da base</button>
          <button type="button" id="desfazer" class="btn">Desfazer</button>
          <p id="recado" class="recado" aria-live="polite"></p></div>
        <div id="com-peca" hidden><h3 id="peca-nome"></h3>
          <label for="tamanho">Tamanho</label><input type="range" id="tamanho">
          <label for="giro">Giro</label><input type="range" id="giro" min="-180" max="180" step="${LIMITES.passoDoGiro}">
          <div class="botoes"><button type="button" class="btn" data-acao="espelhar">Espelhar</button><button type="button" class="btn" data-acao="repetir">Repetir do outro lado</button>
            <button type="button" class="btn" data-acao="frente">Pôr na frente</button><button type="button" class="btn" data-acao="tras">Pôr atrás</button>
            <button type="button" class="btn" data-acao="recortar">Recortar de novo</button><button type="button" class="btn" data-acao="excluir">Excluir</button></div></div>
        <div class="do-mix"><h3>No mix</h3><ul id="pecas"></ul></div>
      </div>
      <h2>3. Mande para os amigos</h2>
      <p id="faltam" class="nota" role="status"></p>
      <div id="caixa-mandar"></div>
      <h2>Continuar depois</h2>
      <p class="nota">Este aparelho já guarda a sua montagem. Para continuar em outro, ou para começar outro mix sem perder este, guarde o link.</p>
      <div class="mandar">
        <p>O link leva a montagem como ela está agora. Ele <b>mostra os times</b>: não mande para quem vai jogar.</p>
        <div id="caixa-continuar"></div>
        <div class="ligacoes"><button type="button" id="guardar-link" class="btn"></button></div>
        <p id="guardado" class="copiado" aria-live="polite"></p>
      </div>
      <p class="ligacoes"><button type="button" id="outro" class="btn">Começar outro</button></p>
    </section>`;
  const $ = (seletor) => raiz.querySelector(seletor);
  const avisar = criarRecado($('#recado'));
  const mandar = montarMandar($('#caixa-mandar'));
  const avisarGuardado = criarRecado($('#guardado'));
  let receita = null;
  let escolhida = null; // posição em receita.pecas
  let voltas = []; // as receitas de antes
  let antes = null; // a receita de antes do gesto em curso
  let lance = { nome: '', quando: 0 };
  let conta = null; // a conferência marcada

  // Primeiro os times que já estão no mix, para pegar mais uma parte deles.
  const aMostra = () => [...new Set([...(receita ? [receita.base, ...receita.pecas.map((p) => p.escudo)] : []), ...oferecidos])].slice(0, A_MOSTRA);
  // O filtro da base e o das peças são escolhas diferentes; cada um fica como a pessoa deixou.
  const filtroDe = { base: { liga: '', elemento: '' }, pecas: { liga: '', elemento: '' } };
  const clubes = (onde, o) => montarClubes(onde, { busca, filtros, filtro: filtroDe.pecas, oferecidos: aMostra(), nome, mini, ...o });
  const recorte = criarRecorte(raiz, { acervo, nome, clubes });
  const mesa = montarMesa($('#mesa'), {
    acervo, aoEscolher: escolher, aoSoltar: soltar,
    aoComecar: () => { encerrarGesto(); antes = receita; },
    aoMexer: (mudancas) => mexer(mudancas),
  });

  // ---- Mudanças ----
  const com = (i, peca) => ({ ...receita, pecas: receita.pecas.map((p, j) => (j === i ? peca : p)) });
  const guardarVolta = (r) => { voltas = [...voltas, r].slice(-MAXIMO_DE_VOLTAS); };
  /** @param {string} [mesmoLance]  mudanças seguidas com o mesmo nome desfazem juntas */
  function mudar(nova, qual, mesmoLance = '') {
    encerrarGesto();
    const agora = Date.now();
    if (!mesmoLance || lance.nome !== mesmoLance || agora - lance.quando > MESMO_LANCE_MS) guardarVolta(receita);
    lance = { nome: mesmoLance, quando: agora };
    [receita, escolhida] = [nova, qual];
    assentar();
  }
  function mexer(mudancas) {
    if (escolhida === null) return; // desfez no meio do arrasto
    receita = com(escolhida, ajustar(receita.pecas[escolhida], mudancas));
    mesa.mostrar(receita, escolhida, { parada: false });
    mostrarControles();
  }
  /** Guarda a volta do gesto em curso, se ele mudou alguma coisa. */
  function encerrarGesto() {
    if (antes && JSON.stringify(antes) !== JSON.stringify(receita)) guardarVolta(antes);
    antes = null;
  }
  function soltar() {
    encerrarGesto();
    lance = { nome: '', quando: 0 };
    assentar();
  }
  function escolher(i) {
    escolhida = i;
    mesa.mostrar(receita, escolhida, { parada: !antes });
    mostrarControles();
    raiz.querySelectorAll('#pecas .escolher').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.peca) === i)));
  }

  // ---- Telas ----
  function mostrarControles() {
    const peca = receita.pecas[escolhida];
    $('#com-peca').hidden = !peca;
    if (!peca) return;
    const { l, a } = acervo.areasDe(receita.base);
    $('#peca-nome').textContent = `Peça: ${nome(peca.escudo)}`;
    [$('#tamanho').min, $('#tamanho').max] = [LIMITES.tamanho[0], Math.max(peca.tamanho, Math.min(LIMITES.tamanho[1], Math.round(Math.max(l, a) * 1.2)))];
    $('#tamanho').value = peca.tamanho;
    $('#giro').value = peca.giro > 180 ? peca.giro - 360 : peca.giro;
    $('#giro').setAttribute('aria-valuetext', `${$('#giro').value} graus`);
  }
  function miniatura(escudo, areas) {
    const { corte } = acervo.recorteDe(escudo, areas);
    const tela = Object.assign(document.createElement('canvas'), { width: MINIATURA, height: MINIATURA });
    const escala = (MINIATURA - 12) / Math.max(corte.width, corte.height);
    const ctx = tela.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    Object.assign(ctx, { shadowColor: 'rgba(0, 0, 0, .55)', shadowBlur: 3 }); // sem contorno, a peça branca some
    ctx.drawImage(corte, (MINIATURA - corte.width * escala) / 2, (MINIATURA - corte.height * escala) / 2, corte.width * escala, corte.height * escala);
    return tela;
  }
  /** Da frente para trás: as peças, a base e o que saiu dela. */
  function mostrarLista() {
    const linha = (dentro) => { const li = document.createElement('li'); li.innerHTML = dentro; return li; };
    const pecas = receita.pecas.map((p, i) => {
      const li = linha(`<button type="button" class="escolher" data-peca="${i}" aria-pressed="${i === escolhida}">${escapar(nome(p.escudo))}</button>`);
      li.firstElementChild.prepend(miniatura(p.escudo, p.areas));
      return li;
    }).reverse();
    const apagadas = receita.apagadas.map((areas, i) => {
      const li = linha(`<span>Saiu da base</span><button type="button" class="btn" data-devolver="${i}">Devolver<span class="so-leitor"> a parte ${i + 1}</span></button>`);
      li.prepend(miniatura(receita.base, areas));
      return li;
    });
    $('#pecas').replaceChildren(...pecas, linha(`<img class="escudo" src="${escapar(mini(receita.base))}" alt=""><span>Base: ${escapar(nome(receita.base))}</span>`), ...apagadas);
  }
  const RECADOS = {
    poucos: () => { const n = MINIMO_DE_TIMES - timesDa(receita).length; return `${n === 1 ? 'Falta 1 time' : `Faltam ${n} times`} para o link ficar pronto. A base conta como um.`; },
    muitos: () => `São times demais: o máximo é ${MAXIMO_DE_TIMES}, contando a base.`,
    pecas: () => `São peças demais: o máximo é ${MAXIMO_DE_PECAS}.`,
    base: () => 'Quase nada da base aparece. Devolva uma parte dela ou tire uma peça da frente.',
    escondida: ({ peca }) => `Quase não dá para ver uma peça: ${nome(receita.pecas[peca].escudo)}. Aumente, ponha na frente, mude de lugar ou exclua.`,
  };
  /** Depois de cada mudança: guarda e redesenha. A conta de quem aparece demora no celular e vem depois; até lá, o link de antes não vale. */
  function assentar() {
    aoMudar(receita);
    mesa.mostrar(receita, escolhida);
    mostrarControles();
    mostrarLista();
    $('#como-mexer').hidden = !receita.pecas.length;
    $('#desfazer').disabled = !voltas.length;
    $('#caixa-continuar').replaceChildren(); // o link copiado antes ficou para trás
    avisarGuardado('');
    $('#caixa-mandar').inert = true;
    clearTimeout(conta);
    conta = setTimeout(conferir, ESPERA_DA_CONTA_MS);
  }
  /** Já dá para mandar? */
  function conferir() {
    const impedem = problemas(receita, comporGrade(receita, acervo.areasDe));
    $('#faltam').textContent = impedem.map((p) => RECADOS[p.tipo](p)).join(' ');
    const codigo = impedem.length ? null : escreverCodigo(receita, acervo.areasDe);
    mandar(codigo && { codigo, convite: textoDoConvite(codigo) });
    $('#caixa-mandar').inert = false;
  }

  // ---- Base ----
  function pedirBase() {
    clearTimeout(conta);
    [receita, escolhida, voltas] = [null, null, []];
    $('#passo-mix').hidden = true;
    $('#passo-base').hidden = false;
    let vez = 0;
    clubes($('#escolha-base'), {
      filtro: filtroDe.base,
      rotulo: 'Clube da base', botao: 'Usar',
      async aoEscolher(escudo, avisarAqui) {
        const minha = ++vez;
        if (await abrirComRecado(acervo, escudo, avisarAqui) && minha === vez) comecar({ base: escudo, apagadas: [], pecas: [] });
      },
    });
  }
  function comecar(nova) {
    receita = nova;
    $('#passo-base').hidden = true;
    $('#escolha-base').replaceChildren();
    $('#passo-mix').hidden = false;
    avisar('');
    assentar();
    mesa.focar();
  }

  // ---- Peças ----
  function semLugar() {
    if (receita.pecas.length < MAXIMO_DE_PECAS) return false;
    avisar(`O mix já tem ${MAXIMO_DE_PECAS} peças, que é o máximo.`, 'aviso');
    return true;
  }
  /** Põe a peça na frente das outras e a deixa escolhida. */
  function acrescentar(peca, apagadas = receita.apagadas) {
    mudar({ ...receita, apagadas, pecas: [...receita.pecas, ajustar(peca, {})] }, receita.pecas.length);
    mesa.focar();
  }
  function solta({ escudo, areas }) {
    const [deLa, daqui] = [acervo.areasDe(escudo), acervo.areasDe(receita.base)];
    const lado = Math.max(daqui.l, daqui.a);
    const natural = (maiorLado(caixa(deLa, areas)) * lado) / Math.max(deLa.l, deLa.a);
    return { escudo, areas, x: eixoDe(daqui), y: daqui.a / 2, tamanho: Math.min(lado * SOLTA_MAIOR, Math.max(lado * SOLTA_MENOR, natural)), giro: 0, espelho: false };
  }
  const daBase = (titulo, botao) => recorte.escolher({ titulo, botao, escudo: receita.base, sem: receita.apagadas });

  $('#por').addEventListener('click', async () => {
    avisar('');
    if (semLugar()) return;
    const peca = await recorte.escolher({ titulo: 'A peça nova', botao: 'Pôr no mix' });
    if (peca) acrescentar(solta(peca));
  });
  $('#trocar-parte').addEventListener('click', async () => {
    avisar('');
    if (semLugar()) return;
    const sai = await daBase('O que sai da base?', 'Tirar esta parte');
    const entra = sai && await recorte.escolher({ titulo: 'O que entra no lugar?', botao: 'Pôr no lugar' });
    if (!entra) return;
    const lugar = noLugar(caixa(acervo.areasDe(entra.escudo), entra.areas), caixa(acervo.areasDe(sai.escudo), sai.areas));
    acrescentar({ ...entra, ...lugar, giro: 0, espelho: false }, [...receita.apagadas, sai.areas]);
  });
  $('#apagar-parte').addEventListener('click', async () => {
    avisar('');
    const sai = await daBase('O que apagar da base?', 'Apagar esta parte');
    if (sai) mudar({ ...receita, apagadas: [...receita.apagadas, sai.areas] }, escolhida);
  });

  /** Recorta outra vez a mesma peça. O que continua nela fica onde estava. */
  async function recortarDeNovo() {
    const [i, peca] = [escolhida, receita.pecas[escolhida]];
    const nova = await recorte.escolher({ titulo: 'Recortar de novo', botao: 'Usar esta parte', escudo: peca.escudo, escolhidas: peca.areas });
    if (!nova) return;
    const [velha, limites] = [peca.areas, nova.areas].map((lista) => caixa(acervo.areasDe(peca.escudo), lista));
    const { ida, escala } = transformar(peca, velha);
    const [x, y] = ida((limites[0] + limites[2]) / 2, (limites[1] + limites[3]) / 2);
    mudar(com(i, ajustar({ ...peca, areas: nova.areas }, { x, y, tamanho: maiorLado(limites) * escala })), i);
  }
  function excluir() {
    mudar({ ...receita, pecas: receita.pecas.filter((_, i) => i !== escolhida) }, null);
    mesa.focar();
  }
  function levar(paraFrente) {
    const [peca, outras] = [receita.pecas[escolhida], receita.pecas.filter((_, i) => i !== escolhida)];
    mudar({ ...receita, pecas: paraFrente ? [...outras, peca] : [peca, ...outras] }, paraFrente ? outras.length : 0);
  }
  const ACOES = {
    espelhar: () => mudar(com(escolhida, ajustar(receita.pecas[escolhida], { espelho: !receita.pecas[escolhida].espelho })), escolhida),
    repetir: () => { if (!semLugar()) acrescentar(repetirDoOutroLado(receita.pecas[escolhida], eixoDe(acervo.areasDe(receita.base)))); },
    frente: () => levar(true),
    tras: () => levar(false),
    recortar: recortarDeNovo,
    excluir,
  };
  $('#com-peca').addEventListener('click', (e) => { avisar(''); ACOES[e.target.closest('[data-acao]')?.dataset.acao]?.(); });
  for (const id of ['tamanho', 'giro']) {
    $(`#${id}`).addEventListener('input', (e) => { antes ??= receita; mexer({ [id]: Number(e.target.value) }); });
    for (const fim of ['change', 'pointerup', 'blur']) $(`#${id}`).addEventListener(fim, () => { if (antes) soltar(); });
  }
  $('#pecas').addEventListener('click', (e) => {
    const { peca, devolver } = e.target.closest('button')?.dataset ?? {};
    if (peca) escolher(Number(peca));
    else if (devolver) mudar({ ...receita, apagadas: receita.apagadas.filter((_, i) => i !== Number(devolver)) }, escolhida);
    if (peca || devolver) mesa.focar();
  });
  mesa.elemento.addEventListener('keydown', (e) => {
    if (escolhida === null || e.ctrlKey || e.metaKey || e.altKey) return;
    const peca = receita.pecas[escolhida];
    if (eSeta(e.key)) {
      const [dx, dy] = PASSOS[e.key].map((v) => v * (e.shiftKey ? 10 : 1));
      mudar(com(escolhida, ajustar(peca, { x: peca.x + dx, y: peca.y + dy })), escolhida, `setas ${escolhida}`);
    } else if (e.key === 'Delete' || e.key === 'Backspace') excluir();
    else if (e.key === 'Escape') escolher(null);
    else return;
    e.preventDefault();
  });

  // ---- Continuar depois ----
  const folha = temFolha();
  $('#guardar-link').textContent = folha ? 'Compartilhar link para continuar' : 'Copiar link para continuar';
  $('#guardar-link').addEventListener('click', () => {
    const texto = linkDaMontagem(escreverMontagem(receita, acervo.areasDe));
    (folha ? compartilhar : copiar)({ texto, caixa: $('#caixa-continuar'), avisar: avisarGuardado });
  });

  // ---- Desfazer e recomeçar ----
  function desfazer() {
    encerrarGesto();
    if (!voltas.length) return;
    [receita, escolhida, voltas] = [voltas.at(-1), null, voltas.slice(0, -1)];
    lance = { nome: '', quando: 0 };
    assentar();
  }
  $('#desfazer').addEventListener('click', desfazer);
  document.addEventListener('keydown', (e) => {
    const escrevendo = e.target.matches?.('input:not([type="range"]), textarea') || document.querySelector('dialog[open]');
    if (!receita || escrevendo || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
    e.preventDefault();
    desfazer();
  });
  $('#outro').addEventListener('click', () => {
    if (temTrabalho(receita) && !confirm('Começar outro mix? O que você montou aqui se perde. Para não perder, cancele e guarde o link de continuar.')) return;
    aoMudar(null);
    pedirBase();
    scrollTo(0, 0);
  });

  if (inicial) comecar(inicial);
  else pedirBase();
}
