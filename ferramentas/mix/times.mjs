// Oficina do Mix de escudos: o nome de cada time e a lista do que dá para chutar (dados/mix/times.json).
import { normalizar } from '../../js/comum/nomes.js';

/** As linhas de um csv nosso (separado por ;), sem comentários. @returns {string[][]} */
export function lerLinhas(texto, cabecalho) {
  const colunas = cabecalho.split(';').length;
  const linhas = texto.split(/\r?\n/).map((l, i) => [l.trim(), i + 1]).filter(([l]) => l && !l.startsWith('#'));
  if (linhas.shift()?.[0] !== cabecalho) throw new Error(`falta o cabeçalho ${cabecalho}`);
  return linhas.map(([linha, n]) => {
    const partes = linha.split(';').map((p) => p.trim());
    if (partes.length !== colunas || !partes[0]) throw new Error(`linha ${n} inválida: ${linha}`);
    return partes;
  });
}

/** @returns {(q: string) => string|undefined} o nome que aparece no jogo */
export function criarNomes({ times, apelidos, selecoes }) {
  const nosso = new Map([...selecoes, ...apelidos.map(([q, , nome]) => [q, nome])].filter(([, nome]) => nome));
  return (q) => nosso.get(q) ?? times[q]?.nome;
}

/**
 * @param {{ times: Object, comEscudo: string[], carreiras: Object<string, string[]>, apelidos: string[][], selecoes: string[][], respostas: string[] }} o
 *   carreiras: os times de cada jogador, dos mais famosos para os menos. apelidos: [time, apelidos, nome]. selecoes: [time, país, apelidos]
 * @returns {{ clubes: [string, string, string[]][], selecoes: [string, string, string[]][] }}
 */
export function montarTimes({ times, comEscudo, carreiras, apelidos, selecoes, respostas }) {
  const nome = criarNomes({ times, apelidos, selecoes });
  const fama = new Map();
  Object.values(carreiras).forEach((doJogador, lugar) => {
    for (const q of new Set(doJogador)) fama.set(q, (fama.get(q) ?? 0) + 1 / (lugar + 20));
  });
  const paises = new Set(selecoes.map(([q]) => q));
  const outros = new Map([...apelidos.map(([q, lista]) => [q, lista]), ...selecoes.map(([q, , lista]) => [q, lista])]);
  const linha = (q) => {
    const antigo = times[q]?.nome;
    return [q, nome(q), [...(outros.get(q) ?? '').split(',').map((a) => a.trim()).filter(Boolean), ...(antigo && antigo !== nome(q) ? [antigo] : [])]];
  };
  const listar = (ids) => {
    const linhas = [...ids].sort((p, q) => (fama.get(q) ?? 0) - (fama.get(p) ?? 0) || (p < q ? -1 : 1)).map(linha);
    const vistos = new Map();
    for (const [q, n] of linhas) {
      const chave = normalizar(n);
      if (vistos.has(chave)) throw new Error(`nome repetido: ${n} (${q} e ${vistos.get(chave)})`);
      vistos.set(chave, q);
    }
    return linhas;
  };
  const clubes = new Set([...comEscudo, ...respostas].filter((q) => !paises.has(q) && !times[q]?.selecao));
  return { clubes: listar(clubes), selecoes: listar(paises) };
}
