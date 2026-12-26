// O mix na tela: a imagem, as peças acesas por cima e o toque. Só desenha a partir da grade; nunca lê pontos da imagem.
import { escapar } from '../comum/tela.js';
import { noPonto, paradas } from './grade.js';

const PISCA_MS = 2000;
const [DEDO, DE_FORA] = [10, 22]; // pontos da tela em volta do toque: em cima do mix e no vazio ao lado dele
const BASE = 1; // o primeiro time é a base: o fundo das peças
const DUAS_CASAS = (n) => `${(n * 100).toFixed(2)}%`;

/** Baixa uma imagem inteira. @returns {Promise<HTMLImageElement>} */
export function abrirImagem(src) {
  return new Promise((ok, falha) => {
    const imagem = new Image();
    imagem.onload = () => ok(imagem);
    imagem.onerror = () => falha(new Error('imagem indisponível'));
    imagem.src = src;
  });
}

/** Largura e altura de uma imagem ou de um canvas (o mix criado é um canvas). */
export const medidas = (imagem) => [imagem.naturalWidth ?? imagem.width, imagem.naturalHeight ?? imagem.height];

/** Uma cópia para pôr na página. O clone de um canvas nasce vazio: precisa ser desenhado de novo. */
function copiar(imagem, texto) {
  const copia = imagem.cloneNode();
  if (imagem instanceof HTMLCanvasElement) {
    copia.getContext('2d').drawImage(imagem, 0, 0);
    copia.setAttribute('role', 'img');
    copia.setAttribute('aria-label', texto);
    return copia;
  }
  return Object.assign(copia, { alt: texto, draggable: false });
}

/** Desenha em `tela` só os pontos da imagem que são dos times pedidos. */
function recortar(tela, { imagem, valores, l, a }, ks) {
  const mascara = Object.assign(document.createElement('canvas'), { width: l, height: a });
  const pincel = mascara.getContext('2d');
  const pontos = pincel.createImageData(l, a);
  for (let p = 0; p < valores.length; p++) if (ks.includes(valores[p])) pontos.data[p * 4 + 3] = 255;
  pincel.putImageData(pontos, 0, 0);
  [tela.width, tela.height] = medidas(imagem);
  const ctx = tela.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(mascara, 0, 0, tela.width, tela.height);
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(imagem, 0, 0);
}

/**
 * Uma imagem que sabe acender partes: serve para o mix e para o escudo original.
 * @param {HTMLElement} raiz  substitui o conteúdo
 * @param {{ imagem: HTMLImageElement|HTMLCanvasElement, valores: Uint8Array, l: number, a: number, texto: string }} o  imagem: já baixada (abrirImagem)
 * @returns {{ acender: (ks: number[]|null) => void }}  null mostra tudo
 */
export function montarQuadro(raiz, { imagem, valores, l, a, texto }) {
  const foto = copiar(imagem, texto);
  foto.classList.add('foto-do-quadro');
  const tela = document.createElement('canvas');
  tela.className = 'aceso';
  tela.hidden = true;
  tela.setAttribute('aria-hidden', 'true');
  raiz.classList.add('quadro');
  const [largura, altura] = medidas(imagem);
  raiz.style.setProperty('--razao', largura / altura);
  raiz.replaceChildren(foto, tela);
  return {
    acender(ks) {
      if (ks) recortar(tela, { imagem, valores, l, a }, ks);
      tela.hidden = !ks;
      raiz.classList.toggle('apagado', Boolean(ks));
    },
  };
}

let janela = null;
/** O mix bem grande, rolável, começando pelo ponto tocado (frações da largura e da altura). */
export function ampliar(imagem, texto, { fx = 0.5, fy = 0.5 } = {}) {
  if (!janela) {
    janela = document.createElement('dialog');
    janela.className = 'ampliado';
    janela.addEventListener('click', (e) => { if (e.target === janela) janela.close(); }); // no fundo escuro
    document.body.append(janela);
  }
  janela.setAttribute('aria-label', texto);
  janela.innerHTML = `<form method="dialog"><button class="fechar" aria-label="Fechar">×</button></form>
    <div class="rolagem" tabindex="0"></div>`;
  const rolagem = janela.querySelector('.rolagem');
  rolagem.append(copiar(imagem, texto));
  janela.showModal();
  rolagem.scrollTo(rolagem.scrollWidth * fx - rolagem.clientWidth / 2, rolagem.scrollHeight * fy - rolagem.clientHeight / 2);
}

const terco = (parte, nomes) => nomes[Math.min(2, Math.floor(parte * 3))];
/** Onde fica uma peça, para quem não vê o anel. */
export function lugar(x, y) {
  const [alto, lado] = [terco(y, ['no alto', 'no meio', 'embaixo']), terco(x, ['à esquerda', 'no centro', 'à direita'])];
  return alto === 'no meio' && lado === 'no centro' ? 'no centro' : `${alto}, ${lado}`;
}

/**
 * O mix da partida e do fim.
 * @param {HTMLElement} raiz
 * @param {{ imagem: HTMLImageElement|HTMLCanvasElement, valores: Uint8Array, l: number, a: number, texto: string, acao: string,
 *   aoTocar: (toque: { k: number|null, fx: number, fy: number }) => void }} o
 *   acao: o que o toque faz, para o leitor de tela; k null = fora das peças ou pelo teclado
 */
export function montarMix(raiz, { imagem, valores, l, a, texto, acao, aoTocar }) {
  raiz.innerHTML = `<button type="button" class="mix"><span></span><span class="anel" hidden></span><span class="so-leitor">${escapar(acao)}</span></button>`;
  const botao = raiz.firstElementChild;
  const [lugarDoQuadro, anel, leitor] = botao.children;
  const quadro = montarQuadro(lugarDoQuadro, { imagem, valores, l, a, texto });
  lugarDoQuadro.append(anel);
  const foto = lugarDoQuadro.firstElementChild;
  let fixo = null; // o destaque que fica
  let espera = null;
  let escolha = null; // { aoMarcar, aoConfirmar, marcado, lista, vez }

  function parar() {
    clearTimeout(espera);
    espera = null;
    quadro.acender(fixo);
  }
  function marcar(ponto, onde = null) {
    escolha.marcado = ponto;
    anel.hidden = !ponto;
    if (ponto) {
      anel.style.left = DUAS_CASAS((ponto.x + 0.5) / l);
      anel.style.top = DUAS_CASAS((ponto.y + 0.5) / a);
    }
    escolha.aoMarcar(ponto?.k ?? null, onde);
  }

  botao.addEventListener('click', (e) => {
    const teclado = e.detail === 0;
    const c = foto.getBoundingClientRect();
    const [fx, fy] = [(e.clientX - c.left) / c.width, (e.clientY - c.top) / c.height];
    const perto = (raio) => noPonto(valores, l, a, fx * l, fy * a, (raio * l) / c.width, BASE);
    const ponto = teclado ? null : perto(DEDO) ?? perto(DE_FORA);
    if (!escolha) aoTocar(teclado ? { k: null, fx: 0.5, fy: 0.5 } : { k: ponto?.k ?? null, fx, fy });
    else if (!teclado) marcar(ponto);
    else if (escolha.marcado) escolha.aoConfirmar(escolha.marcado.k);
  });
  botao.addEventListener('keydown', (e) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!escolha || !passo) return;
    e.preventDefault();
    escolha.lista ??= paradas(valores, l, a);
    const { lista } = escolha;
    escolha.vez = (escolha.vez + (escolha.vez < 0 && passo < 0 ? 0 : passo) + lista.length) % lista.length;
    const p = lista[escolha.vez];
    marcar(p, lugar(p.x / l, p.y / a));
  });

  return {
    /** Acende os times pedidos e deixa assim; null mostra tudo. */
    acender(ks) {
      fixo = ks;
      parar();
    },
    /** Acende por um instante e volta ao que estava. */
    piscar(k, ms = PISCA_MS) {
      clearTimeout(espera);
      quadro.acender([k]);
      return new Promise((ok) => { espera = setTimeout(() => { parar(); ok(); }, ms); });
    },
    /**
     * A pessoa escolhe uma peça: o toque ou as setas põem o anel, sem acender nada.
     * @param {{ aoMarcar: (k: number|null, onde: string|null) => void, aoConfirmar: (k: number) => void }} o  onde: só pelas setas
     */
    escolher({ aoMarcar, aoConfirmar }) {
      parar();
      quadro.acender(null);
      escolha = { aoMarcar, aoConfirmar, marcado: null, lista: null, vez: -1 };
      leitor.textContent = 'Escolha a peça com as setas';
      botao.classList.add('escolhendo');
      botao.focus({ preventScroll: true });
    },
    marcado: () => escolha?.marcado?.k ?? null,
    pararDeEscolher() {
      escolha = null;
      anel.hidden = true;
      leitor.textContent = acao;
      botao.classList.remove('escolhendo');
      parar();
    },
    parar,
  };
}
