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

// Trocas do time nos lances do jogo (keyEvents "Substitution": participants[0] entra, participants[1] sai). Fica o
// primeiro minuto de cada um; lance de outro time, sem participantes ou sem relógio é ignorado.
export function trocasDosLances(resumo, idTime) {
  const trocas = new Map();
  const marcar = (id, campo, minuto) => {
    if (!id) return;
    const t = trocas.get(id) ?? {};
    if (t[campo] === undefined) t[campo] = minuto;
    trocas.set(id, t);
  };
  for (const k of resumo?.keyEvents ?? []) {
    if (k?.type?.text !== 'Substitution' || String(k.team?.id) !== String(idTime)) continue;
    const minuto = minutoDe(k.clock?.displayValue);
    const [entra, sai] = k.participants ?? [];
    if (minuto === null || !entra || !sai) continue;
    marcar(entra.athlete?.id, 'ent', minuto);
    marcar(sai.athlete?.id, 'sai', minuto);
  }
  return trocas;
}

// `padrao` ({ id, data }): valores do jogo na agenda, usados quando o resumo vem sem cabeçalho ou sem data.
// Titular é quem a ESPN marca como titular e ativo, quando isso fecha 11 (de 2008 a 2013 ela lista como titulares
// jogadores que não entraram, com active=false); senão, vale a contagem de todas as linhas de titular, como antes.
// Nesse modo, linha não ativa só fica se o jogador entrou (subbedIn): a ESPN marca alguns reservas reais como não ativos.
// Cada jogador entra uma vez por jogo (a ESPN repete linhas): vale a de titular ativo, depois a de reserva.
// O minuto das trocas vem dos lances do jogo; sem ele, do `plays` do elenco; sem nenhum, titular fica até 90 e reserva entra aos 90.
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
  const todas = escalacao.roster ?? [];
  const soQuemJogou = todas.filter((r) => r.starter && r.active === true).length === 11;
  const lista = soQuemJogou ? todas.filter((r) => r.active !== false || r.subbedIn) : todas;
  partida.titulares = soQuemJogou ? 11 : todas.filter((r) => r.starter).length;
  const trocas = trocasDosLances(resumo, idTime);
  const escolhidas = new Map(); // id → { r, titular, ordem }
  lista.forEach((r, ordem) => {
    if (!r.athlete?.id) return;
    const titular = Boolean(r.starter) && !(soQuemJogou && r.active === false);
    if (!titular && !r.subbedIn) return;
    const peso = (x) => (x.titular && x.r.active !== false ? 0 : x.titular ? 2 : 1);
    const atual = escolhidas.get(r.athlete.id);
    const nova = { r, titular, ordem };
    if (!atual || peso(nova) < peso(atual)) escolhidas.set(r.athlete.id, nova);
  });
  for (const { r, titular } of [...escolhidas.values()].sort((a, b) => a.ordem - b.ordem)) {
    const doLance = trocas.get(r.athlete.id) ?? {};
    const subs = (r.plays ?? [])
      .filter((p) => p.substitution === true)
      .map((p) => minutoDe(p.clock?.displayValue))
      .filter((m) => m !== null);
    let ent, sai;
    if (titular) {
      ent = 0;
      sai = doLance.sai ?? (r.subbedOut ? (subs[0] ?? 90) : 90);
    } else {
      ent = doLance.ent ?? subs[0] ?? 90;
      sai = doLance.sai ?? (r.subbedOut ? (subs[1] ?? 90) : 90);
    }
    partida.jogadores.push({
      id: r.athlete.id,
      nome: nomeDoAtleta(r.athlete),
      pos: titular ? r.position?.abbreviation ?? null : null,
      tit: titular,
      ent,
      sai: Math.max(sai, ent),
    });
  }
  return partida;
}
