// As áreas de um escudo: as manchas de uma cor só que o toque pega na tela de criar. Quem as separa é ferramentas/mix/areas.mjs.
// Tudo a partir da grade, sem ler a imagem. Roda no navegador e no Node.
// Uma seleção é uma lista de números de área, em ordem crescente.
import { decodificar, noPonto } from './grade.js';

/** @typedef {{ l: number, a: number, valores: Uint8Array, cores: number[][], n: number }} Areas  valores: 0 = vazio, 1 a n = a área */

const PEDACO = 0.03; // o gomo de uma bola e a letra de um nome ocupam menos que isto do escudo; a listra do fundo, mais
const FUNDO = 0.15; // do lado de uma área que ocupa mais que isto, o dedo prefere a pequena
const FUNDO_DO_ESCUDO = 0.25; // e a que ocupa mais que isto é o fundo do escudo todo
const MOLDURA = 0.5; // e a que cerca mais que isto é a moldura dele
const EM_VOLTA = 0.6; // quem encosta em mais que isto da beira da seleção está em volta dela
const POUCO_CONTORNO = 0.15; // vizinha que encosta menos que isto não tapa o buraco
const FINA = 0.5; // nem a que tem menos que isto da largura da mais larga: é o contorno do desenho
const crescente = (lista) => [...new Set(lista)].sort((x, y) => x - y);

/** @returns {Areas} */
export const lerAreas = ({ cores, ...grade }) => ({ l: grade.l, a: grade.a, valores: decodificar(grade), cores, n: cores.length });

/** Todas as áreas, em lista. */
export const todas = ({ n }) => Array.from({ length: n }, (_, i) => i + 1);

export function mascara({ valores, n }, lista) {
  const escolhida = new Uint8Array(n + 1);
  for (const k of lista) escolhida[k] = 1;
  return valores.map((v) => escolhida[v]);
}

/** Os vizinhos de cima, de baixo e dos lados do ponto p. Chama com -1 fora da imagem. */
function cadaVizinho({ l, a }, p, chamar) {
  const x = p % l;
  chamar(x > 0 ? p - 1 : -1);
  chamar(x < l - 1 ? p + 1 : -1);
  chamar(p >= l ? p - l : -1);
  chamar(p + l < l * a ? p + l : -1);
}

const grafos = new WeakMap();
/** Quem encosta em quem, e em quantos pontos. O nó 0 é o lado de fora; os vazios cercados pelo escudo são nós depois das áreas. */
function grafo(areas) {
  if (grafos.has(areas)) return grafos.get(areas);
  const { l, a, valores, n } = areas;
  const no = Int32Array.from(valores, (v) => v || -1);
  const espalhar = (inicio, k) => {
    const fila = [inicio];
    no[inicio] = k;
    while (fila.length) cadaVizinho(areas, fila.pop(), (q) => { if (q >= 0 && no[q] === -1) { no[q] = k; fila.push(q); } });
  };
  for (let p = 0; p < no.length; p++) if (no[p] === -1 && (p < l || p >= l * (a - 1) || p % l === 0 || p % l === l - 1)) espalhar(p, 0);
  let nos = n + 1;
  for (let p = 0; p < no.length; p++) if (no[p] === -1) espalhar(p, nos++);
  const ligados = Array.from({ length: nos }, () => new Map());
  const encostar = (x, y) => ligados[x].set(y, (ligados[x].get(y) ?? 0) + 1);
  const tamanhos = new Array(nos).fill(0);
  for (let p = 0; p < no.length; p++) {
    tamanhos[no[p]]++;
    cadaVizinho(areas, p, (q) => { const outro = q < 0 ? 0 : no[q]; if (outro !== no[p]) { encostar(no[p], outro); if (q < 0) encostar(0, no[p]); } });
  }
  const beira = (k) => [...ligados[k].values()].reduce((s, v) => s + v, 0);
  const pronto = { ligados, larguras: tamanhos.map((t, k) => (2 * t) / (beira(k) || 1)), tamanhos, visiveis: tamanhos.slice(1, n + 1).reduce((s, t) => s + t, 0) };
  grafos.set(areas, pronto);
  return pronto;
}

/** A lista e tudo o que ela cerca: o que não dá para alcançar do lado de fora sem passar por ela. */
export function comDentro(areas, lista) {
  const { ligados } = grafo(areas);
  const visto = new Set([0, ...lista]);
  const fila = [0];
  while (fila.length) for (const k of ligados[fila.pop()].keys()) if (!visto.has(k)) { visto.add(k); fila.push(k); }
  const alcancado = new Set([...visto].filter((k) => !lista.includes(k)));
  return todas(areas).filter((k) => !alcancado.has(k));
}

/**
 * A lista e as vizinhas dela, com o que elas cercam. Primeiro as pequenas; se não há, a maior que cerca a lista ou encosta em quase toda a beira dela.
 * O fundo do escudo e a moldura que cerca o escudo todo ficam de fora.
 */
export function emVolta(areas, lista) {
  const { ligados } = grafo(areas);
  const beira = new Map(); // vizinha → em quantos pontos encosta na lista
  for (const k of lista) for (const [outra, n] of ligados[k]) if (!lista.includes(outra)) beira.set(outra, (beira.get(outra) ?? 0) + n);
  const total = [...beira.values()].reduce((s, n) => s + n, 0);
  const vizinhas = [...beira.keys()].filter((k) => k && k <= areas.n).map((k) => ({ k, dentro: comDentro(areas, [k]) }))
    .filter(({ k, dentro }) => parteDoEscudo(areas, k) <= FUNDO_DO_ESCUDO && dentro.reduce((s, d) => s + parteDoEscudo(areas, d), 0) <= MOLDURA);
  const pequenas = vizinhas.filter(({ k }) => ePequena(areas, k));
  const cercam = vizinhas.filter(({ k, dentro }) => beira.get(k) >= total * EM_VOLTA || lista.every((outra) => dentro.includes(outra)));
  const entram = (pequenas.length ? pequenas : cercam).map(({ k }) => k);
  return entram.length ? comDentro(areas, crescente([...lista, ...entram])) : crescente(lista);
}

/** Que parte do escudo a área ocupa, de 0 a 1. */
export const parteDoEscudo = (areas, k) => grafo(areas).tamanhos[k] / grafo(areas).visiveis;
/** Tem tamanho de pedaço de símbolo, e não de fundo? */
export const ePequena = (areas, k) => parteDoEscudo(areas, k) <= PEDACO;

/**
 * A área que o dedo quis: a do ponto; se ela é fundo, a pequena mais próxima até `raio`; no vazio, a mais próxima.
 * @param {number} [fundo]  a partir de que parte do escudo uma área é fundo
 * @param {Uint8Array} [valores]  a grade à vista, se já saiu alguma parte (tapar)
 */
export function tocada(areas, x, y, raio, fundo = FUNDO, valores = areas.valores) {
  const { l, a, n } = areas;
  const perto = (lista) => noPonto(lista, l, a, x - 0.5, y - 0.5, raio)?.k ?? null;
  const dentro = x >= 0 && y >= 0 && x < l && y < a;
  const exata = dentro ? valores[Math.floor(y) * l + Math.floor(x)] : 0;
  const pequena = Array.from({ length: n + 1 }, (_, k) => k > 0 && parteDoEscudo(areas, k) <= fundo);
  if (pequena[exata]) return exata;
  const recorte = new Uint8Array(valores.length);
  for (let py = Math.max(0, Math.floor(y - raio)); py <= Math.min(a - 1, y + raio); py++) {
    for (let px = Math.max(0, Math.floor(x - raio)); px <= Math.min(l - 1, x + raio); px++) if (pequena[valores[py * l + px]]) recorte[py * l + px] = valores[py * l + px];
  }
  return perto(recorte) ?? (exata || perto(valores));
}

/** @returns {[number, number, number, number]|null} [x0, y0, x1, y1), a caixa da seleção */
export function caixa({ l, a, valores, n }, lista) {
  const escolhida = new Uint8Array(n + 1);
  for (const k of lista) escolhida[k] = 1;
  let [x0, y0, x1, y1] = [l, a, 0, 0];
  for (let p = 0; p < valores.length; p++) {
    if (!escolhida[valores[p]]) continue;
    const x = p % l;
    const y = (p - x) / l;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
  }
  return x1 ? [x0, y0, x1, y1] : null;
}

/** A grade sem as áreas apagadas: cada ponto do buraco passa a ser da vizinha mais próxima, ou do vazio se é ele quem mais encosta. */
export function tapar(areas, listas) {
  const buraco = mascara(areas, listas.flat());
  const { larguras } = grafo(areas);
  const novos = areas.valores.slice();
  const visto = new Uint8Array(novos.length);
  for (let inicio = 0; inicio < novos.length; inicio++) {
    if (!buraco[inicio] || visto[inicio]) continue;
    const pontos = [inicio]; // um buraco ligado de cada vez
    const contorno = new Map();
    visto[inicio] = 1;
    for (let i = 0; i < pontos.length; i++) {
      cadaVizinho(areas, pontos[i], (q) => {
        if (q >= 0 && buraco[q]) { if (!visto[q]) { visto[q] = 1; pontos.push(q); } return; }
        const k = q < 0 ? 0 : areas.valores[q];
        contorno.set(k, (contorno.get(k) ?? 0) + 1);
      });
    }
    const total = [...contorno.values()].reduce((s, v) => s + v, 0);
    const [maior] = [...contorno].reduce((m, v) => (v[1] > m[1] ? v : m));
    let encostam = maior === 0 ? [] : [...contorno].filter(([k, v]) => k === maior || (k && v >= total * POUCO_CONTORNO));
    const largura = Math.max(...encostam.map(([k]) => larguras[k]));
    const largas = encostam.filter(([k]) => larguras[k] >= largura * FINA);
    if (largas.reduce((s, [, v]) => s + v, 0) >= total / 2) encostam = largas;
    const servem = new Set(encostam.map(([k]) => k));
    const falta = new Set(pontos);
    let fila = pontos;
    if (!servem.size) fila.forEach((p) => { novos[p] = 0; });
    // De fora para dentro, uma camada por vez.
    while (servem.size && fila.length) {
      const camada = [];
      for (const p of fila) {
        let k = 0;
        cadaVizinho(areas, p, (q) => { if (!k && q >= 0 && !falta.has(q) && servem.has(novos[q])) k = novos[q]; });
        if (k) camada.push([p, k]);
      }
      if (!camada.length) break;
      for (const [p, k] of camada) { novos[p] = k; falta.delete(p); }
      fila = fila.filter((p) => falta.has(p));
    }
  }
  return novos;
}

/** A seleção em poucos pares [área, com o que está dentro], para caber no link. */
export function resumirAreas(areas, lista) {
  const falta = new Set(lista);
  const pares = lista.map((k) => [k, comDentro(areas, [k])]).filter(([, dentro]) => dentro.length > 1 && dentro.every((k) => falta.has(k)))
    .sort((x, y) => y[1].length - x[1].length || x[0] - y[0])
    .flatMap(([k, dentro]) => {
      if (!falta.has(k)) return [];
      dentro.forEach((d) => falta.delete(d));
      return [[k, true]];
    });
  return [...pares, ...[...falta].map((k) => [k, false])].sort((x, y) => x[0] - y[0]);
}

/** Desfaz resumirAreas. */
export const abrirAreas = (areas, pares) => crescente(pares.flatMap(([k, dentro]) => (dentro ? comDentro(areas, [k]) : [k])));
