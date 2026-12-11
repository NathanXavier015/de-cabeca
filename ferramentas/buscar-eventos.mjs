// Procura, no placar diário de uma liga da ESPN, os jogos de um clube e imprime linhas CSV
// (sigla;ano;liga;id;data) prontas para colar em dados/eventos-extras.csv.
//   node ferramentas/buscar-eventos.mjs BOT bra.2 2015-04-01 2015-12-31
// O clube é reconhecido pelo id ESPN do time (competitors[].team.id), não pelo nome.
// O placar da ESPN agrupa por dia local dos EUA, então um jogo de 00:00Z aparece no dia anterior:
// por isso a varredura começa um dia antes de DE e o filtro final usa a data do próprio evento.
import { fileURLToPath } from 'node:url';
import { LIGAS, clubePorSigla } from '../js/config.js';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const DIA = 86400000;
const AAAAMMDD = /^\d{4}-\d{2}-\d{2}$/;

export function diasEntre(de, ate) {
  const dias = [];
  for (let t = Date.parse(de); t <= Date.parse(ate); t += DIA) dias.push(new Date(t).toISOString().slice(0, 10));
  return dias;
}

// Eventos de um placar que têm o time `idEspn`, já no formato { id, data, concluido }.
export function eventosDoClube(placar, idEspn) {
  return (placar?.events ?? [])
    .filter((e) => (e.competitions?.[0]?.competitors ?? []).some((c) => String(c.team?.id) === String(idEspn)))
    .map((e) => ({ id: String(e.id), data: String(e.date).slice(0, 10), concluido: e.competitions[0].status?.type?.completed === true }));
}

export function formatarLinhas(sigla, liga, eventos) {
  return eventos.map((e) => `${sigla};${e.data.slice(0, 4)};${liga};${e.id};${e.data}`);
}

async function placarDoDia(liga, dia) {
  const url = `${BASE}/${liga}/scoreboard?dates=${dia.replaceAll('-', '')}`;
  for (let k = 1; k <= 4; k++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'robo-escalacoes/1.0' }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return await r.json();
      if (r.status !== 429 && r.status < 500) throw new Error(`ESPN falhou: ${r.status} ${url}`);
    } catch (e) {
      if (e.message.startsWith('ESPN falhou')) throw e;
    }
    await new Promise((res) => setTimeout(res, 2000 * k));
  }
  throw new Error(`ESPN falhou: sem resposta ${url}`);
}

async function principal(argv) {
  const [sigla, liga, de, ate] = argv;
  const clube = clubePorSigla(sigla);
  if (argv.length !== 4 || !clube || !LIGAS[liga] || !AAAAMMDD.test(de) || !AAAAMMDD.test(ate) || de > ate) {
    throw new Error('uso: node ferramentas/buscar-eventos.mjs SIGLA LIGA AAAA-MM-DD AAAA-MM-DD (ex.: BOT bra.2 2015-04-01 2015-12-31)');
  }
  const achados = new Map();
  const dias = diasEntre(new Date(Date.parse(de) - DIA).toISOString().slice(0, 10), ate);
  for (const dia of dias) {
    await new Promise((res) => setTimeout(res, 150));
    for (const e of eventosDoClube(await placarDoDia(liga, dia), clube.espn)) {
      if (e.data >= de && e.data <= ate) achados.set(e.id, e);
    }
  }
  const eventos = [...achados.values()].sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
  const abertos = eventos.filter((e) => !e.concluido).length;
  console.error(`${eventos.length} jogos de ${clube.nome} em ${liga} (${abertos} ainda não concluídos)`);
  for (const linha of formatarLinhas(sigla, liga, eventos)) console.log(linha);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  principal(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
}
