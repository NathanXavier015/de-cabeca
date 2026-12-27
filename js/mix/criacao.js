// A receita de um mix criado: a base, o que saiu dela e as peças. Aqui ficam as contas de posição, sem desenhar nada. Roda no navegador e no Node.
//
// Receita { base: 'Q80955', apagadas: number[][], pecas: Peca[] }   listas de áreas (areas.js); a última peça cobre as outras
// Peca    { escudo: 'Q19480', areas: number[], x, y, tamanho, giro, espelho }
//   x, y: o centro da caixa da peça, em pontos da base; tamanho: o maior lado da caixa; giro: graus, no sentido do relógio
import { caixa, mascara, tapar, todas } from './areas.js';

export const MINIMO_DE_TIMES = 3;
export const MAXIMO_DE_TIMES = 16;
export const MAXIMO_DE_PECAS = 24;
export const LIMITES = { posicao: [-150, 650], tamanho: [16, 700], passoDoGiro: 2 };
const [MINIMO_A_VISTA, PARTE_A_VISTA] = [100, 0.15]; // para mandar: pontos à vista, e que parte da peça eles são
const MARGEM = 12; // pontos vazios em volta do mix

const entre = (v, [menor, maior]) => Math.min(maior, Math.max(menor, Math.round(v)));
/** O time de um escudo: "Q50602-2" é um escudo mais novo do Q50602. */
export const idDe = (escudo) => escudo.split('-')[0];
/** Os times da receita, sem repetir. A base é o primeiro. */
export const timesDa = ({ base, pecas }) => [...new Set([base, ...pecas.map((p) => p.escudo)].map(idDe))];
/** Já há o que perder, ou só a base escolhida? */
export const temTrabalho = ({ apagadas, pecas }) => apagadas.length + pecas.length > 0;

/** A peça com as mudanças, em inteiros e dentro dos limites. */
export function ajustar(peca, mudancas) {
  const nova = { ...peca, ...mudancas };
  const { posicao, tamanho, passoDoGiro } = LIMITES;
  const giro = Math.round(nova.giro / passoDoGiro) * passoDoGiro;
  return { ...nova, x: entre(nova.x, posicao), y: entre(nova.y, posicao), tamanho: entre(nova.tamanho, tamanho), giro: ((giro % 360) + 360) % 360 };
}

/** Do escudo de origem para o mix (ida) e de volta. `limites`: a caixa da peça no escudo dela. */
export function transformar({ x, y, tamanho, giro, espelho }, [x0, y0, x1, y1]) {
  const escala = tamanho / Math.max(x1 - x0, y1 - y0);
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const lado = espelho ? -1 : 1;
  const [cos, sen] = [Math.cos((giro * Math.PI) / 180), Math.sin((giro * Math.PI) / 180)];
  const ida = (px, py) => {
    const [dx, dy] = [(px - cx) * escala * lado, (py - cy) * escala];
    return [x + dx * cos - dy * sen, y + dx * sen + dy * cos];
  };
  const volta = (px, py) => {
    const [dx, dy] = [px - x, py - y];
    return [((dx * cos + dy * sen) / escala) * lado + cx, (dy * cos - dx * sen) / escala + cy];
  };
  return { ida, volta, escala, cantos: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([px, py]) => ida(px, py)) };
}

/**
 * De quem é cada ponto do mix, no formato da grade do dia: 0 = vazio, k = timesDa(receita)[k - 1].
 * @param {(escudo: string) => import('./areas.js').Areas} areasDe
 * @returns {{ x0: number, y0: number, lado: number, valores: Uint8Array, visiveis: number[], inteiras: number[], daBase: number }}
 *   (x0, y0): o canto do quadrado, em pontos da base; visiveis: quantos pontos de cada peça ficam à vista; inteiras: quantos ela tem ao todo
 */
export function comporGrade(receita, areasDe) {
  const base = areasDe(receita.base);
  const times = timesDa(receita);
  const pecas = receita.pecas.map((peca) => {
    const areas = areasDe(peca.escudo);
    const limites = caixa(areas, peca.areas);
    return { areas, daPeca: mascara(areas, peca.areas), ...transformar(peca, limites) };
  });
  const cantos = pecas.flatMap((p) => p.cantos);
  const menor = (i) => Math.floor(Math.min(0, ...cantos.map((c) => c[i])));
  const [tx, ty] = [menor(0), menor(1)];
  const L = Math.ceil(Math.max(base.l, ...cantos.map((c) => c[0]))) - tx;
  const A = Math.ceil(Math.max(base.a, ...cantos.map((c) => c[1]))) - ty;
  const dono = new Uint8Array(L * A); // 1 = a base, 2 em diante = as peças
  tapar(base, receita.apagadas).forEach((v, p) => { if (v) dono[(Math.floor(p / base.l) - ty) * L + (p % base.l) - tx] = 1; });
  const inteiras = pecas.map(({ areas, daPeca, volta, cantos: quatro }, i) => {
    let pontos = 0;
    const faixa = (e, fim, comeco) => [Math.max(0, Math.floor(Math.min(...quatro.map((c) => c[e])) - comeco)), Math.min(fim, Math.ceil(Math.max(...quatro.map((c) => c[e])) - comeco))];
    const [[xa, xb], [ya, yb]] = [faixa(0, L, tx), faixa(1, A, ty)];
    for (let y = ya; y < yb; y++) {
      for (let x = xa; x < xb; x++) {
        const [ox, oy] = volta(x + tx + 0.5, y + ty + 0.5).map(Math.floor);
        if (ox < 0 || oy < 0 || ox >= areas.l || oy >= areas.a || !daPeca[oy * areas.l + ox]) continue;
        dono[y * L + x] = i + 2;
        pontos++;
      }
    }
    return pontos;
  });

  const contagem = new Array(pecas.length + 2).fill(0);
  let [x0, y0, x1, y1] = [L, A, 0, 0];
  dono.forEach((v, p) => {
    contagem[v]++;
    if (!v) return;
    const x = p % L;
    const y = (p - x) / L;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
  });
  const lado = Math.max(x1 - x0, y1 - y0, 1) + 2 * MARGEM;
  const [cx, cy] = [Math.floor((x0 + x1 - lado) / 2), Math.floor((y0 + y1 - lado) / 2)];
  const valorDe = [0, 1, ...receita.pecas.map((p) => times.indexOf(idDe(p.escudo)) + 1)];
  const valores = new Uint8Array(lado * lado);
  for (let y = Math.max(0, -cy); y < lado && y + cy < A; y++) {
    for (let x = Math.max(0, -cx); x < lado && x + cx < L; x++) valores[y * lado + x] = valorDe[dono[(y + cy) * L + x + cx]];
  }
  return { x0: cx + tx, y0: cy + ty, lado, valores, visiveis: contagem.slice(2), inteiras, daBase: contagem[1] };
}

/** O que impede a receita de virar link. @returns {{ tipo: 'poucos'|'muitos'|'pecas'|'base'|'escondida', peca?: number }[]} */
export function problemas(receita, { visiveis, inteiras, daBase }) {
  const times = timesDa(receita).length;
  return [
    ...(times < MINIMO_DE_TIMES ? [{ tipo: 'poucos' }] : []),
    ...(times > MAXIMO_DE_TIMES ? [{ tipo: 'muitos' }] : []),
    ...(receita.pecas.length > MAXIMO_DE_PECAS ? [{ tipo: 'pecas' }] : []),
    ...(daBase < MINIMO_A_VISTA ? [{ tipo: 'base' }] : []),
    ...visiveis.flatMap((n, peca) => (n < Math.max(MINIMO_A_VISTA, inteiras[peca] * PARTE_A_VISTA) ? [{ tipo: 'escondida', peca }] : [])),
  ];
}

/** Um link já mandado abre? As regras de problemas() podem ficar mais duras; esta não, senão os links que estão por aí param de abrir. */
export function abreParaJogar(receita, { valores }) {
  const times = timesDa(receita);
  const aVista = new Set(valores);
  return times.length >= MINIMO_DE_TIMES && times.length <= MAXIMO_DE_TIMES && receita.pecas.length <= MAXIMO_DE_PECAS && times.every((_, i) => aVista.has(i + 1));
}

/** O par simétrico de uma peça, do outro lado da linha vertical `eixo`. */
export const repetirDoOutroLado = (peca, eixo) => ajustar(peca, { x: 2 * eixo - peca.x, giro: -peca.giro, espelho: !peca.espelho });

/** Onde e de que tamanho a peça entra para ocupar o lugar do que saiu. */
export function noLugar([ax, ay, bx, by], [x0, y0, x1, y1]) {
  const [largura, altura] = [bx - ax, by - ay];
  return { x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2), tamanho: Math.round(Math.max(largura, altura) * Math.min((x1 - x0) / largura, (y1 - y0) / altura)) };
}

/** A linha do meio do escudo, em volta de quem os pares são simétricos. */
export function eixoDe(areas) {
  const [x0, , x1] = caixa(areas, todas(areas));
  return (x0 + x1) / 2;
}

/** O lugar da peça que está no ponto (x, y) da base, com folga de `raio` pontos; a da frente ganha. */
export function pecaNoPonto({ pecas }, areasDe, x, y, raio) {
  const passos = raio ? [-raio, -raio / 2, 0, raio / 2, raio] : [0];
  const tem = ({ escudo, areas: lista, ...lugar }, px, py) => {
    const areas = areasDe(escudo);
    const [ox, oy] = transformar(lugar, caixa(areas, lista)).volta(px, py).map(Math.floor);
    return ox >= 0 && oy >= 0 && ox < areas.l && oy < areas.a && lista.includes(areas.valores[oy * areas.l + ox]);
  };
  for (const folgas of [[0], passos]) { // primeiro o ponto exato
    for (let i = pecas.length - 1; i >= 0; i--) if (folgas.some((dy) => folgas.some((dx) => tem(pecas[i], x + dx, y + dy)))) return i;
  }
  return null;
}

const eEscudo = (e) => typeof e === 'string' && /^Q\d+(-\d+)?$/.test(e);
const eLista = (lista) => Array.isArray(lista) && lista.length > 0 && lista.every((k) => Number.isInteger(k) && k > 0);
/** O que voltou do armazenamento é mesmo uma receita? (as áreas ainda precisam existir no escudo) */
export const receitaValida = (r) => eEscudo(r?.base) && Array.isArray(r.apagadas) && r.apagadas.every(eLista) && Array.isArray(r.pecas)
  && r.pecas.every((p) => eEscudo(p?.escudo) && eLista(p.areas) && [p.x, p.y, p.tamanho, p.giro].every(Number.isFinite));
