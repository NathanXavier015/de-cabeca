// Coleta dos jogos de um clube em um ano, somando ao que já estava guardado (nunca apaga).
import { ligasDoClube, LIGAS } from '../js/config.js';
import { extrairEventos, extrairEventosPlacar, extrairPartida } from './extrair.js';
import { extrasDe } from './extras.js';

async function eventosContinental(cliente, liga, clube, ano) {
  for (const temporada of [ano, ano - 1, ano + 1]) {
    const eventos = extrairEventos(await cliente.agenda(liga, clube.espn, temporada));
    const doAno = eventos.filter((e) => e.data.startsWith(String(ano))).length;
    if (eventos.length > 0 && doAno * 2 >= eventos.length) return eventos;
  }
  return [];
}

// Placar anual da liga: evento do clube entra no ANO por season.year (ligas não continentais; consulta ANO e ANO+1,
// este só se `hoje` for dado e não passar dele) ou pela data (continentais; consulta só ANO). Cliente sem `placar` = lista vazia.
async function eventosPlacar(cliente, liga, clube, ano, hoje) {
  if (typeof cliente.placar !== 'function') return [];
  if (LIGAS[liga].tipo === 'continental') {
    return extrairEventosPlacar(await cliente.placar(liga, ano), clube.espn).filter((e) => e.data.startsWith(String(ano)));
  }
  const anos = [ano];
  if (hoje && ano + 1 <= Number(hoje.slice(0, 4))) anos.push(ano + 1);
  const eventos = [];
  for (const a of anos) eventos.push(...extrairEventosPlacar(await cliente.placar(liga, a), clube.espn).filter((e) => e.temporada === ano));
  return eventos;
}

const DIA = 86400000;
const diasAntes = (data, n) => new Date(Date.parse(data) - n * DIA).toISOString().slice(0, 10);

// `hoje` (AAAA-MM-DD): um 404 de jogo dos últimos 7 dias pode ser só atraso da ESPN, então não vira definitivo.
// `idsVizinhos`: ids já guardados nos anos vizinhos do clube; um evento do placar com esse id não entra de novo.
// `extras`: lista completa de dados/eventos-extras.csv (lerExtras); entram só os do clube, ano e liga, e a agenda vence em id repetido.
// `refazer`: baixa de novo o resumo dos jogos já guardados; o novo só entra se tiver 11 titulares ou se o guardado não tinha
// (nenhum jogo válido deixa de valer), e resumo que não vem mantém o guardado.
export async function coletarAno({ cliente, clube, ano, brutos, hoje = null, extras = [], idsVizinhos = new Set(), refazer = false, log = () => {} }) {
  const recente = hoje ? diasAntes(hoje, 7) : null;
  const saida = brutos ? structuredClone(brutos) : { ano, ligas: {}, partidas: {} };
  for (const liga of ligasDoClube(clube)) {
    const novos = LIGAS[liga].tipo === 'continental'
      ? await eventosContinental(cliente, liga, clube, ano)
      : extrairEventos(await cliente.agenda(liga, clube.espn, ano));
    const porId = new Map((saida.ligas[liga] ?? []).map((e) => [e.id, e]));
    for (const x of extrasDe(extras, clube.sigla, ano, liga)) porId.set(x.id, { id: x.id, data: x.data, estado: 'post', concluido: true });
    // O placar é fonte complementar: se falhar, segue só com a agenda (nada é apagado; tenta de novo na próxima execução).
    let doPlacar = [];
    try {
      doPlacar = await eventosPlacar(cliente, liga, clube, ano, hoje);
    } catch (e) {
      log(`${clube.sigla} ${ano} ${liga}: placar indisponível (${e.message}); segue só com a agenda`);
    }
    // O placar atualiza o que já estava guardado e a agenda não lista (ex.: de pré-jogo para concluído), exceto ids dos anos vizinhos.
    for (const { temporada, ...e } of doPlacar) if (!idsVizinhos.has(e.id)) porId.set(e.id, e);
    for (const e of novos) porId.set(e.id, e);
    const eventos = [...porId.values()].sort((a, b) => a.data.localeCompare(b.data));
    saida.ligas[liga] = eventos;
    for (const e of eventos) {
      if (!e.concluido) continue;
      const guardada = saida.partidas[e.id];
      if (guardada) {
        if (!refazer) continue;
        const r = await cliente.resumo(liga, e.id);
        if (!r) continue;
        const nova = extrairPartida(r, clube.espn, liga, { id: e.id, data: e.data });
        if (nova.titulares === 11 || guardada.titulares !== 11) saida.partidas[e.id] = nova;
        continue;
      }
      const r = await cliente.resumo(liga, e.id);
      if (!r && recente && e.data >= recente) continue; // tenta de novo na próxima execução
      saida.partidas[e.id] = r
        ? extrairPartida(r, clube.espn, liga, { id: e.id, data: e.data })
        : { id: e.id, liga, data: e.data, titulares: 0, jogadores: [] };
    }
  }
  return saida;
}
