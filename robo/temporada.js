import { LIGAS, MIN_JOGOS_VALIDOS } from '../js/config.js';
import { somarMinutos, escolherTime } from './escalacao.js';
import { avisosDaTemporada } from './qualidade.js';
import { aplicarCorrecoes } from './correcoes.js';

// Monta a temporada de um clube a partir dos dados brutos; null se não há jogos válidos suficientes.
// correcoes: ids da ESPN a fundir ou separar (ver correcoes.js). ligas: as que contam (o time dos campeões usa só 'bra.1').
export function montarTemporada(clube, ano, brutosOriginais, correcoes = [], ligas = Object.keys(LIGAS)) {
  const brutos = aplicarCorrecoes(clube.sigla, ano, brutosOriginais, correcoes);
  const partidas = Object.values(brutos.partidas);
  const competicoes = [];
  const validas = [];
  for (const [liga, { nome }] of Object.entries(LIGAS)) {
    if (!ligas.includes(liga)) continue;
    const jogos = (brutos.ligas[liga] ?? []).filter((e) => e.concluido).length;
    if (jogos < 1) continue;
    const daLiga = partidas.filter((p) => p.liga === liga && p.titulares === 11);
    validas.push(...daLiga);
    competicoes.push({ liga, nome, jogos, usados: daLiga.length });
  }
  if (competicoes.reduce((s, x) => s + x.usados, 0) < MIN_JOGOS_VALIDOS) return null;
  const time = escolherTime(somarMinutos(validas).values());
  if (!time) return null;
  return { ano, competicoes, time, avisos: avisosDaTemporada(clube, ano, competicoes) };
}

const DIA = 86400000;
const diasAntes = (data, n) => new Date(Date.parse(data) - n * DIA).toISOString().slice(0, 10);

export function temporadaEncerrada(ano, brutos, hoje) {
  if (hoje >= `${ano + 1}-03-01`) return true;
  if (hoje < `${ano}-12-15`) return false;
  const limite = diasAntes(hoje, 30);
  const eventos = Object.values(brutos.ligas).flat();
  return !eventos.some((e) => (e.estado === 'pre' || e.estado === 'in') && e.data >= limite);
}
