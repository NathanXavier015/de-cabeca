// A mesa de montagem: desenha a receita e entende os gestos. Quem guarda a receita é ui-criar.js.
import { eixoDe, pecaNoPonto, transformar } from './criacao.js';
import { pintar } from './pintura.js';

const MARGEM = 0.12; // em volta da base, como parte do lado dela
const FOLGA = 8; // pontos da base em volta de uma peça que passa da margem
const MAIOR_TELA = 1400;
const RAIO = { mouse: 3, dedo: 12 }; // pontos da tela em volta do toque
const ARRASTOU = 5; // pontos da tela
const IMA = 6; // a esta distância do eixo da base, a peça gruda nele
const HASTE = 34; // da moldura até a alça de giro

/**
 * @param {HTMLElement} raiz
 * @param {{ acervo: Object, aoEscolher: (peca: number|null) => void, aoComecar: () => void, aoMexer: (mudancas: Object) => void, aoSoltar: () => void }} o
 *   um gesto chama aoComecar, aoMexer várias vezes e aoSoltar, sempre sobre a peça escolhida
 */
export function montarMesa(raiz, { acervo, aoEscolher, aoComecar, aoMexer, aoSoltar }) {
  raiz.innerHTML = `<div class="mesa" tabindex="0" role="application" aria-label="Montagem. As setas movem a peça escolhida; Delete exclui.">
    <canvas></canvas><span class="guia" hidden></span><span class="moldura" hidden><i data-alca="giro"></i><i data-alca="tamanho"></i></span></div>`;
  const mesa = raiz.firstElementChild;
  const [tela, guia, moldura] = mesa.children;
  const ctx = tela.getContext('2d');
  let receita = null;
  let escolhida = null;
  let vista = { x0: 0, y0: 0, lado: 1 };
  let gesto = null;
  let quadro = 0; // o desenho pedido para o próximo quadro da animação

  const recorteDe = (p) => acervo.recorteDe(p.escudo, p.areas);
  const porPonto = () => tela.clientWidth / vista.lado; // pontos da tela em um ponto da base
  const emPartes = (v) => `${(v / vista.lado) * 100}%`;

  /** O quadrado à vista: a base com margem e, se uma peça passa dela, a peça inteira. */
  function enquadrar() {
    const { l, a } = acervo.areasDe(receita.base);
    const margem = MARGEM * Math.max(l, a);
    const cantos = receita.pecas.flatMap((p) => transformar(p, recorteDe(p).limites).cantos);
    const [xs, ys] = [0, 1].map((i) => cantos.map((c) => c[i]));
    const [x0, x1] = [Math.min(-margem, ...xs.map((x) => x - FOLGA)), Math.max(l + margem, ...xs.map((x) => x + FOLGA))];
    const [y0, y1] = [Math.min(-margem, ...ys.map((y) => y - FOLGA)), Math.max(a + margem, ...ys.map((y) => y + FOLGA))];
    const lado = Math.max(x1 - x0, y1 - y0);
    vista = { x0: (x0 + x1 - lado) / 2, y0: (y0 + y1 - lado) / 2, lado };
  }
  function emoldurar() {
    const peca = receita.pecas[escolhida];
    moldura.hidden = !peca;
    if (!peca) return;
    const { limites: [x0, y0, x1, y1] } = recorteDe(peca);
    const escala = peca.tamanho / Math.max(x1 - x0, y1 - y0);
    Object.assign(moldura.style, {
      left: emPartes(peca.x - vista.x0), top: emPartes(peca.y - vista.y0), width: emPartes((x1 - x0) * escala), height: emPartes((y1 - y0) * escala),
      transform: `translate(-50%, -50%) rotate(${peca.giro}deg)`,
    });
    if (gesto) return;
    // A alça de giro passa para baixo se em cima ela sairia da mesa.
    const longe = ((y1 - y0) * escala * porPonto()) / 2 + HASTE;
    const giro = (peca.giro * Math.PI) / 180;
    const [x, y] = [(peca.x - vista.x0) * porPonto() + Math.sin(giro) * longe, (peca.y - vista.y0) * porPonto() - Math.cos(giro) * longe];
    moldura.classList.toggle('virada', Math.min(x, y) < 0 || Math.max(x, y) > tela.clientWidth);
  }
  function desenhar() {
    cancelAnimationFrame(quadro);
    quadro = 0;
    if (!receita) return;
    pintar(ctx, {
      base: acervo.baseDe(receita), pecas: receita.pecas.map((peca) => ({ peca, corte: recorteDe(peca).corte })),
      escala: tela.width / vista.lado, x0: vista.x0, y0: vista.y0,
    });
    emoldurar();
  }
  new ResizeObserver(() => {
    const lado = Math.min(MAIOR_TELA, Math.round(tela.clientWidth * devicePixelRatio));
    if (!lado || lado === tela.width) return;
    tela.width = lado;
    tela.height = lado;
    desenhar();
  }).observe(tela);

  // ---- Gestos ----
  const naBase = (e) => {
    const c = tela.getBoundingClientRect();
    return [vista.x0 + ((e.clientX - c.left) / c.width) * vista.lado, vista.y0 + ((e.clientY - c.top) / c.height) * vista.lado];
  };
  const raioDe = (e) => (e.pointerType === 'mouse' ? RAIO.mouse : RAIO.dedo) / porPonto();
  const pecaEm = (e, so = receita.pecas) => pecaNoPonto({ pecas: so }, acervo.areasDe, ...naBase(e), raioDe(e));

  const mover = {
    comecar: (peca, x, y) => ({ dx: peca.x - x, dy: peca.y - y, eixo: eixoDe(acervo.areasDe(receita.base)) }),
    mexer({ dx, dy, eixo }, x, y) {
      const dentro = (v, menor) => Math.min(menor + vista.lado, Math.max(menor, v)); // a peça não se perde fora da mesa
      const livre = dentro(x + dx, vista.x0);
      const grudou = Math.abs(livre - eixo) * porPonto() <= IMA;
      guia.hidden = !grudou;
      guia.style.left = emPartes(eixo - vista.x0);
      return { x: grudou ? eixo : livre, y: dentro(y + dy, vista.y0) };
    },
  };
  const angulo = (peca, x, y) => (Math.atan2(y - peca.y, x - peca.x) * 180) / Math.PI;
  const girar = {
    comecar: (peca, x, y) => ({ giro: peca.giro - angulo(peca, x, y), peca }),
    mexer({ giro, peca }, x, y) {
      const novo = giro + angulo(peca, x, y);
      const reto = Math.round(novo / 90) * 90;
      return { giro: Math.abs(novo - reto) <= 3 ? reto : novo };
    },
  };
  const esticar = {
    comecar: (peca, x, y) => ({ peca, longe: Math.max(1, Math.hypot(x - peca.x, y - peca.y)) }),
    mexer: ({ peca, longe }, x, y) => ({ tamanho: (peca.tamanho * Math.hypot(x - peca.x, y - peca.y)) / longe }),
  };

  mesa.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button || !receita) return;
    const alca = e.target.closest('[data-alca]')?.dataset.alca;
    const atual = receita.pecas[escolhida];
    // Quem já está escolhida continua, mesmo por baixo de outra: é ela que a pessoa está mexendo.
    const peca = alca || (atual && pecaEm(e, [atual]) === 0) ? escolhida : pecaEm(e);
    gesto = { id: e.pointerId, x: e.clientX, y: e.clientY, peca, como: { giro: girar, tamanho: esticar }[alca] ?? mover, alca, mexendo: null };
    if (peca !== null) mesa.setPointerCapture(e.pointerId);
  });
  // O dedo em cima de uma peça mexe nela; fora, rola a página.
  mesa.addEventListener('touchstart', (e) => { if (gesto && gesto.peca !== null) e.preventDefault(); }, { passive: false });
  mesa.addEventListener('pointermove', (e) => {
    if (e.pointerId !== gesto?.id || gesto.peca === null) return;
    if (!gesto.mexendo) {
      if (Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) < ARRASTOU) return;
      if (gesto.peca !== escolhida) aoEscolher(gesto.peca);
      aoComecar();
      gesto.mexendo = gesto.como.comecar(receita.pecas[gesto.peca], ...naBase({ clientX: gesto.x, clientY: gesto.y }));
    }
    aoMexer(gesto.como.mexer(gesto.mexendo, ...naBase(e)));
  });
  function acabar(e, tocou) {
    if (e.pointerId !== gesto?.id) return;
    const { mexendo, alca } = gesto;
    gesto = null;
    guia.hidden = true;
    if (mexendo) aoSoltar();
    else if (tocou && !alca) aoEscolher(pecaEm(e));
  }
  mesa.addEventListener('pointerup', (e) => {
    mesa.focus({ preventScroll: true });
    acabar(e, true);
  });
  mesa.addEventListener('pointercancel', (e) => acabar(e, false));

  return {
    /** @param {{ parada?: boolean }} [o]  parada: ninguém está arrastando, então a vista pode se ajustar */
    mostrar(nova, qual, { parada = true } = {}) {
      [receita, escolhida] = [nova, qual];
      if (parada) enquadrar();
      if (parada) desenhar();
      else quadro ||= requestAnimationFrame(desenhar);
    },
    focar() {
      mesa.focus({ preventScroll: true });
      mesa.scrollIntoView({ block: 'nearest' });
    },
    elemento: mesa,
  };
}
