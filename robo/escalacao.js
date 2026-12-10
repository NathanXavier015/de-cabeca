import { grupoDaPosicao } from './extrair.js';
import { POSICOES } from '../js/config.js';

// Soma minutos de cada jogador nas partidas com 11 titulares identificados.
export function somarMinutos(partidas) {
  const validas = partidas
    .filter((p) => p.titulares === 11)
    .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  const acc = new Map();
  for (const p of validas) {
    for (const x of p.jogadores) {
      let r = acc.get(x.id);
      if (!r) {
        r = { id: x.id, nome: x.nome ?? '', min: 0, tit: 0, jogos: 0, grupos: new Map(), ordem: [] };
        acc.set(x.id, r);
      }
      if (x.nome) r.nome = x.nome; // partidas em ordem cronológica: fica a mais recente não vazia
      r.min += x.sai - x.ent;
      r.jogos += 1;
      if (x.tit) {
        r.tit += 1;
        const g = grupoDaPosicao(x.pos);
        if (g) {
          r.grupos.set(g, (r.grupos.get(g) ?? 0) + 1);
          r.ordem.push(g);
        }
      }
    }
  }
  const saida = new Map();
  for (const r of acc.values()) {
    // mais frequente; no empate, a do início mais recente
    const max = Math.max(0, ...r.grupos.values());
    const pos = [...r.ordem].reverse().find((g) => r.grupos.get(g) === max) ?? 'MEI';
    saida.set(r.id, { id: r.id, nome: r.nome, min: r.min, tit: r.tit, jogos: r.jogos, pos });
  }
  return saida;
}

const comparar = (a, b) => b.min - a.min || b.tit - a.tit || a.nome.localeCompare(b.nome, 'pt');

// Goleiro com mais minutos + 10 de linha com mais minutos, agrupados por POSICOES.
export function escolherTime(jogadores) {
  const todos = [...jogadores].sort(comparar);
  const goleiro = todos.find((x) => x.pos === 'GOL');
  const linha = todos.filter((x) => x.pos !== 'GOL').slice(0, 10);
  if (!goleiro || linha.length < 10) return null;
  const escolhidos = [goleiro, ...linha];
  return POSICOES.flatMap((pos) => escolhidos.filter((x) => x.pos === pos).sort(comparar))
    .map(({ id, pos, min, tit, jogos }) => ({ id, pos, min, tit, jogos }));
}
