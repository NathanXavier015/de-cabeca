// Oficina do Mix de escudos: de uma receita ao mix pronto, com o gabarito. Tudo em JavaScript puro; quem lê e grava arquivos é imagens.mjs.
//
// Receita { tipo: 'clubes'|'selecoes', base, apagar?: [{ formas, cor, folga = 2 }], pecas: Peca[] }
//   base e time: o nome do arquivo do escudo sem .png. "Q50602-2" é um escudo mais novo do time Q50602.
//   apagar: pinta por cima da base com a cor do ponto `cor` dela; cor null deixa vazio.
// Peca    { time, nome, formas, x, y, tamanho, giro = 0, espelho = false, esticar = 1, janela?: Forma[], minimo?, folga? }
//   x, y: onde fica o centro da peça, em pontos da base. tamanho: o maior lado, em pontos da base; esticar multiplica só a largura.
//   giro: graus, no sentido do relógio. janela: a peça só aparece nesta parte da base (como ela era antes de apagar).
//   A ordem da lista é a da frente: a última cobre as outras. Formas: ver recorte.mjs.
import { codificar } from '../../js/mix/grade.js';
import { alargar, corEm, limites, pintar, recortar, selecionar } from './recorte.mjs';

const MARGEM = 12; // pontos vazios em volta do mix
const MINIMO_VISIVEL = 40;
const OBRIGATORIOS = ['time', 'nome', 'formas', 'x', 'y', 'tamanho'];
const CAMPOS = [...OBRIGATORIOS, 'giro', 'espelho', 'esticar', 'janela', 'minimo', 'folga'];

const codigo = (arquivo) => arquivo.split('-')[0];
const juntar = (nomes) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);

/** A janela com a beira suave: de 0 a 1. */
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
function colar(tela, recorte, { x, y, tamanho, giro = 0, espelho = false, esticar = 1 }, janela, marcar) {
  const escala = tamanho / Math.max(recorte.l, recorte.a);
  const [meiaL, meiaA] = [(recorte.l * escala * esticar) / 2, (recorte.a * escala) / 2];
  const [cos, sen] = [Math.cos((giro * Math.PI) / 180), Math.sin((giro * Math.PI) / 180)];
  const [raioX, raioY] = [Math.abs(meiaL * cos) + Math.abs(meiaA * sen) + 1, Math.abs(meiaL * sen) + Math.abs(meiaA * cos) + 1];
  const n = Math.min(8, Math.max(3, Math.ceil(1.5 / (escala * Math.min(1, esticar)))));
  const { l, a, dados } = recorte;
  const soma = [0, 0, 0, 0];
  const somar = (px, py, peso) => {
    if (px < 0 || py < 0 || px >= l || py >= a) return;
    const i = (py * l + px) * 4;
    const alfa = (dados[i + 3] / 255) * peso;
    soma[0] += dados[i] * alfa; soma[1] += dados[i + 1] * alfa; soma[2] += dados[i + 2] * alfa; soma[3] += alfa;
  };
  for (let ty = Math.max(0, Math.floor(y - raioY - tela.y0)); ty < Math.min(tela.a, Math.ceil(y + raioY - tela.y0)); ty++) {
    for (let tx = Math.max(0, Math.floor(x - raioX - tela.x0)); tx < Math.min(tela.l, Math.ceil(x + raioX - tela.x0)); tx++) {
      soma.fill(0);
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const dx = tx + tela.x0 + (sx + 0.5) / n - x;
          const dy = ty + tela.y0 + (sy + 0.5) / n - y;
          let ox = (dx * cos + dy * sen) / (escala * esticar);
          if (espelho) ox = -ox;
          ox += l / 2 - 0.5;
          const oy = (dy * cos - dx * sen) / escala + a / 2 - 0.5;
          const [bx, by] = [Math.floor(ox), Math.floor(oy)];
          const [fx, fy] = [ox - bx, oy - by];
          somar(bx, by, (1 - fx) * (1 - fy)); somar(bx + 1, by, fx * (1 - fy)); somar(bx, by + 1, (1 - fx) * fy); somar(bx + 1, by + 1, fx * fy);
        }
      }
      if (!soma[3]) continue;
      const cor = [0, 1, 2].map((i) => soma[i] / soma[3]);
      let alfa = soma[3] / (n * n);
      if (janela) {
        const [wx, wy] = [tx + tela.x0, ty + tela.y0];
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

  const original = await ler(`${receita.base}.png`);
  const { l, a } = original;
  incluir(receita.base, 'a base');
  let base = original;
  const apagado = new Uint8Array(l * a);
  for (const { formas, cor, folga = 2 } of receita.apagar ?? []) {
    const mascara = alargar(selecionar(original, formas), l, a, folga);
    base = pintar(base, mascara, cor && corEm(original, cor));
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
      time.origem ??= new Uint8Array(escudo.l * escudo.a);
      time.medidas = [escudo.l, escudo.a];
      recorte.mascara.forEach((v, p) => { if (v) time.origem[p] = 1; });
      const janela = peca.janela && { l, a, valores: suavizar(selecionar(original, peca.janela), l, a) };
      camadas.push({ peca, time, recorte, janela });
    } catch (erro) {
      throw new Error(`peça ${i + 1} (${peca.nome}): ${erro.message}`);
    }
  }

  // Primeiro numa tela com folga; depois, só o quadrado que sobrou do que é visível.
  const folga = Math.max(l, a);
  const tela = { x0: -folga, y0: -folga, l: l + 2 * folga, a: a + 2 * folga };
  tela.dados = new Uint8ClampedArray(tela.l * tela.a * 4);
  const dono = new Uint8Array(tela.l * tela.a); // 0 = vazio, 1 = a base, 2 em diante = as peças
  for (let y = 0; y < a; y++) {
    const p = (y + folga) * tela.l + folga;
    tela.dados.set(base.dados.subarray(y * l * 4, (y + 1) * l * 4), p * 4);
    for (let x = 0; x < l; x++) if (base.dados[(y * l + x) * 4 + 3] >= 128) dono[p + x] = 1;
  }
  camadas.forEach(({ peca, recorte, janela }, i) => colar(tela, recorte, peca, janela, (p) => { dono[p] = i + 2; }));
  camadas.forEach(({ peca }, i) => {
    if (dono.reduce((n, v) => n + (v === i + 2), 0) < MINIMO_VISIVEL) throw new Error(`peça ${i + 1} (${peca.nome}): ficou escondida`);
  });

  const origemDaBase = (times[0].origem ??= new Uint8Array(l * a));
  times[0].medidas = [l, a];
  for (let p = 0; p < l * a; p++) if (!apagado[p] && dono[(Math.floor(p / l) + folga) * tela.l + folga + (p % l)] === 1) origemDaBase[p] = 1;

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
