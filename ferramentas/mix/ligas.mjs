// Oficina do Mix de escudos: atualiza o país e a liga de cada clube em ferramentas/mix/filtros.csv. Rode em janeiro e em agosto (robo/avisos-do-mix.js lembra).
// A liga vem da ficha do clube na Wikipédia em inglês; o país, do Wikidata. Clube novo entra com os elementos em branco, para marcar olhando o escudo.
// Uso: node ferramentas/mix/ligas.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { idDe } from '../../js/mix/criacao.js';
import { CABECALHO, PAISES } from './filtros.mjs';
import { lerLinhas } from './times.mjs';

const POR_VEZ = 50; // o que a Wikipédia aceita por pedido
const PAUSA_MS = 1000; // entre os pedidos: com muitos seguidos, ela recusa
const VEZES = 6; // tentativas de cada pedido
const NOMES = {
  'Campeonato Brasileiro Série A': 'Brasileirão Série A', 'Campeonato Brasileiro Série B': 'Brasileirão Série B', 'Campeonato Brasileiro Série C': 'Brasileirão Série C', 'Campeonato Brasileiro Série D': 'Brasileirão Série D',
  'Premier League': 'Premier League', 'EFL Championship': 'Championship', 'EFL League One': 'League One', 'La Liga': 'La Liga', 'Segunda División': 'La Liga 2',
  'Serie A': 'Serie A da Itália', 'Serie B': 'Serie B da Itália', 'Serie C': 'Serie C da Itália', Bundesliga: 'Bundesliga', '2. Bundesliga': 'Bundesliga 2', 'Ligue 1': 'Ligue 1', 'Ligue 2': 'Ligue 2',
  'Primeira Liga': 'Liga Portugal', 'Argentine Primera División': 'Campeonato Argentino', 'AFA Liga Profesional de Fútbol': 'Campeonato Argentino', 'Liga MX': 'Liga MX', 'Major League Soccer': 'MLS',
  'Categoría Primera A': 'Campeonato Colombiano', 'Süper Lig': 'Campeonato Turco', 'J1 League': 'J1 League', 'J2 League': 'J2 League',
};
/** Clubes que voltaram com o mesmo nome: a página é a do time antigo, que não joga mais. */
const DE_VOLTA = { Q1090574: ['Estados Unidos', 'MLS'], Q1095113: ['Estados Unidos', 'MLS'] }; // Vancouver Whitecaps e San Jose Earthquakes
const APELIDOS = { 'Reino Unido': 'Inglaterra', 'Países Baixos': 'Holanda', 'República Popular da China': 'China', Tchecoslováquia: 'Tchéquia' };

/** O nome da primeira liga na ficha de um clube, como a Wikipédia a chama. Vazio se não há. */
export function linkDaLiga(ficha) {
  const campo = ficha.match(/\|[ \t]*league[ \t]*=(.*)/i)?.[1] ?? '';
  return campo.match(/\[\[([^\]|]+)/)?.[1].trim() ?? '';
}
/** @returns {[string, string]} o país e a liga do csv. Liga sem opção própria na tela fica em branco */
export function ondeJoga(pais, liga) {
  const nossa = NOMES[liga] ?? '';
  const daLiga = nossa && Object.keys(PAISES).find((p) => PAISES[p][0].includes(nossa));
  return [daLiga || (liga.startsWith('Scottish') ? 'Escócia' : APELIDOS[pais] ?? pais), nossa];
}

const emPartes = (lista, n) => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, (i + 1) * n));
const esperar = (ms) => new Promise((seguir) => setTimeout(seguir, ms));
/** Pede à Wikipédia; se ela disser que são pedidos demais, espera o que ela mandar e tenta de novo. */
async function pedir(site, campos) {
  for (let vez = 1; ; vez++) {
    await esperar(PAUSA_MS);
    const resposta = await fetch(`https://${site}/w/api.php`, { method: 'POST', headers: { 'User-Agent': 'de-cabeca/1.0' }, body: new URLSearchParams({ format: 'json', formatversion: '2', ...campos }) });
    if (resposta.ok) return resposta.json();
    if (resposta.status !== 429 || vez === VEZES) throw new Error(`${site}: ${resposta.status}. Espere alguns minutos e rode de novo`);
    await esperar((Number(resposta.headers.get('retry-after')) || 30) * 1000);
  }
}

async function atualizar(raiz) {
  const caminho = `${raiz}ferramentas/mix/filtros.csv`;
  const nomes = new Map(JSON.parse(readFileSync(`${raiz}dados/mix/times.json`, 'utf8')).clubes);
  const ids = JSON.parse(readFileSync(`${raiz}dados/mix/criar.json`, 'utf8')).map(idDe);
  const antes = new Map((existsSync(caminho) ? lerLinhas(readFileSync(caminho, 'utf8'), CABECALHO) : []).map((l) => [l[0], l]));

  const clubes = {}; // time -> { titulo, pais }
  for (const parte of emPartes(ids, POR_VEZ)) {
    const { entities } = await pedir('www.wikidata.org', { action: 'wbgetentities', ids: parte.join('|'), props: 'claims|sitelinks', sitefilter: 'enwiki' });
    for (const [q, e] of Object.entries(entities)) clubes[q] = { titulo: e.sitelinks?.enwiki?.title, pais: e.claims?.P17?.find((c) => c.rank !== 'deprecated')?.mainsnak.datavalue?.value.id };
  }
  const paises = {};
  for (const parte of emPartes([...new Set(Object.values(clubes).map((c) => c.pais).filter(Boolean))], POR_VEZ)) {
    const { entities } = await pedir('www.wikidata.org', { action: 'wbgetentities', ids: parte.join('|'), props: 'labels', languages: 'pt-br|pt' });
    for (const [q, e] of Object.entries(entities)) paises[q] = e.labels['pt-br']?.value ?? e.labels.pt?.value;
  }
  const fichas = {}; // título -> o campo da liga, com as predefinições já resolvidas
  for (const parte of emPartes(Object.values(clubes).map((c) => c.titulo).filter(Boolean), POR_VEZ)) {
    const { query } = await pedir('en.wikipedia.org', { action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: parte.join('|') });
    const campos = query.pages.map((p) => [p.title, (p.revisions?.[0].slots.main.content ?? '').match(/\|[ \t]*league[ \t]*=.*/i)?.[0] ?? '']);
    const { expandtemplates } = await pedir('en.wikipedia.org', { action: 'expandtemplates', prop: 'wikitext', text: campos.map(([, campo]) => campo).join('\n@@@\n') });
    expandtemplates.wikitext.split('@@@').forEach((texto, i) => { fichas[campos[i][0]] = texto; });
  }

  const mudaram = [];
  const linhas = ids.map((q) => {
    const velha = antes.get(q);
    const [pais, liga] = DE_VOLTA[q] ?? ondeJoga(paises[clubes[q].pais] ?? velha?.[2] ?? '', linkDaLiga(fichas[clubes[q].titulo] ?? ''));
    if (velha && (velha[2] !== pais || velha[3] !== liga)) mudaram.push(`${nomes.get(q)}: ${velha[3] || velha[2]} → ${liga || pais}`);
    if (!velha) mudaram.push(`${nomes.get(q)}: novo, falta marcar os elementos`);
    return [q, nomes.get(q), pais, liga, velha?.[4] ?? ''].join(';');
  });
  writeFileSync(caminho, `${CABECALHO}\n${linhas.join('\n')}\n`);
  return mudaram;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mudaram = await atualizar(fileURLToPath(new URL('../../', import.meta.url)));
  console.log(mudaram.length ? mudaram.join('\n') : 'nada mudou');
}
