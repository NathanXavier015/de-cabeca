// Homônimos no mesmo clube: junta o mesmo jogador com dois ids (mesmo nome e nascimento, nunca no mesmo jogo)
// e distingue as pessoas diferentes com o mesmo nome (campo "detalhe": posição e nascimento ou anos no clube).
import { normalizar } from '../js/comum/nomes.js';
import { idSeparado } from './correcoes.js';

const NOME_POSICAO = { GOL: 'goleiro', DEF: 'defensor', MEI: 'meia', ATA: 'atacante' };
const ORDEM_POSICAO = Object.keys(NOME_POSICAO);

const nascimentoDe = (nascimentos, id) => nascimentos[id]?.nascimento ?? null;

// Grupos de ids com o mesmo nome normalizado (2 ou mais): nome normalizado -> ids.
function grupos(jogadores) {
  const mapa = new Map();
  for (const [id, j] of Object.entries(jogadores)) {
    const chave = normalizar(j.nome ?? '');
    if (!chave) continue;
    if (!mapa.has(chave)) mapa.set(chave, []);
    mapa.get(chave).push(id);
  }
  return new Map([...mapa].filter(([, ids]) => ids.length > 1));
}

// Ids que ainda têm homônimo entre os jogadores publicados do clube (nome normalizado repetido).
export const idsHomonimos = (jogadores) => [...grupos(jogadores).values()].flat();

// Ids cujo nascimento vale a pena consultar: mesmo nome normalizado no clube, nunca no mesmo jogo e com uma temporada
// em comum (só esses pares podem ser a mesma pessoa e mudar um XI). nomes: Map id -> { nome }. Considera todos os
// participantes dos brutos, não só os do XI. Ids com hífen (separações) não existem na ESPN.
export function candidatosDeNascimento({ brutosPorAno, nomes }) {
  const jogos = new Map(), anos = new Map();
  for (const [ano, brutos] of brutosPorAno) {
    for (const [chave, p] of Object.entries(brutos.partidas)) {
      for (const j of p.jogadores) {
        if (!jogos.has(j.id)) { jogos.set(j.id, new Set()); anos.set(j.id, new Set()); }
        jogos.get(j.id).add(`${ano}/${chave}`);
        anos.get(j.id).add(ano);
      }
    }
  }
  const porNome = new Map();
  for (const id of jogos.keys()) {
    const chave = normalizar(nomes.get(id)?.nome ?? '');
    if (!chave || idSeparado(id)) continue;
    if (!porNome.has(chave)) porNome.set(chave, []);
    porNome.get(chave).push(id);
  }
  const candidatos = new Set();
  for (const ids of porNome.values()) {
    for (let i = 0; i < ids.length; i++) {
      for (let k = i + 1; k < ids.length; k++) {
        const [a, b] = [ids[i], ids[k]];
        if ([...anos.get(a)].some((ano) => anos.get(b).has(ano)) && ![...jogos.get(a)].some((p) => jogos.get(b).has(p))) {
          candidatos.add(a);
          candidatos.add(b);
        }
      }
    }
  }
  return [...candidatos].sort();
}

// Data da primeira aparição de cada id (id -> 'AAAA-MM-DD') em uma lista de mapas ano -> brutos (um por clube).
export function primeirasAparicoes(listaDeBrutosPorAno) {
  const primeira = new Map();
  for (const brutosPorAno of listaDeBrutosPorAno) {
    for (const brutos of brutosPorAno.values()) {
      for (const p of Object.values(brutos.partidas)) {
        for (const j of p.jogadores) if (!primeira.has(j.id) || p.data < primeira.get(j.id)) primeira.set(j.id, p.data);
      }
    }
  }
  return primeira;
}

// Nascimento impossível (menos de 15 anos na primeira aparição do id, neste clube ou em qualquer outro, se `primeiras`
// vier com os brutos de todos) vale como desconhecido.
export function nascimentosPlausiveis(brutosPorAno, nascimentos, primeiras = new Map()) {
  const locais = primeirasAparicoes([brutosPorAno]);
  const resultado = { ...nascimentos };
  for (const [id, { nascimento }] of Object.entries(nascimentos)) {
    const datas = [locais.get(id), primeiras.get(id)].filter(Boolean).sort();
    if (nascimento && datas.length && `${Number(nascimento.slice(0, 4)) + 15}${nascimento.slice(4)}` > datas[0]) resultado[id] = { nascimento: null };
  }
  return resultado;
}

// nomes: Map id -> { nome }. Devolve correções de fusão { sigla, ano: '*', origem, destino }, em ordem estável.
// Ids de separação (com hífen) ficam de fora. O CSV vence: um id que o CSV já reescreve só é fundido no destino do CSV.
export function fusoesAutomaticas({ sigla, brutosPorAno, nomes, nascimentos, correcoes = [] }) {
  const jogos = new Map(); // id -> conjunto de partidas do clube em que aparece
  for (const [ano, brutos] of brutosPorAno) {
    for (const [chave, p] of Object.entries(brutos.partidas)) {
      for (const j of p.jogadores) {
        if (!jogos.has(j.id)) jogos.set(j.id, new Set());
        jogos.get(j.id).add(`${ano}/${chave}`);
      }
    }
  }
  const doCsv = new Map(); // origem -> destinos que o CSV dá a ela neste clube
  for (const c of correcoes) if (c.sigla === sigla) doCsv.set(c.origem, new Set([...(doCsv.get(c.origem) ?? []), c.destino]));
  const pessoas = new Map(); // nome normalizado + nascimento -> ids
  for (const id of jogos.keys()) {
    const nascimento = nascimentoDe(nascimentos, id);
    const nome = nomes.get(id)?.nome;
    if (idSeparado(id) || !nascimento || !nome) continue;
    const chave = `${normalizar(nome)}|${nascimento}`;
    if (!pessoas.has(chave)) pessoas.set(chave, []);
    pessoas.get(chave).push(id);
  }
  const fusoes = [];
  for (const ids of pessoas.values()) {
    if (ids.length < 2) continue;
    ids.sort((a, b) => jogos.get(b).size - jogos.get(a).size || (a < b ? -1 : a > b ? 1 : 0));
    const destino = ids.find((id) => !doCsv.has(id));
    if (destino === undefined) continue;
    const usados = new Set(jogos.get(destino));
    for (const origem of ids.filter((id) => id !== destino)) {
      if (doCsv.has(origem) && !doCsv.get(origem).has(destino)) continue; // o CSV manda esse id para outro lugar
      if ([...jogos.get(origem)].some((p) => usados.has(p))) continue; // jogaram juntos: são pessoas diferentes
      for (const p of jogos.get(origem)) usados.add(p);
      fusoes.push({ sigla, ano: '*', origem, destino });
    }
  }
  return fusoes.sort((a, b) => (a.origem < b.origem ? -1 : a.origem > b.origem ? 1 : 0));
}

// "2008–2010" se contínuo; "2012, 2014" se há buraco.
function textoDosAnos(anos) {
  const partes = [];
  for (let i = 0; i < anos.length; i++) {
    let j = i;
    while (anos[j + 1] === anos[j] + 1) j++;
    partes.push(j > i ? `${anos[i]}–${anos[j]}` : `${anos[i]}`);
    i = j;
  }
  return partes.join(', ');
}

// Devolve uma cópia de jogadores com `detalhe` só nos que ainda têm homônimo no clube.
// sufixoDosAnos: o que vem depois dos anos quando falta o nascimento (" no clube"; o time dos campeões usa "").
export function anotarDetalhes(jogadores, temporadas, nascimentos, { sufixoDosAnos = ' no clube' } = {}) {
  const resultado = { ...jogadores };
  const info = (id) => {
    const anos = [], porPos = new Map();
    for (const t of temporadas) {
      const v = t.time.find((x) => x.id === id);
      if (!v) continue;
      anos.push(t.ano);
      const r = porPos.get(v.pos) ?? { n: 0, min: 0 };
      r.n += 1;
      r.min += v.min ?? 0;
      porPos.set(v.pos, r);
    }
    const pos = [...porPos].sort(([pa, a], [pb, b]) => b.n - a.n || b.min - a.min || ORDEM_POSICAO.indexOf(pa) - ORDEM_POSICAO.indexOf(pb))[0]?.[0];
    return { anos: anos.sort((a, b) => a - b), posicao: NOME_POSICAO[pos] ?? null };
  };
  for (const ids of grupos(jogadores).values()) {
    const dados = ids.map((id) => ({ id, ...info(id), nascimento: nascimentoDe(nascimentos, id) }));
    // Curto, para caber numa linha do cartão: "defensor, n. 2000" ou "defensor, 2012–2013 no clube".
    const montar = (d, comAnos) => [d.posicao, d.nascimento ? `n. ${d.nascimento.slice(0, 4)}` : null,
      !d.nascimento || comAnos ? `${textoDosAnos(d.anos)}${sufixoDosAnos}` : null].filter(Boolean).join(', ');
    let textos = dados.map((d) => montar(d, false));
    if (new Set(textos).size < textos.length) textos = dados.map((d) => montar(d, true));
    dados.forEach((d, i) => { resultado[d.id] = { ...jogadores[d.id], detalhe: textos[i] }; });
  }
  return resultado;
}
