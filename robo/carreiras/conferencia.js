// Conferência das passagens do Wikidata com os elencos da ESPN.
import { JOGOS_MINIMOS } from './presenca.js';

const VOTOS_MINIMOS = 3;
const ELENCO_COMPLETO = 11; // com menos gente em campo que isso, o elenco da ESPN está pela metade e não prova ausência

const palavras = (s) => new Set(s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3));

/**
 * id da ESPN -> id do Wikidata. Exige a mesma data de nascimento e uma palavra do nome em comum.
 * @param {Object<string, [string, string|null]>} atletas  { id: [nome, nascimento] }
 * @param {Map<string, { nomes: string[], nascimento: string|null }>} perfis
 * @param {Map<string, string>} anotados  id da ESPN que o próprio Wikidata informa
 */
export function ligarAtletas(atletas, perfis, anotados) {
  const porNascimento = new Map();
  for (const [q, p] of perfis) {
    if (!p.nascimento) continue;
    const ficha = { q, palavras: palavras(p.nomes.filter(Boolean).join(' ')) };
    porNascimento.set(p.nascimento, [...(porNascimento.get(p.nascimento) ?? []), ficha]);
  }
  const ligados = new Map();
  for (const [id, [nome, nascimento]] of Object.entries(atletas)) {
    const anotado = anotados.get(id);
    if (anotado && perfis.has(anotado)) {
      ligados.set(id, anotado);
      continue;
    }
    const minhas = palavras(nome);
    const notas = (porNascimento.get(nascimento) ?? [])
      .map((f) => ({ q: f.q, nota: [...minhas].filter((w) => f.palavras.has(w)).length }))
      .filter((f) => f.nota > 0).sort((a, b) => b.nota - a.nota);
    if (notas.length && notas[0].nota !== notas[1]?.nota) ligados.set(id, notas[0].q);
  }
  return ligados;
}

function* cadaElenco(elencos) {
  for (const [liga, temporadas] of Object.entries(elencos)) {
    for (const [temporada, times] of Object.entries(temporadas)) {
      for (const [idTime, { j }] of Object.entries(times)) yield { liga, chave: `${liga} ${idTime}`, temporada: Number(temporada), jogos: j };
    }
  }
}

/** "liga idTime" -> id do time no Wikidata, pelos jogadores que os dois lados põem no mesmo lugar e ano. */
export function ligarTimes(elencos, atletas, passagens) {
  const votos = new Map();
  const eleitores = new Map();
  for (const { chave, temporada, jogos } of cadaElenco(elencos)) {
    const urna = votos.get(chave) ?? votos.set(chave, new Map()).get(chave);
    for (const [idAtleta, n] of Object.entries(jogos)) {
      const minhas = n > 0 ? passagens.get(atletas.get(idAtleta)) : null;
      if (!minhas) continue;
      eleitores.set(chave, (eleitores.get(chave) ?? 0) + 1);
      const times = new Set(minhas.filter((s) => s.ini !== null && s.ini <= temporada && (s.fim ?? s.ini + 1) >= temporada).map((s) => s.time));
      for (const t of times) urna.set(t, (urna.get(t) ?? 0) + 1);
    }
  }
  const ligados = new Map();
  for (const [chave, urna] of votos) {
    const [primeiro, segundo] = [...urna].sort((a, b) => b[1] - a[1]);
    if (primeiro && primeiro[1] >= VOTOS_MINIMOS && primeiro[1] > eleitores.get(chave) / 2 && primeiro[1] > (segundo?.[1] ?? 0)) ligados.set(chave, primeiro[0]);
  }
  return ligados;
}

/**
 * Junta os elencos num índice de consulta: jogos por jogador, time e temporada, e que elencos estão completos.
 * @param {(liga: string) => boolean} provaAusencia  o elenco dessa liga serve para dizer que alguém não estava lá?
 */
export function montarProvas(elencos, atletas, times, provaAusencia = () => true) {
  const jogosDe = new Map();
  const completos = new Set();
  const comFicha = new Set(atletas.values());
  for (const { liga, chave, temporada, jogos } of cadaElenco(elencos)) {
    const time = times.get(chave);
    if (!time) continue;
    if (provaAusencia(liga) && Object.values(jogos).filter((n) => n > 0).length >= ELENCO_COMPLETO) completos.add(`${time} ${temporada}`);
    for (const [idAtleta, n] of Object.entries(jogos)) {
      const q = atletas.get(idAtleta);
      if (!q) continue;
      const k = `${q} ${time} ${temporada}`;
      jogosDe.set(k, Math.max(jogosDe.get(k) ?? 0, n));
    }
  }
  return { jogosDe, completos, comFicha };
}

/**
 * Presença conferida: temporada -> peso.
 * @param {Map<number, { peso: number, jogos: number|null, continua: boolean }>} presencas  presencasDoClube(...)
 */
export function conferir(presencas, jogador, time, { jogosDe, completos, comFicha }) {
  const jogou = (temporada) => (jogosDe.get(`${jogador} ${time} ${temporada}`) ?? 0) > 0;
  const confirmadas = [...presencas.keys()].filter(jogou);
  const saida = new Map();
  for (const [temporada, { peso, jogos, continua }] of presencas) {
    if (jogos !== null && jogos < JOGOS_MINIMOS) continue;
    const confirmada = confirmadas.includes(temporada);
    if (jogos === null && !confirmada) continue;
    if (peso < 1) {
      if (confirmadas.length === 0) saida.set(temporada, peso);
      else if (confirmada) saida.set(temporada, 1);
      continue;
    }
    // A ESPN omite quem saiu no meio do ano; por isso a ausência só vale para quem seguiu no clube depois.
    if (!confirmada && continua && comFicha.has(jogador) && completos.has(`${time} ${temporada}`)) continue;
    saida.set(temporada, peso);
  }
  return saida;
}
