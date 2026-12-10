// Coleta dos jogos de um clube em um ano, somando ao que já estava guardado (nunca apaga).
import { ligasDoClube, LIGAS } from '../js/config.js';
import { extrairEventos, extrairPartida } from './extrair.js';

async function eventosContinental(cliente, liga, clube, ano) {
  for (const temporada of [ano, ano - 1, ano + 1]) {
    const eventos = extrairEventos(await cliente.agenda(liga, clube.espn, temporada));
    const doAno = eventos.filter((e) => e.data.startsWith(String(ano))).length;
    if (eventos.length > 0 && doAno * 2 >= eventos.length) return eventos;
  }
  return [];
}

export async function coletarAno({ cliente, clube, ano, brutos }) {
  const saida = brutos ? structuredClone(brutos) : { ano, ligas: {}, partidas: {} };
  for (const liga of ligasDoClube(clube)) {
    const novos = LIGAS[liga].tipo === 'continental'
      ? await eventosContinental(cliente, liga, clube, ano)
      : extrairEventos(await cliente.agenda(liga, clube.espn, ano));
    const porId = new Map((saida.ligas[liga] ?? []).map((e) => [e.id, e]));
    for (const e of novos) porId.set(e.id, e);
    const eventos = [...porId.values()].sort((a, b) => a.data.localeCompare(b.data));
    saida.ligas[liga] = eventos;
    for (const e of eventos) {
      if (!e.concluido || saida.partidas[e.id]) continue;
      const r = await cliente.resumo(liga, e.id);
      saida.partidas[e.id] = r
        ? extrairPartida(r, clube.espn, liga)
        : { id: e.id, liga, data: e.data, titulares: 0, jogadores: [] };
    }
  }
  return saida;
}
