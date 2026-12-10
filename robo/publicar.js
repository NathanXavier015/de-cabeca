// Publicação: transforma os dados brutos de um clube no arquivo que o site lê.
import { anoConfiavel } from './qualidade.js';
import { montarTemporada, temporadaEncerrada } from './temporada.js';
import { montarJogadores } from './nomes.js';

// Nome da ESPN de cada jogador: o da partida mais recente em todos os anos guardados.
function nomesEspn(brutosPorAno) {
  const nomes = new Map();
  const visto = new Map();
  for (const brutos of brutosPorAno.values()) {
    for (const p of Object.values(brutos.partidas)) {
      for (const j of p.jogadores) {
        if (!j.nome) {
          if (!nomes.has(j.id)) nomes.set(j.id, '');
          continue;
        }
        if (!visto.has(j.id) || p.data >= visto.get(j.id)) {
          visto.set(j.id, p.data);
          nomes.set(j.id, j.nome);
        }
      }
    }
  }
  return nomes;
}

export function publicarClube({ clube, brutosPorAno, hoje, publicados, apelidos, wikidata }) {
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
    jogadores: montarJogadores(nomes, apelidos, wikidata),
  };
}

export function montarIndice(clubes, hoje) {
  const indice = { atualizado_em: hoje, clubes: {} };
  for (const c of clubes) {
    indice.clubes[c.sigla] = { anos: c.temporadas.map((t) => t.ano), ano_confiavel: c.ano_confiavel };
  }
  return indice;
}
