// Publicação: transforma os dados brutos de um clube no arquivo que o site lê.
import { anoConfiavel } from './qualidade.js';
import { montarTemporada, temporadaEncerrada } from './temporada.js';
import { montarJogadores } from './nomes.js';
import { aplicarCorrecoes } from './correcoes.js';
import { anotarDetalhes, fusoesAutomaticas } from './homonimos.js';

// Nome da ESPN de cada jogador: o da partida mais recente em todos os anos guardados.
// Numa fusão vale o nome que a ESPN dá ao próprio id; o do id fundido só se não houver outro.
function nomesEspn(brutosPorAno) {
  const proprio = new Map();
  const fundido = new Map();
  const ids = new Set();
  for (const brutos of brutosPorAno.values()) {
    for (const p of Object.values(brutos.partidas)) {
      for (const j of p.jogadores) {
        ids.add(j.id);
        if (!j.nome) continue;
        const alvo = j.origem ? fundido : proprio;
        if (!alvo.has(j.id) || p.data >= alvo.get(j.id).data) alvo.set(j.id, { data: p.data, nome: j.nome });
      }
    }
  }
  return new Map([...ids].map((id) => [id, (proprio.get(id) ?? fundido.get(id))?.nome ?? '']));
}

// Ids corrigidos antes de tudo: o time e os nomes da ESPN já saem com os ids certos. Primeiro o CSV; depois as
// fusões automáticas (mesmo nome e nascimento, nunca no mesmo jogo), que só olham o que o CSV deixou.
export function prepararBrutos({ clube, brutosPorAno: originais, apelidos, wikidata, correcoes = [], nascimentos = {} }) {
  let brutosPorAno = new Map([...originais].map(([ano, b]) => [ano, aplicarCorrecoes(clube.sigla, ano, b, correcoes)]));
  const nomes = montarJogadores(nomesEspn(brutosPorAno), apelidos, wikidata);
  const fusoes = fusoesAutomaticas({ sigla: clube.sigla, brutosPorAno, nomes: new Map(Object.entries(nomes)), nascimentos, correcoes });
  if (fusoes.length > 0) brutosPorAno = new Map([...brutosPorAno].map(([ano, b]) => [ano, aplicarCorrecoes(clube.sigla, ano, b, fusoes)]));
  return { brutosPorAno, fusoes };
}

export function publicarClube({ clube, brutosPorAno: originais, hoje, publicados, apelidos, wikidata, correcoes = [], nascimentos = {} }) {
  const { brutosPorAno } = prepararBrutos({ clube, brutosPorAno: originais, apelidos, wikidata, correcoes, nascimentos });
  const temporadas = [];
  for (const ano of [...brutosPorAno.keys()].sort((a, b) => a - b)) {
    const brutos = brutosPorAno.get(ano);
    const temporada = montarTemporada(clube, ano, brutos);
    if (temporada && (publicados.has(ano) || temporadaEncerrada(ano, brutos, hoje))) temporadas.push(temporada);
  }
  if (temporadas.length === 0) return null;
  const espn = nomesEspn(brutosPorAno);
  const ids = new Set(temporadas.flatMap((t) => t.time.map((v) => v.id)));
  const nomes = new Map([...espn].filter(([id]) => ids.has(id)));
  return {
    sigla: clube.sigla,
    nome: clube.nome,
    ano_confiavel: anoConfiavel(clube, temporadas),
    nota: clube.nota,
    temporadas,
    jogadores: anotarDetalhes(montarJogadores(nomes, apelidos, wikidata), temporadas, nascimentos),
  };
}

export function montarIndice(clubes, hoje) {
  const indice = { atualizado_em: hoje, clubes: {} };
  for (const c of clubes) {
    indice.clubes[c.sigla] = { anos: c.temporadas.map((t) => t.ano), ano_confiavel: c.ano_confiavel };
  }
  return indice;
}
