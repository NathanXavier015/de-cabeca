// Os arquivos que a criação de desafios lê: um por time, com o elenco de todas as épocas, e os times de cada jogador da pool.
import { companheirosDe, criarElencos, lerSelecao } from '../../js/comum/companheiros.js';
import { criarPessoas, ehFamoso } from './sorteio.js';

const NA_POOL = 1;
const FAMOSO = 2;
const GOLEIRO = 4;

/**
 * @param {{ pool: Object[], base: Object, times: Object, jogos: Object, torneios: Object, fotos?: { [id: string]: string } }} dados  fotos: id -> código
 * @returns {{ times: { [id: string]: Object }, carreiras: { [id: string]: string[] } }}
 *   jogador no arquivo do time: [nome, nascimento, presença, jogos|null, fama (0 fora da pool, 1 na pool, 2 famoso; +4 goleiro), apelido ou sobrenome|null?, foto?]
 *   a foto só vai aqui para quem está fora da pool; a dos outros está em fotos.json
 */
export function montarElencos({ pool, base, times, jogos, torneios, fotos = {} }) {
  const elencos = criarElencos(base.jogadores);
  const daPool = new Map(pool.map((j) => [j.id, j]));
  const pessoa = criarPessoas(pool, base);
  const carreiras = {};
  for (const { id } of pool) {
    const meus = companheirosDe(id, base, elencos).map((t) => t.time);
    if (meus.length) carreiras[id] = meus;
  }
  const fama = (j) => (j ? (ehFamoso(j) ? FAMOSO : NA_POOL) + (j.goleiro ? GOLEIRO : 0) : 0);

  const arquivos = {};
  for (const time of [...new Set(Object.values(carreiras).flat())].sort()) {
    const { nome, selecao, calendario } = times[time];
    const ids = elencos.get(time);
    const codigos = selecao ? new Set(ids.flatMap((q) => [...lerSelecao(base.jogadores[q].p[time]).torneios])) : new Set();
    const separados = (base.separados ?? []).filter((par) => par.split('|').every((q) => ids.includes(q)));
    arquivos[time] = {
      nome, selecao, calendario,
      ...(selecao && { torneios: Object.fromEntries([...codigos].sort().filter((c) => torneios[c]).map((c) => [c, torneios[c]])) }),
      ...(separados.length && { separados }),
      jogadores: Object.fromEntries(ids.map((q) => {
        const p = pessoa(q);
        const foto = daPool.has(q) ? null : fotos[q];
        const extras = foto ? [p.detalhe ?? null, foto] : p.detalhe ? [p.detalhe] : [];
        return [q, [p.nome, p.nasc ?? null, base.jogadores[q].p[time], jogos.jogadores[q]?.[time] ?? null, fama(daPool.get(q)), ...extras]];
      })),
    };
  }
  return { times: arquivos, carreiras };
}
