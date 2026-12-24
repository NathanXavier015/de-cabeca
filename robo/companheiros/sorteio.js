// Monta um desafio: as pistas de um jogador misterioso, com uma só resposta possível.
import { companheirosDe, criarElencos, maximoDePistas } from '../../js/comum/companheiros.js';
import { formatarTemporadas } from '../../js/comum/formato.js';
import { criarJuntos } from '../../js/comum/juntos.js';

const PISTAS = 5;
const PISTAS_MINIMAS = 4;
const JOGOS_NO_CLUBE = 20;
const JOGOS_NA_SELECAO = 10;
const JOGOS_PARA_COMPLETAR = 10; // só a quinta pista, quando falta: abaixo de 20 a estimativa erra mais
const TENTATIVAS = 40;
const FAMA = new Set(['lido-no-brasil', 'lido-recentemente', 'famoso-no-mundo']);

/** Números "ao acaso" que dependem só da semente: rodar de novo dá os mesmos. */
export function criarAcaso(semente) {
  let s = 2166136261;
  for (const c of semente) s = Math.imul(s ^ c.codePointAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function misturarLista(lista, acaso) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) {
    const k = Math.floor(acaso() * (i + 1));
    [l[i], l[k]] = [l[k], l[i]];
  }
  return l;
}

export const ehFamoso = (jogador) => jogador.motivos.some((m) => FAMA.has(m));

/** Quem é, para mostrar na tela. `detalhe` (apelido ou sobrenome) só quando outro jogador tem o mesmo nome. */
export function criarPessoas(pool, base) {
  const daPool = new Map(pool.map((j) => [j.id, j]));
  return (id) => {
    const { n, a, c } = base.jogadores[id] ?? {};
    const j = daPool.get(id) ?? (n ? { nome: n, nasc: a } : null);
    return j && { id, nome: j.nome, nasc: j.nasc, ...(c && { detalhe: c }) };
  };
}

/**
 * @param {{ pool: Object[], base: Object, times: Object, jogos: Object }} dados  pool = pool.json.jogadores; o resto, os arquivos inteiros
 */
export function criarSorteio({ pool, base, times, jogos }) {
  const daPool = new Map(pool.map((j) => [j.id, j]));
  const elencos = criarElencos(base.jogadores);
  const juntos = criarJuntos({ base, jogos, times });
  const pessoa = criarPessoas(pool, base);
  const minimo = (time) => (times[time].selecao ? JOGOS_NA_SELECAO : JOGOS_NO_CLUBE);

  const lembrados = new Map();
  function companheirosNaPool(id) {
    let v = lembrados.get(id);
    if (!v) lembrados.set(id, (v = new Set(companheirosDe(id, base, elencos).flatMap((t) => t.ids).filter((x) => daPool.has(x)))));
    return v;
  }
  function respostaUnica(id, pistas) {
    const [primeira, ...outras] = pistas.map(companheirosNaPool);
    const servem = [...primeira].filter((x) => outras.every((c) => c.has(x)));
    return servem.length === 1 && servem[0] === id;
  }

  /** Todas as pistas que o misterioso aceita, por time. `piso`: aceita menos jogos do que a regra normal. */
  function possiveis(id, piso = Infinity) {
    const goleiro = daPool.get(id)?.goleiro;
    return companheirosDe(id, base, elencos).map(({ time, ids }) => ({
      time,
      pistas: ids.filter((x) => daPool.has(x) && ehFamoso(daPool.get(x)) && !(goleiro && daPool.get(x).goleiro))
        .map((x) => ({ id: x, time, ...juntos(id, x, time) })).filter((p) => p.n !== null && p.n >= Math.min(piso, minimo(time))),
    })).filter((t) => t.pistas.length);
  }

  /** Dá a um desafio de quatro pistas a quinta: a de mais jogos entre os outros times. As que ele já tem não mudam. */
  function completar(desafio) {
    const { resposta, pistas } = desafio;
    if (pistas.length >= PISTAS) return desafio;
    const livres = possiveis(resposta.id, JOGOS_PARA_COMPLETAR).flatMap((t) => t.pistas)
      .filter((p) => !pistas.some((x) => x.idTime === p.time || x.id === p.id));
    if (!livres.length) return desafio;
    const nova = publicar(livres.reduce((a, b) => (b.n > a.n ? b : a)));
    return { ...desafio, pistas: [nova, ...pistas].sort((a, b) => a.jogos - b.jogos) };
  }

  const publicar = ({ id, time, n, exato, temporadas }) => ({ ...pessoa(id), idTime: time, time: times[time].nome, periodo: formatarTemporadas(temporadas, times[time].calendario), jogos: Math.round(n), exato });

  return {
    pessoa,
    completar,
    misteriosos: pool.filter((j) => j.motivos.includes('lido-no-brasil') && j.pistas >= PISTAS_MINIMAS).map((j) => j.id),

    /** @returns {{ resposta: Object, pistas: Object[] } | { erro: string }} */
    montar(id, semente) {
      const porTime = possiveis(id);
      const quantos = maximoDePistas(porTime.map((t) => ({ time: t.time, ids: t.pistas.map((p) => p.id) })));
      if (quantos < PISTAS_MINIMAS) return { erro: `só ${quantos} times com pista possível` };
      const ultima = porTime.flatMap((t) => t.pistas).reduce((a, b) => (b.n > a.n ? b : a));
      const outros = porTime.filter((t) => t.time !== ultima.time);
      const acaso = criarAcaso(semente);
      let melhor = null;
      for (let k = 0; k < TENTATIVAS && melhor?.length !== PISTAS; k++) {
        const escolhidas = [];
        for (const { pistas } of misturarLista(outros, acaso)) {
          if (escolhidas.length === PISTAS - 1) break;
          const livres = pistas.filter((p) => p.id !== ultima.id && !escolhidas.some((e) => e.id === p.id));
          if (livres.length) escolhidas.push(livres[Math.floor(acaso() * livres.length)]);
        }
        const todas = [...escolhidas.sort((a, b) => a.n - b.n), ultima];
        if (todas.length >= PISTAS_MINIMAS && todas.length > (melhor?.length ?? 0) && respostaUnica(id, todas.map((p) => p.id))) melhor = todas;
      }
      return melhor ? completar({ resposta: pessoa(id), pistas: melhor.map(publicar) }) : { erro: 'sem resposta única' };
    },

    /** Um desafio já pronto continua certo com a base de agora? */
    vale({ resposta, pistas }) {
      const porTime = new Map(companheirosDe(resposta.id, base, elencos).map((t) => [t.time, new Set(t.ids)]));
      const jogos = (p) => (porTime.get(p.idTime)?.has(p.id) ? (juntos(resposta.id, p.id, p.idTime).n ?? 0) : 0);
      const fracas = pistas.filter((p) => jogos(p) < minimo(p.idTime));
      return fracas.length <= pistas.length - PISTAS_MINIMAS && fracas.every((p) => p !== pistas.at(-1) && jogos(p) >= JOGOS_PARA_COMPLETAR)
        && respostaUnica(resposta.id, pistas.map((p) => p.id));
    },
  };
}
