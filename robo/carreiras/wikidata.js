// Consultas ao Wikidata (SPARQL) para a base de carreiras. Licença dos dados: CC0.
import { COMPETICOES } from './torneios.js';

const ENDERECO = 'https://query.wikidata.org/sparql';
const LOTE = 250;
const LOTE_TITULOS = 400;
const LOTE_CLASSES = 500;
const LOTE_FOTOS = 1500;
const PARALELAS = 4;

// p:/ps: em vez de wdt:, que só vê a profissão "preferida": Lothar Matthäus e outros viraram técnicos e sumiriam.
const FUTEBOLISTA = '?q p:P106/ps:P106 wd:Q937857 ; wdt:P21 wd:Q6581097 .';
const COPA_DO_MUNDO = 'wd:Q19317';
const BRASIL = 'wd:Q83459';
// Torneios de seleções que servem de prova de convivência: Copa, Euro, Copa América, Confederações, Copa Africana,
// Copa da Ásia, Copa Ouro e Olimpíada.
const TORNEIOS = Object.keys(COMPETICOES);

const id = (uri) => (/\/entity\/([A-Z]\w*)$/.exec(uri ?? '')?.[1] ?? null);
const texto = (l, k) => l[k]?.value ?? null;
const conhecido = (s) => s !== null && !s.startsWith('http');

// Data do Wikidata com a precisão: 9 = ano, 10 = mês, 11 = dia. Menos que ano não serve.
function data(l, campo, precisao) {
  const s = texto(l, campo);
  const p = Number(texto(l, precisao) ?? 9);
  const m = conhecido(s) ? /^(\d{4})-(\d{2})-(\d{2})/.exec(s) : null;
  if (!m || p < 9) return { ano: null, mes: null, dia: null };
  return { ano: Number(m[1]), mes: p >= 10 ? Number(m[2]) : null, dia: p >= 11 ? `${m[1]}-${m[2]}-${m[3]}` : null };
}

export function criarWikidata({
  buscar = fetch,
  esperar = (ms) => new Promise((r) => setTimeout(r, ms)),
  tentativas = 5,
  esperasMs = [3000, 10000, 30000, 60000],
  timeoutMs = 70000,
  endereco = ENDERECO,
  servico = 'Wikidata',
} = {}) {
  async function consultar(nome, consulta) {
    let falha;
    for (let k = 1; k <= tentativas; k++) {
      let status = null;
      try {
        const r = await buscar(endereco, {
          method: 'POST',
          signal: AbortSignal.timeout(timeoutMs),
          headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'robo-escalacoes/1.0' },
          body: new URLSearchParams({ query: consulta }).toString(),
        });
        status = r.status;
        // Quando o tempo acaba no meio, o serviço responde 200 com o JSON cortado: o parse falha e tenta de novo.
        if (r.ok) return JSON.parse(await r.text()).results.bindings;
        falha = status;
        if (status !== 429 && status < 500) break;
      } catch (e) {
        falha = e.message;
      }
      if (k < tentativas) await esperar(esperasMs[Math.min(k, esperasMs.length) - 1]);
    }
    throw new Error(`${servico} falhou (${nome}): ${falha}`);
  }

  // Roda as tarefas com no máximo PARALELAS ao mesmo tempo; devolve na ordem.
  async function emParalelo(tarefas) {
    const saida = new Array(tarefas.length);
    let proxima = 0;
    await Promise.all(Array.from({ length: Math.min(PARALELAS, tarefas.length) }, async () => {
      while (proxima < tarefas.length) {
        const k = proxima++;
        saida[k] = await tarefas[k]();
      }
    }));
    return saida.flat();
  }

  const emLotes = (nome, ids, montar, tamanho = LOTE) => {
    const lista = [...new Set(ids)];
    const tarefas = [];
    for (let i = 0; i < lista.length; i += tamanho) {
      const lote = lista.slice(i, i + tamanho);
      tarefas.push(() => consultar(nome, montar(lote)));
    }
    return emParalelo(tarefas);
  };
  const valores = (ids) => ids.map((x) => `wd:${x}`).join(' ');

  return {
    consultar,

    /** As fotos que o Wikidata indica para cada um: id -> endereços no Commons */
    async fotos(ids) {
      const m = new Map();
      for (const l of await emLotes('fotos', ids, (lote) => `SELECT ?q ?f WHERE { VALUES ?q { ${valores(lote)} } ?q wdt:P18 ?f }`, LOTE_FOTOS)) {
        const q = id(texto(l, 'q'));
        m.set(q, [...(m.get(q) ?? []), texto(l, 'f')].sort());
      }
      return m;
    },

    /** Futebolistas homens com artigo em português ou em 15 idiomas ou mais: id -> { titulo, idiomas } */
    async universo() {
      const faixas = (cortes) => cortes.map((de, k) => `FILTER(?f >= ${de} ${cortes[k + 1] ? `&& ?f < ${cortes[k + 1]}` : ''})`);
      const comArtigo = await emParalelo(faixas([0, 5, 12, 20, 35]).map((f) => () => consultar('universo em português',
        `SELECT ?q ?f ?a WHERE { ${FUTEBOLISTA} ?q wikibase:sitelinks ?f . ${f} ?a schema:about ?q ; schema:isPartOf <https://pt.wikipedia.org/> . }`)));
      const traduzidos = await emParalelo(faixas([15, 18, 25]).map((f) => () => consultar('universo por idiomas',
        `SELECT ?q ?f WHERE { ${FUTEBOLISTA} ?q wikibase:sitelinks ?f . ${f} }`)));
      const m = new Map();
      for (const l of [...comArtigo, ...traduzidos]) {
        const q = id(texto(l, 'q'));
        if (!q || m.has(q)) continue;
        const a = texto(l, 'a');
        m.set(q, { titulo: a ? decodeURIComponent(a.split('/wiki/')[1]).replace(/_/g, ' ') : null, idiomas: Number(texto(l, 'f')) });
      }
      return m;
    },

    /** id -> { ptbr, pt, en, ano, nascimento } */
    async perfis(ids) {
      const linhas = await emLotes('perfis', ids, (lote) => `SELECT ?q ?n ?pn ?ptbr ?pt ?en WHERE { VALUES ?q { ${valores(lote)} }
 OPTIONAL { ?q p:P569/psv:P569 [ wikibase:timeValue ?n ; wikibase:timePrecision ?pn ] }
 OPTIONAL { ?q rdfs:label ?ptbr . FILTER(LANG(?ptbr) = "pt-br") } OPTIONAL { ?q rdfs:label ?pt . FILTER(LANG(?pt) = "pt") }
 OPTIONAL { ?q rdfs:label ?en . FILTER(LANG(?en) = "en") } }`);
      const m = new Map();
      for (const l of linhas) {
        const q = id(texto(l, 'q'));
        if (!q || m.has(q)) continue;
        const n = data(l, 'n', 'pn');
        m.set(q, { ptbr: texto(l, 'ptbr'), pt: texto(l, 'pt'), en: texto(l, 'en'), ano: n.ano, nascimento: n.dia });
      }
      return m;
    },

    /** id -> título do artigo em inglês, de quem tem */
    async titulosEmIngles(ids) {
      const linhas = await emLotes('títulos em inglês', ids, (lote) => `SELECT ?q ?n WHERE { VALUES ?q { ${valores(lote)} }
 ?a schema:about ?q ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?n . }`, LOTE_TITULOS);
      return new Map(linhas.map((l) => [id(texto(l, 'q')), texto(l, 'n')]));
    },

    /** ids dos futebolistas brasileiros */
    async brasileiros() {
      const linhas = await consultar('brasileiros', `SELECT DISTINCT ?q WHERE { ?q wdt:P27 wd:Q155 . ${FUTEBOLISTA} }`);
      return new Set(linhas.map((l) => id(texto(l, 'q'))));
    },

    /** id -> passagens cruas (P54), inclusive seleções e categorias de base */
    async passagens(ids) {
      const linhas = await emLotes('passagens', ids, (lote) => `SELECT ?q ?s ?t ?i ?pi ?f ?pf ?j WHERE { VALUES ?q { ${valores(lote)} }
 ?q p:P54 ?s . ?s ps:P54 ?t .
 OPTIONAL { ?s pqv:P580 [ wikibase:timeValue ?i ; wikibase:timePrecision ?pi ] }
 OPTIONAL { ?s pqv:P582 [ wikibase:timeValue ?f ; wikibase:timePrecision ?pf ] }
 OPTIONAL { ?s pq:P1350 ?j } }`);
      const m = new Map(ids.map((q) => [q, []]));
      const vistas = new Set();
      for (const l of linhas) {
        const q = id(texto(l, 'q'));
        const time = id(texto(l, 't'));
        if (!q || !time) continue;
        const i = data(l, 'i', 'pi');
        const f = data(l, 'f', 'pf');
        const j = texto(l, 'j');
        const passagem = { time, ini: i.ano, fim: f.ano, mesIni: i.mes, mesFim: f.mes, jogos: conhecido(j) && Number.isFinite(Number(j)) ? Math.trunc(Number(j)) : null };
        const chave = `${q} ${JSON.stringify(passagem)}`;
        if (vistas.has(chave)) continue;
        vistas.add(chave);
        m.get(q)?.push(passagem);
      }
      return m;
    },

    /** id -> edições de torneios de seleções que disputou (P1344) */
    async torneios(ids) {
      const linhas = await emLotes('torneios', ids, (lote) => `SELECT ?q ?e WHERE { VALUES ?q { ${valores(lote)} } VALUES ?c { ${valores(TORNEIOS)} }
 ?q wdt:P1344 ?e . ?e wdt:P3450 ?c . }`);
      const m = new Map();
      for (const l of linhas) {
        const q = id(texto(l, 'q'));
        const e = id(texto(l, 'e'));
        if (q && e) m.set(q, [...(m.get(q) ?? []), e]);
      }
      return m;
    },

    /** id da edição -> { torneio, ano }: "Copa do Mundo de 2002". O ano é o do nome; sem ele, o da data. */
    async edicoes() {
      const linhas = await consultar('edições', `SELECT ?e ?c ?n ?d WHERE { VALUES ?c { ${valores(TORNEIOS)} } ?e wdt:P3450 ?c .
 OPTIONAL { ?e rdfs:label ?n . FILTER(LANG(?n) = "en") } OPTIONAL { ?e wdt:P580|wdt:P585 ?d } }`);
      const m = new Map();
      for (const l of linhas) {
        const e = id(texto(l, 'e'));
        const ano = /\b(1[89]|20)\d\d\b/.exec(texto(l, 'n') ?? '')?.[0] ?? /^\d{4}/.exec(texto(l, 'd') ?? '')?.[0];
        if (e && ano && !m.has(e)) m.set(e, { torneio: id(texto(l, 'c')), ano: Number(ano) });
      }
      return m;
    },

    /** ids de quem é goleiro */
    async goleiros(ids) {
      const linhas = await emLotes('goleiros', ids, (lote) => `SELECT DISTINCT ?q WHERE { VALUES ?q { ${valores(lote)} } ?q wdt:P413 wd:Q201330 }`);
      return new Set(linhas.map((l) => id(texto(l, 'q'))));
    },

    /** id do time -> { ptbr, pt, en, pais, nomeDoPais, tipos, esportes }; os dois últimos em inglês ("association football club", "futsal") */
    async times(ids) {
      const linhas = await emLotes('times', ids, (lote) => `SELECT ?t ?ptbr ?pt ?en ?pais ?nomeDoPais WHERE { VALUES ?t { ${valores(lote)} }
 OPTIONAL { ?t rdfs:label ?ptbr . FILTER(LANG(?ptbr) = "pt-br") } OPTIONAL { ?t rdfs:label ?pt . FILTER(LANG(?pt) = "pt") }
 OPTIONAL { ?t rdfs:label ?en . FILTER(LANG(?en) = "en") } OPTIONAL { ?t wdt:P17 ?pais . ?pais rdfs:label ?nomeDoPais . FILTER(LANG(?nomeDoPais) = "pt") } }`);
      const m = new Map();
      for (const l of linhas) {
        const t = id(texto(l, 't'));
        if (t && !m.has(t)) m.set(t, { ptbr: texto(l, 'ptbr'), pt: texto(l, 'pt'), en: texto(l, 'en'), pais: id(texto(l, 'pais')), nomeDoPais: texto(l, 'nomeDoPais'), tipos: [], esportes: [] });
      }
      const classes = await emLotes('tipos de time', [...m.keys()], (lote) => `SELECT DISTINCT ?t ?tipo ?esporte WHERE { VALUES ?t { ${valores(lote)} }
 { ?t wdt:P31 ?a . ?a rdfs:label ?tipo . FILTER(LANG(?tipo) = "en") } UNION { ?t wdt:P641 ?b . ?b rdfs:label ?esporte . FILTER(LANG(?esporte) = "en") } }`, LOTE_CLASSES);
      for (const l of classes) {
        const t = m.get(id(texto(l, 't')));
        if (texto(l, 'tipo')) t?.tipos.push(texto(l, 'tipo'));
        if (texto(l, 'esporte')) t?.esportes.push(texto(l, 'esporte'));
      }
      return m;
    },

    /** título na Wikipédia (wiki 'pt' ou 'en') -> id; por padrão, só futebolistas homens */
    async porTitulos(wiki, titulos, { futebolistas = true } = {}) {
      const literal = (t) => `"${t.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"@${wiki}`;
      const linhas = await emLotes(`títulos ${wiki}`, titulos, (lote) => `SELECT ?n ?q WHERE { VALUES ?n { ${lote.map(literal).join(' ')} }
 ?a schema:name ?n ; schema:isPartOf <https://${wiki}.wikipedia.org/> ; schema:about ?q . ${futebolistas ? FUTEBOLISTA : ''} }`, LOTE_TITULOS);
      return new Map(linhas.map((l) => [texto(l, 'n'), id(texto(l, 'q'))]).filter(([, q]) => q));
    },

    /** Convocados do Brasil para Copas e campeões do mundo de qualquer seleção. */
    async convocados() {
      const [brasil, campeoes] = await Promise.all([
        consultar('convocados', `SELECT DISTINCT ?q WHERE { ?q wdt:P54 ${BRASIL} ; wdt:P1344 ?e . ?e wdt:P3450 ${COPA_DO_MUNDO} . }`),
        consultar('campeões', `SELECT DISTINCT ?q WHERE { ?e wdt:P3450 ${COPA_DO_MUNDO} ; wdt:P1346 ?s . ?q wdt:P1344 ?e ; wdt:P54 ?s . ${FUTEBOLISTA} }`),
      ]);
      const lista = (linhas) => linhas.map((l) => id(texto(l, 'q'))).filter(Boolean);
      return { brasil: lista(brasil), campeoes: lista(campeoes) };
    },

    /** id do atleta na ESPN -> id, onde o Wikidata informa */
    async idsEspn() {
      const linhas = await consultar('ids da ESPN', `SELECT ?q ?e WHERE { ?q wdt:P3681 ?e . ${FUTEBOLISTA} }`);
      return new Map(linhas.map((l) => [texto(l, 'e'), id(texto(l, 'q'))]).filter(([, q]) => q));
    },

    /** De quem divide o nome com outro: { nomes: id -> nomes de registro e apelidos; paises: id -> país } */
    async registros(ids) {
      const linhas = await emLotes('nomes de registro', ids, (lote) => `SELECT ?q ?n ?p WHERE { VALUES ?q { ${valores(lote)} }
 { ?q wdt:P1477|wdt:P1559|wdt:P742 ?n } UNION { ?q skos:altLabel ?n . FILTER(LANG(?n) IN ("pt", "pt-br", "es", "en")) }
 UNION { ?q wdt:P1532|wdt:P27 ?pais . ?pais rdfs:label ?p . FILTER(LANG(?p) = "pt") } }`);
      const [nomes, paises] = [new Map(), new Map()];
      for (const l of linhas) {
        const q = id(texto(l, 'q'));
        const [n, p] = [texto(l, 'n'), texto(l, 'p')];
        if (n) nomes.set(q, [...(nomes.get(q) ?? []), n]);
        if (p && !paises.has(q)) paises.set(q, p);
      }
      return { nomes, paises };
    },

    /** id -> outros nomes em português ("Fenômeno", "Reizinho do Parque") */
    async apelidos(ids) {
      const linhas = await emLotes('apelidos', ids, (lote) => `SELECT ?q ?n WHERE { VALUES ?q { ${valores(lote)} }
 ?q skos:altLabel ?n . FILTER(LANG(?n) IN ("pt", "pt-br")) }`);
      const m = new Map();
      for (const l of linhas) {
        const q = id(texto(l, 'q'));
        if (q) m.set(q, [...(m.get(q) ?? []), texto(l, 'n')]);
      }
      return m;
    },
  };
}
