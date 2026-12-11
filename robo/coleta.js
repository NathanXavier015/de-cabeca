// Coleta dos jogos de um clube em um ano, somando ao que já estava guardado (nunca apaga).
import { ligasDoClube, LIGAS } from '../js/config.js';
import { extrairEventos, extrairPartida } from './extrair.js';
import { extrasDe } from './extras.js';

async function eventosContinental(cliente, liga, clube, ano) {
  for (const temporada of [ano, ano - 1, ano + 1]) {
    const eventos = extrairEventos(await cliente.agenda(liga, clube.espn, temporada));
    const doAno = eventos.filter((e) => e.data.startsWith(String(ano))).length;
    if (eventos.length > 0 && doAno * 2 >= eventos.length) return eventos;
  }
  return [];
}

const DIA = 86400000;
const diasAntes = (data, n) => new Date(Date.parse(data) - n * DIA).toISOString().slice(0, 10);

// `hoje` (AAAA-MM-DD): um 404 de jogo dos últimos 7 dias pode ser só atraso da ESPN, então não vira definitivo.
// `extras`: lista completa de dados/eventos-extras.csv (lerExtras); entram só os do clube, ano e liga, e a agenda vence em id repetido.
export async function coletarAno({ cliente, clube, ano, brutos, hoje = null, extras = [] }) {
  const recente = hoje ? diasAntes(hoje, 7) : null;
  const saida = brutos ? structuredClone(brutos) : { ano, ligas: {}, partidas: {} };
  for (const liga of ligasDoClube(clube)) {
    const novos = LIGAS[liga].tipo === 'continental'
      ? await eventosContinental(cliente, liga, clube, ano)
      : extrairEventos(await cliente.agenda(liga, clube.espn, ano));
    const porId = new Map((saida.ligas[liga] ?? []).map((e) => [e.id, e]));
    for (const x of extrasDe(extras, clube.sigla, ano, liga)) porId.set(x.id, { id: x.id, data: x.data, estado: 'post', concluido: true });
    for (const e of novos) porId.set(e.id, e);
    const eventos = [...porId.values()].sort((a, b) => a.data.localeCompare(b.data));
    saida.ligas[liga] = eventos;
    for (const e of eventos) {
      if (!e.concluido || saida.partidas[e.id]) continue;
      const r = await cliente.resumo(liga, e.id);
      if (!r && recente && e.data >= recente) continue; // tenta de novo na próxima execução
      saida.partidas[e.id] = r
        ? extrairPartida(r, clube.espn, liga, { id: e.id, data: e.data })
        : { id: e.id, liga, data: e.data, titulares: 0, jogadores: [] };
    }
  }
  return saida;
}
