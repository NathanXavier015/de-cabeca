// Conferência das passagens do Wikidata com os elencos da ESPN.
import { JOGOS_MINIMOS } from './presenca.js';

const VOTOS_MINIMOS = 3;
const PARTIDAS_SUFICIENTES = 20;
const TEMPORADAS_SEM_NUMERO = 2; // sem o número de jogos, quem ficou duas temporadas inteiras quase certamente jogou
const ELENCO_COMPLETO = 11; // com menos gente em campo que isso, o elenco da ESPN está pela metade e não prova ausência

// Duas letras bastam (Jô, Zé); as partículas não identificam ninguém.
const PARTICULAS = new Set(['de', 'da', 'do', 'di', 'du', 'el', 'la', 'le', 'al', 'jr']);
const palavras = (s) => new Set(s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2 && !PARTICULAS.has(w)));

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

/**
 * Completa ligarAtletas: a ESPN às vezes tem duas fichas da mesma pessoa, uma delas com o nascimento errado. Quem ficou sem dono
 * casa com o jogador de mesmo nome que estava naquele clube naquele ano, se houver um só e ele já não estiver no elenco.
 * @param {{ time: string, ano: number, ids: string[] }[]} elencos  ids da ESPN de quem jogou
 */
export function ligarPeloClube({ elencos, atletas, ligados, passagens, perfis }) {
  const doTime = new Map();
  for (const [q, minhas] of passagens) {
    const nomes = palavras((perfis.get(q)?.nomes ?? []).filter(Boolean).join(' '));
    for (const { time, ini, fim } of minhas) if (ini !== null) doTime.set(time, [...(doTime.get(time) ?? []), { q, ini, fim: fim ?? Infinity, nomes }]);
  }
  const votos = new Map(); // id -> Set de jogadores; com mais de um, não dá para saber quem é
  for (const { time, ano, ids } of elencos) {
    const presentes = new Set(ids.map((id) => ligados.get(id)).filter(Boolean));
    for (const id of ids) {
      if (ligados.has(id)) continue;
      const minhas = [...palavras(atletas[id]?.[0] ?? '')];
      if (!minhas.length) continue;
      const donos = new Set((doTime.get(time) ?? []).filter((s) => s.ini <= ano && s.fim >= ano && minhas.every((w) => s.nomes.has(w))).map((s) => s.q));
      if (donos.size === 1 && presentes.has([...donos][0])) continue;
      if (donos.size) votos.set(id, new Set([...(votos.get(id) ?? []), ...donos]));
    }
  }
  return new Map([...ligados, ...[...votos].filter(([, d]) => d.size === 1).map(([id, d]) => [id, [...d][0]])]);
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
    if (primeiro && primeiro[1] >= VOTOS_MINIMOS && primeiro[1] > eleitores.get(chave) / 3 && primeiro[1] > (segundo?.[1] ?? 0)) ligados.set(chave, primeiro[0]);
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
  return { jogosDe, completos, comFicha, reais: new Set(), emCampo: new Map() };
}

/**
 * Soma às provas as escalações de um clube num ano (as do Escalações, com todas as competições). São a prova mais forte:
 * dizem quem entrou em campo, então valem também para quem saiu no meio do ano.
 * @param {{ time: string, ano: number, partidas: { data: string, atletas: string[] }[] }} temporada
 */
export function somarEscalacoes(provas, { time, ano, partidas }, atletas) {
  if (partidas.length < PARTIDAS_SUFICIENTES) return;
  provas.reais.add(`${time} ${ano}`);
  const meio = [...partidas].sort((a, b) => (a.data < b.data ? -1 : 1))[Math.floor(partidas.length / 2)].data;
  for (const [n, { data, atletas: emCampo }] of partidas.entries()) {
    for (const q of new Set(emCampo.map((id) => atletas.get(id)).filter(Boolean))) {
      const k = `${q} ${time} ${ano}`;
      const v = provas.emCampo.get(k) ?? provas.emCampo.set(k, { jogos: 0, partidas: [], antes: false, depois: false }).get(k);
      v.jogos++;
      v.partidas.push(n);
      v[data < meio ? 'antes' : 'depois'] = true;
    }
  }
}

/**
 * Presença conferida: temporada -> peso.
 * @param {Map<number, { peso: number, jogos: number|null, continua: boolean }>} presencas  presencasDoClube(...)
 */
export function conferir(presencas, jogador, time, { jogosDe, completos, comFicha, reais, emCampo }) {
  const chave = (temporada) => `${jogador} ${time} ${temporada}`;
  const vistos = (temporada) => (reais.has(`${time} ${temporada}`) ? emCampo.get(chave(temporada))?.jogos ?? 0 : jogosDe.get(chave(temporada)) ?? 0);
  const temporadas = [...presencas];
  const totalVisto = temporadas.reduce((soma, [t]) => soma + vistos(t), 0);
  const ficou = temporadas.filter(([, p]) => p.peso === 2).length >= TEMPORADAS_SEM_NUMERO;
  const temFicha = comFicha.has(jogador);
  const saida = new Map();
  let sumiu = false; // faltou num elenco completo e não apareceu mais: contrato sem data de saída, em geral
  for (const [temporada, { peso, jogos, continua }] of temporadas) {
    if (Math.max(jogos ?? 0, totalVisto) < JOGOS_MINIMOS && !(jogos === null && ficou)) continue;
    if (temFicha && reais.has(`${time} ${temporada}`)) {
      const v = emCampo.get(chave(temporada));
      if (v) saida.set(temporada, v.antes && v.depois ? 2 : 1);
      sumiu = !v;
      continue;
    }
    const semRegistro = temFicha && completos.has(`${time} ${temporada}`) && vistos(temporada) === 0;
    if (vistos(temporada) > 0) {
      saida.set(temporada, Math.max(peso, 1));
      sumiu = false;
    } else if (sumiu || peso === 0) continue;
    // A ESPN omite quem saiu no meio do ano: para quem não seguiu no clube, a falta no elenco só deixa a dúvida.
    else if (!semRegistro) saida.set(temporada, peso);
    else {
      if (peso >= 1 && !continua) saida.set(temporada, peso === 2 ? 0.5 : peso);
      sumiu = true;
    }
  }
  return saida;
}
