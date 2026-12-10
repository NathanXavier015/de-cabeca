// Nomes de futebol: apelidos manuais, rótulos do Wikidata e nomes da ESPN.
const LOTE = 150;
const URL_WIKIDATA = 'https://query.wikidata.org/sparql?format=json&query=';

export function lerApelidos(texto) {
  const mapa = new Map();
  for (const bruta of texto.replace(/^﻿/, '').split(/\r?\n/)) {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#') || linha === 'id_espn;apelido;outros') continue;
    const [id, apelido = '', outros = ''] = linha.split(';').map((p) => p.trim());
    if (!id || !apelido) continue;
    mapa.set(id, { apelido, outros: outros.split('|').map((o) => o.trim()).filter(Boolean) });
  }
  return mapa;
}

const palavras = (s) => s.trim().split(/\s+/).filter(Boolean).length;

export function nomeExibido({ espn, wikidata = null, apelido = null }) {
  if (apelido) return apelido;
  if (!espn) return wikidata ?? '';
  if (wikidata && palavras(wikidata) <= palavras(espn)) return wikidata;
  return espn;
}

export function montarJogadores(nomesEspn, apelidos, wikidata) {
  const jogadores = {};
  for (const [id, espn] of nomesEspn) {
    const ap = apelidos.get(id);
    const wiki = wikidata[id] ?? null;
    const nome = nomeExibido({ espn, wikidata: wiki, apelido: ap?.apelido ?? null }) || `Jogador ${id}`;
    const candidatos = [espn, wiki, ...(ap?.outros ?? [])].filter(Boolean);
    jogadores[id] = { nome, outros: [...new Set(candidatos)].filter((n) => n !== nome) };
  }
  return jogadores;
}

function limparRotulo(rotulo) {
  if (/^Q\d+$/.test(rotulo)) return null;
  return rotulo.replace(/\s*\([^)]*\)\s*$/, '').trim() || null;
}

export async function consultarWikidata(ids, { buscar = fetch } = {}) {
  const resultado = Object.fromEntries(ids.map((id) => [id, null]));
  for (let i = 0; i < ids.length; i += LOTE) {
    const valores = ids.slice(i, i + LOTE).map((id) => `"${id}"`).join(' ');
    const consulta = `SELECT ?id ?rotulo WHERE {
  VALUES ?id { ${valores} }
  ?item wdt:P3681 ?id .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pt,pt-br,en". ?item rdfs:label ?rotulo . }
}`;
    const resposta = await buscar(URL_WIKIDATA + encodeURIComponent(consulta), {
      headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'robo-escalacoes/1.0' },
    });
    if (resposta.status >= 400) throw new Error(`Wikidata respondeu ${resposta.status}`);
    const { results } = await resposta.json();
    for (const linha of results.bindings) {
      const id = linha.id.value;
      if (id in resultado) resultado[id] = limparRotulo(linha.rotulo.value);
    }
  }
  return resultado;
}
