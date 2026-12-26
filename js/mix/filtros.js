// Os filtros da tela de criar: por liga e pelo que há no escudo. Os dados vêm de dados/mix/filtros.json; a classificação, de ferramentas/mix/filtros.csv.
import { idDe } from './criacao.js';

const TODOS = { liga: 'ligas', elemento: 'elementos' };

/**
 * @typedef {{ liga: string, elemento: string }} Filtro  o nome da opção de cada um; vazio, qualquer uma
 * @param {{ ligas: [string, [string, string[]][]][], elementos: [string, [string, string[]][]][] }} dados  grupos de opções, cada uma com os times
 * @param {string[]} escudos  os oferecidos na tela, por fama
 */
export function criarFiltros(dados, escudos) {
  const times = Object.fromEntries(Object.entries(TODOS).map(([qual, chave]) => [qual, new Map(dados[chave].flatMap(([, opcoes]) => opcoes.map(([nome, ids]) => [nome, new Set(ids)])))]));
  const passam = (filtro) => escudos.filter((escudo) => Object.keys(TODOS).every((qual) => !filtro[qual] || times[qual].get(filtro[qual])?.has(idDe(escudo))));
  return {
    /** @param {Filtro} filtro @returns {string[]|null} os escudos que passam, por fama; null sem filtro nenhum */
    achar: (filtro) => (filtro.liga || filtro.elemento ? passam(filtro) : null),
    /** @param {'liga'|'elemento'} qual @returns {[string, string[]][]} os grupos e os nomes das opções */
    grupos: (qual) => dados[TODOS[qual]].map(([grupo, opcoes]) => [grupo, opcoes.map(([nome]) => nome)]),
    /** Quantos escudos a opção mostraria, com o outro filtro como está. */
    contar: (qual, nome, filtro) => passam({ ...filtro, [qual]: nome }).length,
  };
}
