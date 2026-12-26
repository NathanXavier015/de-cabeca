// Oficina do Mix de escudos: separa um escudo em áreas de uma cor só, para a tela de criar saber o que o toque pega.
// Uma área é uma mancha ligada: uma letra, um gomo da bola, uma listra. A beira misturada entre duas cores vai para a mais parecida.
// O resultado publicado de um escudo nunca muda: os links criados guardam os números das áreas.

const VISIVEL = 128;
export const MAXIMO_DE_AREAS = 250;
const PLANO = 22; // diferença até onde dois vizinhos contam como a mesma cor lisa
const PASSO = 16; // o mesmo, ao crescer uma área
const DA_MEDIA = 46; // e quanto um ponto pode fugir da cor média dela
const NA_BEIRA = 64; // beira mais diferente que isto das áreas em volta é um traço fino, e não mistura
const DO_TRACO = [70, 80]; // passo e distância da média dentro de um traço fino
const JUNTA = 26; // áreas encostadas e mais parecidas que isto são uma só
const [SEMENTE, TRACO, PEQUENA] = [4, 6, 14]; // tamanhos mínimos, em pontos
const [BEIRA_FINA, DA_MISTURA] = [2.2, 30]; // largura de uma beira, em pontos, e quanto a cor dela pode fugir da mistura das duas de cada lado
const LONGE = 445; // mais que a maior diferença entre duas cores

/** @param {{ l: number, a: number, dados: Uint8ClampedArray }} imagem @returns {{ l: number, a: number, valores: Uint8Array, cores: number[][] }} cores[k - 1]: a média da área k */
export function separarAreas({ l, a, dados }) {
  const total = l * a;
  const visivel = (p) => dados[p * 4 + 3] >= VISIVEL;
  const vizinhos = (p) => {
    const x = p % l;
    return [x > 0 ? p - 1 : -1, x < l - 1 ? p + 1 : -1, p - l, p + l < total ? p + l : -1].filter((q) => q >= 0 && visivel(q));
  };
  const entre = (p, q) => Math.hypot(dados[p * 4] - dados[q * 4], dados[p * 4 + 1] - dados[q * 4 + 1], dados[p * 4 + 2] - dados[q * 4 + 2]);

  const dona = new Int32Array(total); // 0 = ainda sem área
  const areas = [null]; // { n, soma: [r, g, b] }
  const media = (k) => areas[k].soma.map((v) => v / areas[k].n);
  const ate = (p, [r, g, b]) => Math.hypot(dados[p * 4] - r, dados[p * 4 + 1] - g, dados[p * 4 + 2] - b);
  const por = (p, k) => {
    dona[p] = k;
    areas[k].n++;
    for (let i = 0; i < 3; i++) areas[k].soma[i] += dados[p * 4 + i];
  };

  /** Novas áreas nos pontos livres que `serve` aceita, de vizinho em vizinho parecido. */
  function crescer(serve, passo, fuga) {
    for (let inicio = 0; inicio < total; inicio++) {
      if (dona[inicio] || !serve(inicio)) continue;
      const k = areas.push({ n: 0, soma: [0, 0, 0] }) - 1;
      por(inicio, k);
      const fila = [inicio];
      while (fila.length) {
        const p = fila.pop();
        for (const q of vizinhos(p)) {
          if (dona[q] || !serve(q) || entre(p, q) >= passo || ate(q, media(k)) >= fuga) continue;
          por(q, k);
          fila.push(q);
        }
      }
    }
  }
  function soltarMenoresQue(minimo) {
    for (let p = 0; p < total; p++) if (dona[p] && areas[dona[p]].n < minimo) dona[p] = 0;
    for (const area of areas) if (area && area.n < minimo) Object.assign(area, { n: 0, soma: [0, 0, 0] });
  }
  /** Os pontos livres vão para a área encostada mais parecida, começando pelos mais parecidos de todos. */
  function espalhar(limite) {
    const cores = areas.map((area, k) => (area?.n ? media(k) : null));
    const baldes = Array.from({ length: LONGE }, () => []); // por diferença de cor
    let menor = LONGE;
    const pedir = (p) => {
      for (const q of vizinhos(p)) {
        if (dona[q]) continue;
        const diferenca = Math.floor(ate(q, cores[dona[p]]));
        if (diferenca >= limite) continue;
        baldes[diferenca].push(q, dona[p]);
        menor = Math.min(menor, diferenca);
      }
    };
    for (let p = 0; p < total; p++) if (dona[p]) pedir(p);
    while (menor < LONGE) {
      const balde = baldes[menor];
      if (!balde.length) { menor++; continue; }
      const k = balde.pop();
      const p = balde.pop();
      if (dona[p]) continue;
      por(p, k);
      pedir(p);
    }
  }

  const plano = new Uint8Array(total);
  for (let p = 0; p < total; p++) plano[p] = visivel(p) && vizinhos(p).every((q) => entre(p, q) <= PLANO) ? 1 : 0;
  const livre = (p) => visivel(p);
  crescer((p) => plano[p], PASSO, DA_MEDIA);
  soltarMenoresQue(SEMENTE);
  espalhar(NA_BEIRA);
  crescer(livre, ...DO_TRACO);
  soltarMenoresQue(TRACO);
  espalhar(LONGE);
  crescer(livre, LONGE, LONGE); // pedacinhos soltos, sem ninguém encostado

  // Junta: quem encosta em quem, e em quantos pontos.
  const encosta = areas.map(() => new Map());
  const somar = (x, y, n) => encosta[x].set(y, (encosta[x].get(y) ?? 0) + n);
  for (let p = 0; p < total; p++) {
    if (!dona[p]) continue;
    for (const q of [(p + 1) % l ? p + 1 : -1, p + l < total ? p + l : -1]) {
      if (q < 0 || !dona[q] || dona[q] === dona[p]) continue;
      somar(dona[p], dona[q], 1);
      somar(dona[q], dona[p], 1);
    }
  }
  const destino = areas.map((_, k) => k);
  const final = (k) => { let f = k; while (destino[f] !== f) f = destino[f]; return f; };
  const vivas = new Set(areas.keys().filter((k) => areas[k]?.n));
  function unir(fica, sai) {
    destino[sai] = fica;
    areas[fica].n += areas[sai].n;
    for (let i = 0; i < 3; i++) areas[fica].soma[i] += areas[sai].soma[i];
    for (const [outra, n] of encosta[sai]) {
      encosta[outra].delete(sai);
      if (outra === fica) continue;
      somar(fica, outra, n);
      somar(outra, fica, n);
    }
    encosta[sai].clear();
    vivas.delete(sai);
  }
  const diferenca = (x, y) => { const [m, n] = [media(x), media(y)]; return Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]); };
  /** Para a vizinha mais parecida; quem encosta mais leva vantagem. */
  function absorver(k) {
    const nota = ([outra, n]) => diferenca(outra, k) - Math.min(20, n / 2);
    const melhor = [...encosta[k]].reduce((m, v) => (!m || nota(v) < nota(m) ? v : m), null);
    if (melhor) unir(melhor[0], k);
    return Boolean(melhor);
  }
  /** Uma tira fina com a cor no meio do caminho entre as duas áreas que ela separa? */
  function eBeira(k) {
    const total = [...encosta[k].values()].reduce((s, n) => s + n, 0);
    if ((2 * areas[k].n) / total > BEIRA_FINA) return false;
    const lados = [...encosta[k]].filter(([, n]) => n >= total / 5).map(([outra]) => media(outra));
    const cor = media(k);
    return lados.some((x, i) => lados.slice(i + 1).some((y) => {
      const rumo = y.map((v, c) => v - x[c]);
      const tamanho = rumo.reduce((s, v) => s + v * v, 0);
      const parte = tamanho ? rumo.reduce((s, v, c) => s + v * (cor[c] - x[c]), 0) / tamanho : 0;
      return parte > 0 && parte < 1 && Math.hypot(...cor.map((v, c) => v - x[c] - parte * rumo[c])) < DA_MISTURA;
    }));
  }
  /** Pedacinhos sem ninguém encostado: cada um vai com o mais próximo, dos menores para os maiores, até caber. */
  function juntarIlhas() {
    const meios = areas.map(() => [0, 0]);
    for (let p = 0; p < total; p++) if (dona[p]) { const m = meios[final(dona[p])]; m[0] += p % l; m[1] += Math.floor(p / l); }
    const longe = (x, y) => Math.hypot(meios[x][0] / areas[x].n - meios[y][0] / areas[y].n, meios[x][1] / areas[x].n - meios[y][1] / areas[y].n);
    while (vivas.size > MAXIMO_DE_AREAS) {
      const [k] = porTamanho();
      const perto = [...vivas].filter((v) => v !== k).reduce((m, v) => (longe(v, k) < longe(m, k) ? v : m));
      unir(perto, k);
      meios[perto][0] += meios[k][0];
      meios[perto][1] += meios[k][1];
    }
  }
  const porTamanho = () => [...vivas].sort((x, y) => areas[x].n - areas[y].n);

  for (let mudou = true; mudou;) {
    mudou = false;
    for (const k of [...vivas]) {
      if (!vivas.has(k)) continue;
      const par = [...encosta[k]].find(([outra, n]) => diferenca(outra, k) < JUNTA && n >= Math.min(12, Math.sqrt(Math.min(areas[outra].n, areas[k].n))));
      if (!par) continue;
      unir(...(areas[par[0]].n >= areas[k].n ? [par[0], k] : [k, par[0]]));
      mudou = true;
    }
  }
  for (const k of porTamanho()) if (vivas.has(k) && (areas[k].n < PEQUENA || eBeira(k))) absorver(k);
  while (vivas.size > MAXIMO_DE_AREAS && porTamanho().slice(0, vivas.size - MAXIMO_DE_AREAS).filter(absorver).length);
  if (vivas.size > MAXIMO_DE_AREAS) juntarIlhas();

  // Números seguidos, na ordem em que aparecem.
  const numeros = new Map();
  const valores = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    if (!dona[p]) continue;
    const k = final(dona[p]);
    if (!numeros.has(k)) numeros.set(k, numeros.size + 1);
    valores[p] = numeros.get(k);
  }
  return { l, a, valores, cores: [...numeros.keys()].map((k) => media(k).map(Math.round)) };
}
