// Extração de partidas e eventos a partir das respostas da ESPN.

export function minutoDe(texto) {
  const m = /^\s*(\d+)/.exec(texto ?? '');
  return m ? Number(m[1]) : null;
}

export function grupoDaPosicao(abrev) {
  if (!abrev || abrev === 'SUB') return null;
  if (abrev === 'G') return 'GOL';
  if (['D', 'LB', 'RB', 'LWB', 'RWB', 'SW'].includes(abrev) || abrev.startsWith('CD')) return 'DEF';
  if (['F', 'ST', 'LW', 'RW', 'SS', 'LF', 'RF'].includes(abrev) || abrev.startsWith('CF')) return 'ATA';
  return 'MEI';
}

function eventoBasico(e) {
  const tipo = e.competitions?.[0]?.status?.type ?? e.status?.type;
  return {
    id: e.id,
    data: e.date.slice(0, 10),
    estado: tipo?.state,
    concluido: tipo?.completed === true,
  };
}

export function extrairEventos(agenda) {
  if (!Array.isArray(agenda?.events)) throw new Error('agenda sem lista de jogos');
  return agenda.events.filter((e) => typeof e?.date === 'string').map(eventoBasico);
}

// Eventos do placar anual da liga em que o time (id da ESPN) joga; `temporada` é o season.year do evento.
export function extrairEventosPlacar(placar, idTime) {
  if (!Array.isArray(placar?.events)) return [];
  return placar.events
    .filter((e) => typeof e?.date === 'string'
      && (e.competitions?.[0]?.competitors ?? []).some((c) => String(c?.team?.id) === String(idTime)))
    .map((e) => ({ ...eventoBasico(e), temporada: e.season?.year ?? null }));
}

// Primeiro nome utilizável do atleta; a ESPN às vezes manda "null null" ou nada.
export function nomeDoAtleta(a) {
  for (const c of [a?.displayName, a?.fullName, a?.shortName]) {
    if (typeof c !== 'string') continue;
    const t = c.trim();
    if (t && !/^(null|undefined)(\s+(null|undefined))*$/i.test(t)) return t;
  }
  return '';
}

// `padrao` ({ id, data }): valores do jogo na agenda, usados quando o resumo vem sem cabeçalho ou sem data.
export function extrairPartida(resumo, idTime, liga, padrao = {}) {
  const dataDoResumo = resumo?.header?.competitions?.[0]?.date;
  const partida = {
    id: resumo?.header?.id ?? padrao.id ?? null,
    liga,
    data: typeof dataDoResumo === 'string' ? dataDoResumo.slice(0, 10) : padrao.data ?? null,
    titulares: 0,
    jogadores: [],
  };
  if (partida.id === null || partida.data === null) return partida; // resumo malformado: partida sem escalação
  const escalacao = (resumo?.rosters ?? []).find((r) => r.team?.id === idTime);
  if (!escalacao) return partida;
  const lista = escalacao.roster ?? [];
  partida.titulares = lista.filter((r) => r.starter).length;
  for (const r of lista) {
    if (!r.athlete?.id) continue;
    if (!r.starter && !r.subbedIn) continue;
    const subs = (r.plays ?? [])
      .filter((p) => p.substitution === true)
      .map((p) => minutoDe(p.clock?.displayValue))
      .filter((m) => m !== null);
    let ent, sai;
    if (r.starter) {
      ent = 0;
      sai = r.subbedOut ? (subs[0] ?? 90) : 90;
    } else {
      ent = subs[0] ?? 90;
      sai = r.subbedOut ? (subs[1] ?? 90) : 90;
    }
    partida.jogadores.push({
      id: r.athlete.id,
      nome: nomeDoAtleta(r.athlete),
      pos: r.starter ? r.position?.abbreviation ?? null : null,
      tit: Boolean(r.starter),
      ent,
      sai: Math.max(sai, ent),
    });
  }
  return partida;
}
