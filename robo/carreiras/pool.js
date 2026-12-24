// Monta os arquivos publicados: quem está na pool, onde cada jogador esteve e quantas pistas isso rende.
import { companheirosDe, criarElencos, lerSelecao, maximoDePistas } from '../../js/comum/companheiros.js';
import { ligarAtletas, ligarPeloClube, ligarTimes, montarProvas, somarEscalacoes, conferir } from './conferencia.js';
import { montarComplementos } from './complementos.js';
import { FAMOSOS_NO_MUNDO, LIDOS_NO_BRASIL, LIDOS_RECENTES, LIGAS_ESPN, PISTA_CONHECIDA, TIMES_MINIMOS, TORNEIOS_ESPN } from './config.js';
import { unirPassagens } from './ficha.js';
import { jogosNoClube, jogosPorAnoNaSelecao } from './jogos.js';
import { ordenar } from './leitura.js';
import { calendarioDe, escreverPresenca, presencaNaSelecao, presencasDoClube } from './presenca.js';
import { nomeDoTorneio } from './torneios.js';

const CORTES = { lidos: LIDOS_NO_BRASIL, recentes: LIDOS_RECENTES, famosos: FAMOSOS_NO_MUNDO, times: TIMES_MINIMOS, pista: PISTA_CONHECIDA };

const NAO_ADULTO = /under[- ]?\d+|\bsub[- ]?\d+|\bU-?\d\d\b|\byouth\b|\bjuniors? team\b|olympic|ol[ií]mpic|academy|reserves?\b|\bwomen|\bfemin|\bB$|\sC$| II$|castilla|atl[eè]tic$|sevilla atl[eé]tico|juvenil|\bamateur|\bB national\b|\bB team\b/i;
const OUTRO_ESPORTE = /futsal|beach|\bareia\b|arena soccer|women|reserve team|rowing/i;
// Seleções regionais, B e militares só fazem amistosos.
const SEM_PAIS = /catal|\bbasque|\bbasca|euskal|andalu|breton|cors[ie]|galeg|galicia|\bsard|silesia|resto do mundo|europa\b|carioca|paulista|milita|\bA['’]|\bA2\b|\bC team\b|-2\b/i;

/**
 * 'clube', 'selecao' ou null (categoria de base, time B, feminino, outro esporte, ou item que nem time é: cidade, pessoa).
 * @param {Object} time  de wikidata.times
 * @param {string|null} usual  o nome que as fichas mostram ("Levante B")
 */
export function tipoDoTime({ ptbr, pt, en, tipos = [], esportes = [] } = {}, usual = null) {
  const nomes = [en, ptbr, pt].filter(Boolean);
  if (nomes.length === 0 || [...nomes, usual ?? ''].some((n) => NAO_ADULTO.test(n))) return null;
  if ([...nomes, ...tipos].some((n) => OUTRO_ESPORTE.test(n))) return null;
  if (esportes.length ? !esportes.some((e) => /association football/.test(e)) : tipos.length && !tipos.some((t) => /club|team|football|soccer/i.test(t))) return null;
  if (!nomes.some((n) => /\bnational\b.*\bteam\b|^sele[cç]+[aã]o\b.*\bfutebol\b/i.test(n))) return 'clube';
  return nomes.some((n) => SEM_PAIS.test(n)) ? null : 'selecao';
}

const semParenteses = (s) => s.replace(/\s*\([^)]*\)\s*$/, '').trim();
const contar = (s) => s.split(/\s+/).length;

/**
 * O nome por que o jogador é conhecido. Para brasileiros, o da ficha em português ("Pedro", e não "Pedro Guilherme Abreu dos
 * Santos"). Sem ela, o título do artigo; e se ele for o nome de registro, o inglês costuma trazer o apelido.
 */
export function nomeDeFutebol({ nomeDaFicha = null, brasileiro = false, titulo = null, ptbr = null, pt = null, en = null }) {
  const doArtigo = titulo ? contar(semParenteses(titulo)) : Infinity;
  const base = brasileiro && nomeDaFicha && contar(nomeDaFicha) <= Math.min(3, doArtigo) ? nomeDaFicha : titulo ?? ptbr ?? pt ?? en;
  if (!base) return null;
  const nome = semParenteses(base);
  const ingles = en ? semParenteses(en) : null;
  return ingles && contar(nome) >= 3 && contar(ingles) < contar(nome) ? ingles : nome;
}

const GENERICO = /\s+(football club|futebol clube|f\.?c\.?|c\.?f\.?|a\.?f\.?c\.?|s\.?c\.?)$/i;

export function nomeDeTime({ ptbr = null, pt = null, en = null }, tipo, { doHub = null, usual = null, espn = null } = {}) {
  const rotulo = semParenteses(ptbr ?? pt ?? en);
  if (tipo === 'selecao') return rotulo.replace(/\s+de futebol(?:\s+masculino)?/i, '').replace(/^selec?ção (d[aeo]s? )?(\p{L})/iu, (_, de, l) => `Seleção ${de?.toLowerCase() ?? ''}${l.toUpperCase()}`);
  const curto = rotulo.replace(GENERICO, '');
  return doHub ?? usual ?? espn ?? (/\p{L}/u.test(curto) ? curto : rotulo);
}

// Cada time com um nome só dele: entre os de mesmo nome, o de mais jogadores na pool fica com o simples, e os outros ganham o
// país ("River Plate (Uruguai)") ou, se nem assim, o nome inteiro.
function nomesDosTimes(times, { simples, pais, inteiro, jogadores }) {
  const nomes = new Map();
  const usados = new Set();
  const tamanho = new Map(times.map((t) => [t, jogadores(t)]));
  for (const t of times.sort((a, b) => tamanho.get(b) - tamanho.get(a) || (a < b ? -1 : 1))) {
    const opcoes = [simples(t), pais(t) && `${simples(t)} (${pais(t)})`, inteiro(t)];
    let nome = opcoes.find((n) => n && !usados.has(n.toLowerCase()));
    for (let k = 2; !nome; k++) if (!usados.has(`${simples(t)} (${k})`.toLowerCase())) nome = `${simples(t)} (${k})`;
    usados.add(nome.toLowerCase());
    nomes.set(t, nome);
  }
  return nomes;
}

/**
 * @param {Object} d  tudo o que foi coletado: { hoje, universo, perfis, fichas, nomes, brasileiros, passagens, torneios, times, apelidos,
 *   leitura, premios, elencos, atletas, anotados, escalacoes, excecoes, cortes?, goleiros?, edicoes?, registro?, paises? }. premios: { id: motivos[] }; anotados: id da
 *   ESPN -> id do Wikidata; escalacoes: [{ clube: 'bra.1 7632', nome, ano, partidas: [{ data, atletas }], nomes: { id: nome } }]
 * @returns {{ pool: Object, jogadores: Object, times: Object, jogos: Object, torneios: Object }}  conteúdo dos arquivos de mesmo nome
 */
export function montarPool(d) {
  const cortes = { ...CORTES, ...d.cortes };
  const ano = Number(d.hoje.slice(0, 4));
  const tipos = new Map([...d.times].map(([t, r]) => [t, tipoDoTime(r, d.nomes.get(t))]));
  const clubes = { has: (t) => tipos.get(t) === 'clube' };
  const nomeDe = (q) => d.excecoes.nomes.get(q) ?? nomeDeFutebol({ ...d.universo.get(q), ...d.perfis.get(q), nomeDaFicha: d.fichas.get(q)?.nome, brasileiro: d.brasileiros.has(q) }) ?? q;

  const noTimeCerto = (lista) => lista?.map((s) => (d.excecoes.times.has(s.time) ? { ...s, time: d.excecoes.times.get(s.time) } : s));
  const fontesDe = (q) => ({ en: noTimeCerto(d.fichas.get(q)?.en), pt: noTimeCerto(d.fichas.get(q)?.pt), wikidata: noTimeCerto(d.passagens.get(q)) });
  const passagens = new Map([...d.universo.keys()].map((q) => [q, unirPassagens({ ...fontesDe(q), brasileiro: d.brasileiros.has(q) })]));

  // ---- Conferência com a ESPN ----
  const fichas = new Map([...d.perfis].map(([q, p]) => [q, { nomes: [d.universo.get(q)?.titulo, p.ptbr, p.pt, p.en, d.fichas.get(q)?.nome], nascimento: p.nascimento }]));
  const pelaData = ligarAtletas(d.atletas, fichas, d.anotados);
  const timesEspn = ligarTimes(d.elencos, pelaData, passagens);
  const quemJogou = [
    ...Object.entries(d.elencos).flatMap(([slug, anos]) => Object.entries(anos).flatMap(([a, times]) => Object.entries(times).map(([id, { j }]) => ({ clube: `${slug} ${id}`, ano: Number(a), ids: Object.keys(j).filter((x) => j[x] > 0) })))),
    ...d.escalacoes.map(({ clube, ano: a, partidas }) => ({ clube, ano: a, ids: [...new Set(partidas.flatMap((p) => p.atletas.map(String)))] })),
  ].filter((e) => timesEspn.has(e.clube)).map((e) => ({ ...e, time: timesEspn.get(e.clube) }));
  const cadastro = { ...Object.fromEntries(d.escalacoes.flatMap(({ nomes = {} }) => Object.entries(nomes).map(([id, n]) => [id, [n, null]]))), ...d.atletas };
  const atletas = ligarPeloClube({ elencos: quemJogou, atletas: cadastro, ligados: pelaData, passagens, perfis: fichas });
  const ligaPorSlug = new Map(LIGAS_ESPN.map((l) => [l.slug, l]));
  const calendarioDaLiga = new Map();
  const nomeEspn = new Map();
  const idEspn = new Map();
  for (const [chave, time] of timesEspn) {
    const [slug, idTime] = chave.split(' ');
    if (ligaPorSlug.has(slug)) calendarioDaLiga.set(time, ligaPorSlug.get(slug).calendario);
    const nomes = Object.entries(d.elencos[slug]).sort((a, b) => b[0] - a[0]).map(([, times]) => times[idTime]?.n).filter(Boolean);
    if (nomes.length && !nomeEspn.has(time)) nomeEspn.set(time, nomes[0]);
    // Dois códigos para o mesmo time: vale o da liga em que ele tem mais temporadas.
    if (idTime && nomes.length > (idEspn.get(time)?.n ?? 0)) idEspn.set(time, { id: idTime, n: nomes.length });
  }
  const semTorneios = Object.fromEntries(Object.entries(d.elencos).filter(([slug]) => !TORNEIOS_ESPN.includes(slug)));
  const provas = montarProvas(semTorneios, atletas, timesEspn, (slug) => ligaPorSlug.get(slug)?.ausencia !== false);
  for (const { clube, ano: temporada, partidas } of d.escalacoes) if (timesEspn.has(clube)) somarEscalacoes(provas, { time: timesEspn.get(clube), ano: temporada, partidas }, atletas);
  const convocacoes = new Map(); // "jogador time" -> torneios na ESPN
  for (const slug of TORNEIOS_ESPN) {
    for (const [edicao, times] of Object.entries(d.elencos[slug] ?? {})) {
      for (const [idTime, { j }] of Object.entries(times)) {
        const time = timesEspn.get(`${slug} ${idTime}`);
        if (tipos.get(time) !== 'selecao') continue;
        for (const idAtleta of Object.keys(j)) {
          const chave = `${atletas.get(idAtleta)} ${time}`;
          convocacoes.set(chave, [...(convocacoes.get(chave) ?? []), `${slug}-${edicao}`]);
        }
      }
    }
  }

  // ---- Onde cada um esteve ----
  const calendario = (time) => (tipos.get(time) === 'selecao' ? 'ano' : calendarioDe({ pais: d.times.get(time).pais, liga: calendarioDaLiga.get(time) }));
  const presencas = new Map();
  for (const [q, minhas] of passagens) {
    if (d.excecoes.ignorar.has(q)) continue;
    const nascimento = d.perfis.get(q)?.ano ?? null;
    const p = {};
    for (const time of new Set(minhas.map((s) => s.time))) {
      const tipo = tipos.get(time);
      if (!tipo) continue;
      let texto;
      if (tipo === 'selecao') {
        texto = presencaNaSelecao(minhas, time, { torneios: [...(d.torneios.get(q) ?? []), ...(convocacoes.get(`${q} ${time}`) ?? [])], hoje: ano, nascimento, outrasFichas: [d.fichas.get(q)?.en ?? [], d.fichas.get(q)?.pt ?? []] });
      } else {
        texto = escreverPresenca(conferir(presencasDoClube(minhas, time, { calendario: calendario(time), clubes, hoje: ano, nascimento }), q, time, provas));
      }
      if (texto) p[time] = texto;
    }
    if (Object.keys(p).length) presencas.set(q, p);
  }

  // ---- Fama e pool ----
  const jogadoresDeFutebol = (ids) => ids.filter((q) => presencas.has(q) && d.universo.has(q));
  const { geral, recente } = ordenar(d.leitura);
  const lidos = jogadoresDeFutebol(geral);
  const lidosAgora = jogadoresDeFutebol(recente);
  const porIdiomas = jogadoresDeFutebol([...d.universo.keys()]).sort((a, b) => d.universo.get(b).idiomas - d.universo.get(a).idiomas || (a < b ? -1 : 1));
  const fama = new Map([...new Set([...lidos, ...porIdiomas])].map((q, k) => [q, k + 1]));

  const motivos = new Map();
  const motivar = (ids, motivo) => { for (const q of ids) motivos.set(q, [...(motivos.get(q) ?? []), motivo]); };
  motivar(lidos.slice(0, cortes.lidos), 'lido-no-brasil');
  motivar(lidosAgora.slice(0, cortes.recentes), 'lido-recentemente');
  motivar(porIdiomas.slice(0, cortes.famosos), 'famoso-no-mundo');
  for (const [q, lista] of Object.entries(d.premios)) for (const m of lista) motivar([q], m);
  motivar(d.excecoes.incluir, 'incluido-a-mao');
  const naPool = [...motivos.keys()].filter((q) => presencas.has(q) && !d.excecoes.excluir.has(q)
    && (d.excecoes.incluir.has(q) || Object.keys(presencas.get(q)).length >= cortes.times))
    .sort((a, b) => fama.get(a) - fama.get(b));

  // ---- Publicados: a pool e quem passou pelos times dela ----
  const timesDaPool = new Set(naPool.flatMap((q) => Object.keys(presencas.get(q))));
  const jogadores = {};
  for (const [q, p] of [...presencas].sort((a, b) => fama.get(a[0]) - fama.get(b[0]))) {
    const comuns = Object.entries(p).filter(([t]) => timesDaPool.has(t));
    if (comuns.length) jogadores[q] = { n: nomeDe(q), a: d.perfis.get(q)?.ano ?? null, f: fama.get(q), p: Object.fromEntries(comuns) };
  }
  const base = { separados: d.excecoes.separados, jogadores };

  const membros = new Set(naPool);
  const elencos = criarElencos(jogadores);
  const pool = naPool.map((q) => {
    const conhecidos = companheirosDe(q, base, elencos).map(({ time, ids }) => ({ time, ids: ids.filter((x) => membros.has(x) || jogadores[x].f <= cortes.pista) }));
    const nome = nomeDe(q);
    const { ptbr, pt, en, ano: nasc } = d.perfis.get(q) ?? {};
    const outros = [d.fichas.get(q)?.nome, d.universo.get(q)?.titulo, ptbr, pt, en, ...(d.apelidos.get(q) ?? [])].filter(Boolean).map(semParenteses);
    return { id: q, nome, nasc: nasc ?? null, outros: [...new Set(outros)].filter((n) => n && n !== nome), motivos: motivos.get(q), pistas: maximoDePistas(conhecidos), ...(d.goleiros?.has(q) && { goleiro: true }) };
  });

  const daPool = new Map(pool.map((j) => [j.id, j]));
  const complementos = montarComplementos(Object.keys(jogadores).map((q) => {
    const { ptbr, pt, en } = d.perfis.get(q) ?? {};
    const outros = [...(daPool.get(q)?.outros ?? [d.fichas.get(q)?.nome, d.universo.get(q)?.titulo, ptbr, pt, en]), ...(d.registro?.get(q) ?? [])];
    return { id: q, nome: jogadores[q].n, outros: outros.filter(Boolean), naPool: daPool.has(q) };
  }), { aMao: d.excecoes.apelidos, paises: d.paises });
  for (const [q, c] of complementos) jogadores[q].c = c;

  const doHub = new Map(d.escalacoes.map((e) => [timesEspn.get(e.clube), e.nome]));
  const nomes = nomesDosTimes([...timesDaPool], {
    simples: (t) => nomeDeTime(d.times.get(t), tipos.get(t), { doHub: doHub.get(t), usual: d.nomes.get(t), espn: nomeEspn.get(t) }),
    pais: (t) => d.times.get(t).nomeDoPais,
    inteiro: (t) => d.times.get(t).ptbr ?? d.times.get(t).pt ?? d.times.get(t).en,
    jogadores: (t) => pool.filter((p) => base.jogadores[p.id]?.p?.[t]).length,
  });
  const times = Object.fromEntries([...timesDaPool].sort().map((t) => [t, { nome: nomes.get(t), selecao: tipos.get(t) === 'selecao', calendario: calendario(t), ...(idEspn.has(t) && { espn: idEspn.get(t).id }) }]));

  // ---- Jogos por temporada e nome dos torneios ----
  const jogos = {};
  const codigos = new Set();
  for (const [q, { p }] of Object.entries(jogadores)) {
    const fontes = fontesDe(q);
    jogos[q] = {};
    for (const [time, presenca] of Object.entries(p)) {
      if (tipos.get(time) === 'selecao') {
        const porAno = jogosPorAnoNaSelecao({ time, fichas: fontes, hoje: ano });
        if (porAno !== null) jogos[q][time] = porAno;
        for (const t of lerSelecao(presenca).torneios) codigos.add(t);
      } else {
        const porTemporada = jogosNoClube({ q, time, presenca, fichas: fontes, brasileiro: d.brasileiros.has(q), provas, hoje: ano });
        if (Object.keys(porTemporada).length) jogos[q][time] = porTemporada;
      }
    }
  }
  const torneios = Object.fromEntries([...codigos].sort().map((c) => [c, nomeDoTorneio(c, d.edicoes ?? new Map())]).filter(([, nome]) => nome));
  return { pool: { atualizado_em: d.hoje, jogadores: pool }, jogadores: { atualizado_em: d.hoje, ...base }, times, jogos: { atualizado_em: d.hoje, jogadores: jogos }, torneios };
}
