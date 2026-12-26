// Escudos desenhados para os testes da tela de criar: 200×200, com formas em lugares conhecidos, e as áreas que o robô acha neles.
import { crc32, deflateSync } from 'node:zlib';
import { codificar } from '../../js/mix/grade.js';
import { separarAreas } from '../../ferramentas/mix/areas.mjs';

const LADO = 200;
const BRANCO = [255, 255, 255];
const no = (x, y, x0, x1, y0, y1) => x >= x0 && x < x1 && y >= y0 && y < y1;
const roda = (x, y, cx, cy, r) => Math.min(1, Math.max(0, r + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy))); // a beira é macia
const misturar = (a, b, parte) => a.map((v, i) => v * (1 - parte) + b[i] * parte);

/** O que há em cada escudo, sobre um fundo quadrado de 10 a 190. */
const DESENHOS = {
  // Vermelho que escurece para baixo; quadrado branco em cima; bola amarela de miolo preto embaixo.
  Q101: (x, y) => {
    if (no(x, y, 60, 140, 30, 70)) return BRANCO;
    const fundo = [220 - y / 2, 20, 30];
    return misturar(misturar(fundo, [250, 210, 0], roda(x, y, 100, 130, 30)), [10, 10, 10], roda(x, y, 100, 130, 12));
  },
  Q102: (x, y) => (no(x, y, 85, 115, 50, 150) ? BRANCO : [20, 60, 170]), // uma letra
  Q103: (x, y) => (no(x, y, 70, 130, 70, 130) ? [220, 170, 40] : BRANCO), // uma coroa
  Q105: (x, y) => (no(x, y, 40, 80, 40, 120) ? [230, 30, 30] : [15, 15, 15]), // uma listra à esquerda
  Q113: (x, y) => (no(x, y, 100, 160, 60, 100) ? [250, 130, 0] : [0, 130, 60]), // uma águia à direita
};
export const PARA_CRIAR = Object.keys(DESENHOS);

function desenhar(cor) {
  const dados = new Uint8ClampedArray(LADO * LADO * 4);
  for (let y = 10; y < 190; y++) for (let x = 10; x < 190; x++) dados.set([...cor(x, y), 255], (y * LADO + x) * 4);
  return { l: LADO, a: LADO, dados };
}

function emPng({ l, a, dados }) {
  const pedaco = (tipo, corpo) => {
    const miolo = Buffer.concat([Buffer.from(tipo), corpo]);
    const [tamanho, soma] = [Buffer.alloc(4), Buffer.alloc(4)];
    tamanho.writeUInt32BE(corpo.length);
    soma.writeUInt32BE(crc32(miolo));
    return Buffer.concat([tamanho, miolo, soma]);
  };
  const cabeca = Buffer.alloc(13);
  cabeca.writeUInt32BE(l, 0);
  cabeca.writeUInt32BE(a, 4);
  cabeca.set([8, 6, 0, 0, 0], 8);
  const linhas = Buffer.concat(Array.from({ length: a }, (_, y) => Buffer.concat([Buffer.of(0), Buffer.from(dados.slice(y * l * 4, (y + 1) * l * 4))])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pedaco('IHDR', cabeca), pedaco('IDAT', deflateSync(linhas)), pedaco('IEND', Buffer.alloc(0))]);
}

const prontos = Object.fromEntries(Object.entries(DESENHOS).map(([id, cor]) => {
  const imagem = desenhar(cor);
  const { l, a, valores, cores } = separarAreas(imagem);
  return [id, { png: emPng(imagem), areas: { ...codificar(l, a, valores), cores }, em: (x, y) => valores[y * l + x] }];
}));

/** O PNG de um escudo de teste, ou undefined. */
export const pngDoEscudo = (id) => prontos[id]?.png;
/** O número da área de um ponto do escudo. */
export const areaEm = (id, x, y) => prontos[id].em(x, y);
export const arquivosDeCriar = () => ({
  'criar.json': PARA_CRIAR,
  'filtros.json': {
    ligas: [['Portugal', [['Liga Portugal', ['Q102', 'Q113']]]], ['Outros países', [['Brasil', ['Q105']], ['Espanha', ['Q103']], ['Inglaterra', ['Q101']]]]],
    elementos: [['Bichos', [['Pássaros', ['Q113']]]], ['Figuras', [['Bola', ['Q101']], ['Coroa', ['Q103']]]], ['Letras', [['Iniciais', ['Q102', 'Q105', 'Q113']]]]],
  },
  ...Object.fromEntries(Object.entries(prontos).map(([id, { areas }]) => [`areas/${id}.json`, areas])),
});
