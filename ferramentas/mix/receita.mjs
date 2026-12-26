// Oficina do Mix de escudos: de uma receita ao mix pronto, com o gabarito. Tudo em JavaScript puro; quem lê e grava arquivos é imagens.mjs.
//
// Receita { tipo: 'clubes'|'selecoes', base, ampliar = 1, apagar?: [{ formas, cor, folga = 2 }], pecas: Peca[] }
//   base e time: o nome do arquivo do escudo sem .png. "Q50602-2" é um escudo mais novo do time Q50602.
//   ampliar: quantas vezes o mix é maior que a base, para uma base pequena; as medidas da receita continuam em pontos da base.
//   apagar: pinta por cima da base com a cor do ponto `cor` dela, ou "perto" para as cores de volta; cor null deixa vazio.
// Peca    { time, nome, formas, x, y, tamanho | escala, ancora?, giro = 0, espelho = false, esticar = 1, janela?: Forma[], tinta?, minimo?, folga? }
//   x, y: onde fica o centro da peça, em pontos da base; com ancora: [ax, ay], onde fica esse ponto do escudo de origem.
//   tamanho: o maior lado, em pontos da base; ou escala: quantas vezes o tamanho original. esticar multiplica só a largura.
//   giro: graus, no sentido do relógio. janela: a peça só aparece nesta parte da base (como ela era antes de apagar).
//   tinta: [x, y], para uma peça de uma cor só: ela sai na cor deste ponto do seu próprio escudo.
//   A ordem da lista é a da frente: a última cobre as outras. Formas: ver recorte.mjs.
import { codificar } from '../../js/mix/grade.js';
import { alargar, comBeira, completar, corEm, limites, pintar, recortar, selecionar } from './recorte.mjs';

const MARGEM = 12; // pontos vazios em volta do mix
const MINIMO_VISIVEL = 40;
const CAMPOS_DA_RECEITA = ['tipo', 'base', 'ampliar', 'apagar', 'pecas'];
const OBRIGATORIOS = ['time', 'nome', 'formas', 'x', 'y'];
const CAMPOS = [...OBRIGATORIOS, 'tamanho', 'escala', 'ancora', 'giro', 'espelho', 'esticar', 'janela', 'tinta', 'minimo', 'folga'];

const codigo = (arquivo) => arquivo.split('-')[0];
const juntar = (nomes) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);

/** A máscara com a beira suave: de 0 a 1. */
function suavizar(mascara, l, a) {
  const em = (x, y) => (x < 0 || y < 0 || x >= l || y >= a ? 0 : mascara[y * l + x]);
  return Float32Array.from(mascara, (_, p) => {
    const x = p % l;
    const y = (p - x) / l;
    let soma = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) soma += em(x + dx, y + dy) * (2 - Math.abs(dx)) * (2 - Math.abs(dy));
    return soma / 16;
  });
}

/** Põe a peça na tela. `marcar(ponto)` é chamado onde ela cobre pelo menos metade. A tela começa em (tela.x0, tela.y0) da base. */
function colar(tela, recorte, { x, y, tamanho, escala = tamanho / Math.max(recorte.l, recorte.a), ancora, giro = 0, espelho = false, esticar = 1 }, janela, marcar) {
  const [ax, ay] = ancora ? [ancora[0] - recorte.x, ancora[1] - recorte.y] : [recorte.l / 2, recorte.a / 2]; // dentro do recorte
  const [cos, sen] = [Math.cos((giro * Math.PI) / 180), Math.sin((giro * Math.PI) / 180)];
  const cantos = [[0, 0], [recorte.l, 0], [0, recorte.a], [recorte.l, recorte.a]].map(([px, py]) => {
    const [dx, dy] = [(px - ax) * escala * esticar * (espelho ? -1 : 1), (py - ay) * escala];
    return [x + dx * cos - dy * sen, y + dx * sen + dy * cos];
  });
  const [xs, ys] = [cantos.map((c) => c[0]), cantos.map((c) => c[1])];
  const n = Math.min(8, Math.max(3, Math.ceil(1.5 / (escala * Math.min(1, esticar)))));
  const { l, a, dados } = recorte;
  const soma = [0, 0, 0, 0];
  const somar = (px, py, peso) => {
    if (px < 0 || py < 0 || px >= l || py >= a) return;
    const i = (py * l + px) * 4;
    const alfa = (dados[i + 3] / 255) * peso;
    soma[0] += dados[i] * alfa; soma[1] += dados[i + 1] * alfa; soma[2] += dados[i + 2] * alfa; soma[3] += alfa;
  };
  for (let ty = Math.max(0, Math.floor(Math.min(...ys) - 1 - tela.y0)); ty < Math.min(tela.a, Math.ceil(Math.max(...ys) + 1 - tela.y0)); ty++) {
    for (let tx = Math.max(0, Math.floor(Math.min(...xs) - 1 - tela.x0)); tx < Math.min(tela.l, Math.ceil(Math.max(...xs) + 1 - tela.x0)); tx++) {
      soma.fill(0);
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const dx = tx + tela.x0 + (sx + 0.5) / n - x;
          const dy = ty + tela.y0 + (sy + 0.5) / n - y;
          let ox = (dx * cos + dy * sen) / (escala * esticar);
          if (espelho) ox = -ox;
          ox += ax - 0.5;
          const oy = (dy * cos - dx * sen) / escala + ay - 0.5;
          const [bx, by] = [Math.floor(ox), Math.floor(oy)];
          const [fx, fy] = [ox - bx, oy - by];
          somar(bx, by, (1 - fx) * (1 - fy)); somar(bx + 1, by, fx * (1 - fy)); somar(bx, by + 1, (1 - fx) * fy); somar(bx + 1, by + 1, fx * fy);
        }
      }
      if (!soma[3]) continue;
      const cor = [0, 1, 2].map((i) => soma[i] / soma[3]);
      let alfa = soma[3] / (n * n);
      if (janela) {
        const [wx, wy] = [Math.floor((tx + tela.x0) / janela.ampliar), Math.floor((ty + tela.y0) / janela.ampliar)];
        alfa *= wx < 0 || wy < 0 || wx >= janela.l || wy >= janela.a ? 0 : janela.valores[wy * janela.l + wx];
      }
      const p = ty * tela.l + tx;
      const i = p * 4;
      const atras = (tela.dados[i + 3] / 255) * (1 - alfa);
      const total = alfa + atras;
      if (total) for (let c = 0; c < 3; c++) tela.dados[i + c] = (cor[c] * alfa + tela.dados[i + c] * atras) / total;
      tela.dados[i + 3] = total * 255;
      if (alfa >= 0.5) marcar(p);
    }
  }
}

function conferir(peca) {
  const estranho = Object.keys(peca).find((k) => !CAMPOS.includes(k));
  if (estranho) throw new Error(`campo desconhecido: ${estranho}`);
  const falta = OBRIGATORIOS.find((k) => peca[k] === undefined);
  if (falta) throw new Error(`falta ${falta}`);
  if (!peca.tamanho && !peca.escala) throw new Error('falta tamanho ou escala');
  if (peca.tamanho && peca.escala) throw new Error('tamanho ou escala, não os dois');
}

/**
 * @param {Object} receita
 * @param {{ ler: (arquivo: string) => Promise<{ l: number, a: number, dados: Uint8ClampedArray }>, nome: (q: string) => string|undefined }} apoio
 * @returns {Promise<{ imagem: { l: number, a: number, dados: Uint8ClampedArray }, gabarito: { times: Object[], grade: Object } }>}
 */
export async function executar(receita, { ler, nome }) {
  const times = [];
  const incluir = (arquivo, peca) => {
    const id = codigo(arquivo);
    let time = times.find((t) => t.id === id);
    if (!time) {
      if (!nome(id)) throw new Error(`time sem nome: ${id}`);
      time = { id, nome: nome(id), pecas: [], escudo: `${arquivo}.png` };
      times.push(time);
    }
    if (time.escudo !== `${arquivo}.png`) throw new Error(`${id} aparece com dois escudos diferentes`);
    if (!time.pecas.includes(peca)) time.pecas.push(peca);
    return time;
  };

  const estranho = Object.keys(receita).find((k) => !CAMPOS_DA_RECEITA.includes(k));
  if (estranho) throw new Error(`campo desconhecido: ${estranho}`);
  const { ampliar = 1 } = receita;
  const original = await ler(`${receita.base}.png`);
  const { l, a } = original;
  incluir(receita.base, 'a base');
  let base = original;
  const apagado = new Uint8Array(l * a);
  for (const { formas, cor, folga = 2 } of receita.apagar ?? []) {
    const mascara = alargar(selecionar(original, formas), l, a, folga);
    if (cor === 'perto') base = completar(base, mascara);
    else base = cor ? pintar(base, suavizar(mascara, l, a), corEm(original, cor)) : pintar(base, comBeira(base, mascara), null);
    mascara.forEach((v, p) => { if (v) apagado[p] = 1; });
  }

  const camadas = [];
  for (const [i, peca] of receita.pecas.entries()) {
    try {
      conferir(peca);
      const time = incluir(peca.time, peca.nome);
      const escudo = await ler(`${peca.time}.png`);
      const recorte = recortar(escudo, peca.formas, peca);
      if (!recorte) throw new Error('nada selecionado');
      if (peca.tinta) {
        const cor = corEm(escudo, peca.tinta).slice(0, 3);
        for (let p = 0; p < recorte.dados.length; p += 4) recorte.dados.set(cor, p);
      }
      time.origem ??= new Uint8Array(escudo.l * escudo.a);
      time.medidas = [escudo.l, escudo.a];
      recorte.mascara.forEach((v, p) => { if (v) time.origem[p] = 1; });
      const janela = peca.janela && { l, a, ampliar, valores: suavizar(selecionar(original, peca.janela), l, a) };
      camadas.push({ peca, time, recorte, janela });
    } catch (erro) {
      throw new Error(`peça ${i + 1} (${peca.nome}): ${erro.message}`);
    }
  }

  // Primeiro numa tela com folga; depois, só o quadrado que sobrou do que é visível.
  const [L, A] = [Math.round(l * ampliar), Math.round(a * ampliar)];
  const folga = Math.max(L, A);
  const tela = { x0: -folga, y0: -folga, l: L + 2 * folga, a: A + 2 * folga };
  tela.dados = new Uint8ClampedArray(tela.l * tela.a * 4);
  const dono = new Uint8Array(tela.l * tela.a); // 0 = vazio, 1 = a base, 2 em diante = as peças
  if (ampliar === 1) {
    for (let y = 0; y < a; y++) {
      const p = (y + folga) * tela.l + folga;
      tela.dados.set(base.dados.subarray(y * l * 4, (y + 1) * l * 4), p * 4);
      for (let x = 0; x < l; x++) if (base.dados[(y * l + x) * 4 + 3] >= 128) dono[p + x] = 1;
    }
  } else {
    colar(tela, { ...base, x: 0, y: 0 }, { x: 0, y: 0, ancora: [0, 0], escala: ampliar }, null, (p) => { dono[p] = 1; });
  }
  const ampliada = ({ x, y, tamanho, escala, ...resto }) => ({ ...resto, x: x * ampliar, y: y * ampliar, ...(tamanho ? { tamanho: tamanho * ampliar } : { escala: escala * ampliar }) });
  camadas.forEach(({ peca, recorte, janela }, i) => colar(tela, recorte, ampliada(peca), janela, (p) => { dono[p] = i + 2; }));
  const visiveis = new Array(camadas.length + 2).fill(0);
  dono.forEach((v) => { visiveis[v]++; });
  camadas.forEach(({ peca }, i) => {
    if (visiveis[i + 2] < MINIMO_VISIVEL) throw new Error(`peça ${i + 1} (${peca.nome}): ficou escondida`);
  });

  const origemDaBase = (times[0].origem ??= new Uint8Array(l * a));
  times[0].medidas = [l, a];
  const naTela = (v) => Math.floor((v + 0.5) * ampliar) + folga;
  for (let p = 0; p < l * a; p++) if (!apagado[p] && dono[naTela(Math.floor(p / l)) * tela.l + naTela(p % l)] === 1) origemDaBase[p] = 1;

  const [x0, y0, x1, y1] = limites(tela);
  const lado = Math.max(x1 - x0, y1 - y0) + 2 * MARGEM;
  const [cx, cy] = [Math.floor((x0 + x1 - lado) / 2), Math.floor((y0 + y1 - lado) / 2)];
  const imagem = { l: lado, a: lado, dados: new Uint8ClampedArray(lado * lado * 4) };
  const valores = new Uint8Array(lado * lado);
  const valorDe = [0, 1, ...camadas.map(({ time }) => times.indexOf(time) + 1)];
  for (let y = Math.max(0, -cy); y < lado && y + cy < tela.a; y++) {
    for (let x = Math.max(0, -cx); x < lado && x + cx < tela.l; x++) {
      const p = (y + cy) * tela.l + x + cx;
      imagem.dados.set(tela.dados.subarray(p * 4, p * 4 + 4), (y * lado + x) * 4);
      valores[y * lado + x] = valorDe[dono[p]];
    }
  }
  return {
    imagem,
    gabarito: { times: times.map(({ id, nome: n, pecas, escudo, origem, medidas }) => ({ id, nome: n, pecas: juntar(pecas), escudo, origem: codificar(...medidas, origem) })), grade: codificar(lado, lado, valores) },
  };
}
