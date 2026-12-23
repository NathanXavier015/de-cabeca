// Elencos da ESPN por temporada, com os jogos de cada atleta. Temporada encerrada é coletada uma vez só.
const PRIMEIRA_TEMPORADA = 2003; // antes disso os elencos vêm vazios
const PARALELAS = 6;

const jogosDe = (a) => (a.statistics?.splits?.categories ?? []).flatMap((c) => c.stats ?? []).find((s) => s.name === 'appearances')?.value ?? 0;

/**
 * @param {Object} opcoes
 * @param {{ temporadas, timesDaTemporada, elenco }} opcoes.cliente  robo/espn.js
 * @param {{ elencos?: Object, atletas?: Object }} opcoes.guardados  o que já foi coletado (dados/carreiras/espn/)
 * @param {{ slug: string }[]} opcoes.ligas
 * @param {string[]} opcoes.torneios  slugs dos torneios de seleções
 * @param {number} opcoes.anoAtual
 * @returns {Promise<{ elencos: Object, atletas: Object }>}  elencos[liga][temporada][idTime] = { n, j: { idAtleta: jogos } }
 */
export async function coletarElencos({ cliente, guardados = {}, ligas, torneios, anoAtual, avisar = () => {} }) {
  const elencos = structuredClone(guardados.elencos ?? {});
  const atletas = { ...(guardados.atletas ?? {}) };

  const fila = [];
  for (const slug of [...ligas.map((l) => l.slug), ...torneios]) {
    elencos[slug] ??= {};
    for (const ano of await cliente.temporadas(slug)) {
      if (ano < PRIMEIRA_TEMPORADA || ano > anoAtual) continue;
      if (elencos[slug][ano] && ano < anoAtual - 1) continue;
      fila.push({ slug, ano });
    }
  }
  avisar(`ESPN: ${fila.length} temporadas de liga a coletar`);

  async function coletar({ slug, ano }) {
    const guardada = elencos[slug][ano] ?? {};
    const temporada = { ...guardada };
    for (const idTime of await cliente.timesDaTemporada(slug, ano)) {
      const { nome, atletas: lista } = await cliente.elenco(slug, idTime, ano);
      if (lista.length === 0) continue;
      const j = {};
      for (const a of lista) {
        j[a.id] = jogosDe(a);
        const nascimento = a.dateOfBirth?.slice(0, 10) ?? atletas[a.id]?.[1] ?? null;
        atletas[a.id] = [a.displayName ?? atletas[a.id]?.[0] ?? '', nascimento];
      }
      temporada[idTime] = { n: nome, j };
    }
    elencos[slug][ano] = temporada;
  }
  await Promise.all(Array.from({ length: PARALELAS }, async () => {
    while (fila.length) await coletar(fila.shift());
  }));
  return { elencos, atletas };
}
