// A janela de recorte: a pessoa escolhe o clube e acende no escudo dele as partes que quer usar.
import { criarRecado, escapar } from '../comum/tela.js';
import { comDentro, emVolta, ePequena, tapar, tocada } from './areas.js';
import { eSeta, noRumo, paradas } from './grade.js';
import { semAreas } from './pintura.js';
import { abrirComRecado } from './ui-clubes.js';
import { lugar, montarQuadro } from './ui-mix.js';

const RAIO = { mouse: 3, dedo: 6 }; // pontos da tela em volta do toque
const ARRASTOU = 8; // pontos da tela
const ESCORREGOU = 24; // até aqui, um arrasto que não saiu da parte em que começou ainda é um toque

/**
 * @param {HTMLElement} raiz  recebe a janela
 * @param {{ acervo: Object, nome: (escudo: string) => string, clubes: (raiz: HTMLElement, o: Object) => void }} o  clubes: montarClubes() com a lista de quem monta
 */
export function criarRecorte(raiz, { acervo, nome, clubes }) {
  const janela = document.createElement('dialog');
  janela.className = 'dlg recorte';
  janela.setAttribute('aria-labelledby', 'recorte-titulo');
  janela.innerHTML = `<div class="dlg-topo"><h2 id="recorte-titulo"></h2><button type="button" class="dlg-fechar" aria-label="Fechar">×</button></div><div class="corpo"></div>`;
  raiz.append(janela);
  const corpo = janela.querySelector('.corpo');
  const $ = (seletor) => janela.querySelector(seletor);
  let pedido = null; // { resolver }

  function terminar(resultado) {
    const feito = pedido;
    pedido = null;
    janela.close();
    corpo.replaceChildren();
    feito?.resolver(resultado);
  }
  janela.querySelector('.dlg-fechar').addEventListener('click', () => terminar(null));
  janela.addEventListener('close', () => { if (!janela.open) terminar(null); }); // Esc; o aviso chega depois, e a janela já pode ter aberto de novo

  function mostrarClubes(botao) {
    let vez = 0;
    clubes(corpo, {
      rotulo: 'Clube da peça', botao: 'Abrir',
      async aoEscolher(escudo, avisar) {
        const [meu, minha] = [pedido, ++vez];
        if (await abrirComRecado(acervo, escudo, avisar) && meu === pedido && minha === vez) mostrarEscudo({ escudo, botao, trocavel: true });
      },
    });
  }

  function mostrarEscudo({ escudo, botao, escolhidas = [], sem = [], trocavel = false }) {
    const areas = acervo.areasDe(escudo);
    const { l, a } = areas;
    const valores = sem.length ? tapar(areas, sem) : areas.valores;
    const sairam = new Set(sem.flat());
    let lista = escolhidas;
    corpo.innerHTML = `
      <p class="nota">${escapar(nome(escudo))}: toque nas partes que quer ou passe por cima delas. Tocar de novo tira. Veio só um pedaço? Use “Pegar em volta”.</p>
      <button type="button" class="recortar"><span></span><span class="so-leitor">Escolha as partes do escudo com as setas e Enter</span></button>
      <p class="recado" aria-live="polite"></p>
      <div class="ferramentas"><label><input type="checkbox" id="com-dentro" checked> Com o que está dentro</label>
        <button type="button" id="em-volta" class="btn">Pegar em volta</button><button type="button" id="limpar" class="btn">Limpar</button></div>
      <div class="linha">${trocavel ? '<button type="button" id="outro-escudo" class="btn">Outro clube</button>' : '<span></span>'}
        <button type="button" id="usar" class="btn primary">${escapar(botao)}</button></div>`;
    const avisar = criarRecado($('.recado'));
    const area = $('.recortar');
    const moldura = area.firstElementChild;
    const imagem = sem.length ? semAreas(acervo.imagemDe(escudo), areas, sem) : acervo.imagemDe(escudo);
    const quadro = montarQuadro(moldura, { imagem, valores, l, a, texto: `Escudo: ${nome(escudo)}` });
    const anel = Object.assign(document.createElement('span'), { className: 'anel', hidden: true });
    moldura.append(anel);

    function acender(nova) {
      lista = nova;
      quadro.acender(lista.length ? lista : null);
      for (const id of ['usar', 'em-volta', 'limpar']) $(`#${id}`).disabled = !lista.length;
    }
    const comAsDeDentro = (k) => ($('#com-dentro').checked ? comDentro(areas, [k]) : [k]).filter((x) => !sairam.has(x));
    const somar = (k) => acender([...new Set([...lista, ...comAsDeDentro(k)])].sort((x, y) => x - y));
    /** Acende a parte ou, se já está acesa, tira. */
    function alternar(k) {
      if (!lista.includes(k)) return somar(k);
      const saem = comAsDeDentro(k);
      return acender(lista.filter((x) => !saem.includes(x)));
    }

    // ---- Dedo e mouse: tocar alterna; passar por cima soma os pedaços pequenos ----
    let gesto = null; // { id, x, y, inicio e ultimo: [x, y] no escudo, arrastou, antes }
    const noEscudo = (e) => {
      const c = moldura.getBoundingClientRect();
      return { x: ((e.clientX - c.left) / c.width) * l, y: ((e.clientY - c.top) / c.height) * a, escala: l / c.width };
    };
    function varrer([x0, y0], [x1, y1]) {
      const passos = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
      for (let i = 0; i <= passos; i++) {
        const [x, y] = [Math.floor(x0 + ((x1 - x0) * i) / passos), Math.floor(y0 + ((y1 - y0) * i) / passos)];
        const k = x >= 0 && y >= 0 && x < l && y < a ? valores[y * l + x] : 0;
        if (k && !lista.includes(k) && ePequena(areas, k)) somar(k);
      }
    }
    area.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button) return;
      anel.hidden = true;
      const { x, y } = noEscudo(e);
      gesto = { id: e.pointerId, x: e.clientX, y: e.clientY, inicio: [x, y], ultimo: [x, y], arrastou: false, antes: lista };
      area.setPointerCapture(e.pointerId);
    });
    area.addEventListener('pointermove', (e) => {
      if (e.pointerId !== gesto?.id) return;
      gesto.arrastou ||= Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) > ARRASTOU;
      if (!gesto.arrastou) return;
      const { x, y } = noEscudo(e);
      varrer(gesto.ultimo, [x, y]);
      gesto.ultimo = [x, y];
    });
    area.addEventListener('pointerup', (e) => {
      if (e.pointerId !== gesto?.id) return;
      const { x, y, escala } = noEscudo(e);
      const parteEm = (px, py) => tocada(areas, px, py, (e.pointerType === 'mouse' ? RAIO.mouse : RAIO.dedo) * escala, undefined, valores);
      const andou = Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y);
      const escorregou = lista === gesto.antes && andou <= ESCORREGOU && parteEm(...gesto.inicio) === parteEm(x, y);
      const k = !gesto.arrastou || escorregou ? parteEm(x, y) : null;
      gesto = null;
      if (k) alternar(k);
    });
    area.addEventListener('pointercancel', () => { if (gesto) acender(gesto.antes); gesto = null; }); // virou zoom com dois dedos

    // ---- Teclado ----
    let pontos = null;
    let atual = null;
    area.addEventListener('keydown', (e) => {
      if (!eSeta(e.key)) return;
      e.preventDefault();
      pontos ??= paradas(valores, l, a);
      atual = noRumo(pontos, atual, e.key);
      if (!atual) return;
      anel.hidden = false;
      anel.style.left = `${((atual.x + 0.5) / l) * 100}%`;
      anel.style.top = `${((atual.y + 0.5) / a) * 100}%`;
      avisar(`Parte ${lugar(atual.x / l, atual.y / a)}${lista.includes(atual.k) ? ', acesa. Enter tira.' : '. Enter acende.'}`);
    });
    area.addEventListener('click', (e) => { if (e.detail === 0 && atual) alternar(atual.k); });

    $('#em-volta').addEventListener('click', () => {
      const maior = emVolta(areas, lista).filter((k) => !sairam.has(k));
      if (maior.length === lista.length) avisar('Em volta só há o fundo do escudo.');
      else acender(maior);
    });
    $('#limpar').addEventListener('click', () => { acender([]); area.focus({ preventScroll: true }); });
    $('#outro-escudo')?.addEventListener('click', () => mostrarClubes(botao));
    $('#usar').addEventListener('click', () => terminar({ escudo, areas: lista }));
    acender(lista);
    area.focus({ preventScroll: true });
  }

  /**
   * @param {{ titulo: string, botao: string, escudo?: string, escolhidas?: number[], sem?: number[][] }} o
   *   escudo: já aberto, vai direto ao recorte; escolhidas: o que começa aceso; sem: as partes que já saíram dele
   * @returns {Promise<{ escudo: string, areas: number[] }|null>}  null se a pessoa fechou
   */
  return {
    escolher({ titulo, botao, escudo = null, escolhidas, sem }) {
      $('#recorte-titulo').textContent = titulo;
      return new Promise((resolver) => {
        pedido = { resolver };
        janela.showModal();
        if (escudo) mostrarEscudo({ escudo, botao, escolhidas, sem });
        else mostrarClubes(botao);
      });
    },
  };
}
