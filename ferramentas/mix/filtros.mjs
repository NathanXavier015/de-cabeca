// Oficina do Mix de escudos: os filtros da tela de criar, por liga e pelo que há no escudo.
// A classificação fica em ferramentas/mix/filtros.csv, e daqui sai dados/mix/filtros.json. preparar-criar.mjs também faz isso, no fim.
// Uso: node ferramentas/mix/filtros.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { idDe } from '../../js/mix/criacao.js';
import { lerLinhas } from './times.mjs';

export const CABECALHO = 'time;nome;pais;liga;elementos';
const POUCOS = 4; // país com menos escudos que isso não vira opção

/** Os países com ligas à parte: as divisões, da primeira para baixo, e o nome do resto. */
export const PAISES = {
  Brasil: [['Brasileirão Série A', 'Brasileirão Série B', 'Brasileirão Série C', 'Brasileirão Série D'], 'Outros do Brasil'],
  Inglaterra: [['Premier League', 'Championship', 'League One'], 'Outros da Inglaterra'],
  Espanha: [['La Liga', 'La Liga 2'], 'Outros da Espanha'],
  Itália: [['Serie A da Itália', 'Serie B da Itália', 'Serie C da Itália'], 'Outros da Itália'],
  Alemanha: [['Bundesliga', 'Bundesliga 2'], 'Outros da Alemanha'],
  França: [['Ligue 1', 'Ligue 2'], 'Outros da França'],
  Portugal: [['Liga Portugal'], 'Outros de Portugal'],
  Argentina: [['Campeonato Argentino'], 'Outros da Argentina'],
  México: [['Liga MX'], 'Outros do México'],
  'Estados Unidos': [['MLS'], 'Outros dos Estados Unidos'],
  Colômbia: [['Campeonato Colombiano'], 'Outros da Colômbia'],
  Turquia: [['Campeonato Turco'], 'Outros da Turquia'],
  Japão: [['J1 League', 'J2 League'], 'Outros do Japão'],
};
/** Os outros países, para juntar os que têm poucos escudos. */
const REGIOES = {
  'Outros da Europa': ['Áustria', 'Bélgica', 'Bulgária', 'Cazaquistão', 'Chipre', 'Croácia', 'Dinamarca', 'Escócia', 'Grécia', 'Holanda', 'Hungria', 'Noruega', 'Polônia', 'Rússia', 'Sérvia', 'Suécia', 'Suíça', 'Tchéquia', 'Ucrânia'],
  'Outros da América': ['Bolívia', 'Chile', 'Costa Rica', 'Equador', 'Paraguai', 'Peru', 'Uruguai', 'Venezuela'],
  'Outros da Ásia, África e Oceania': ['Arábia Saudita', 'Austrália', 'Catar', 'China', 'Coreia do Sul', 'Egito', 'Emirados Árabes Unidos', 'Índia'],
};
/** O que marcar em cada escudo (a palavra do csv) e como aparece na tela. */
const ELEMENTOS = {
  Bichos: { pássaro: 'Pássaros e asas', felino: 'Leões e outros felinos', cavalo: 'Cavalos', bicho: 'Outros bichos', lenda: 'Dragões e outras lendas' },
  Figuras: {
    bola: 'Bola', estrela: 'Estrela', coroa: 'Coroa', cruz: 'Cruz', torre: 'Torre, castelo e ponte', arma: 'Armas e ferramentas', pessoa: 'Pessoas', barco: 'Barco e âncora',
    bandeira: 'Bandeira', flor: 'Flor', folha: 'Árvore, folhas e ramos', sol: 'Sol e lua', fogo: 'Fogo e raio', água: 'Água e montanha', globo: 'Globo e mapa', objeto: 'Roda e outros objetos',
  },
  Formas: { 'listras em pé': 'Listras em pé', 'listras deitadas': 'Listras deitadas', faixa: 'Faixa ou listras inclinadas', xadrez: 'Xadrez', fita: 'Fita com nome' },
  'Letras e números': { iniciais: 'Iniciais', número: 'Ano ou número' },
};
const PALAVRAS = new Set(Object.values(ELEMENTOS).flatMap(Object.keys));

const emOrdem = (a, b) => a.localeCompare(b, 'pt');
const cheias = (opcoes) => opcoes.filter(([, ids]) => ids.length);

/**
 * @param {string[][]} linhas  as de filtros.csv
 * @param {string[]} escudos  os de criar.json, por fama
 * @returns {{ ligas: [string, [string, string[]][]][], elementos: [string, [string, string[]][]][] }} grupos de opções, cada uma com os times
 */
export function montarFiltros(linhas, escudos) {
  const doTime = new Map(linhas.map(([q, nome, pais, liga, elementos]) => [q, { nome, pais, liga, elementos: elementos.split(',').map((e) => e.trim()).filter(Boolean) }]));
  const times = escudos.map((escudo) => {
    const q = idDe(escudo);
    const time = doTime.get(q);
    if (!time) throw new Error(`${q} não está em ferramentas/mix/filtros.csv: rode ferramentas/mix/ligas.mjs e marque lá o que há no escudo dele`);
    const errado = time.elementos.find((e) => !PALAVRAS.has(e)) ?? (time.liga && !PAISES[time.pais]?.[0].includes(time.liga) ? time.liga : null);
    if (errado) throw new Error(`${time.nome} (${q}): não conheço "${errado}"`);
    return { q, ...time };
  });
  const quais = (condicao) => times.filter(condicao).map(({ q }) => q);

  const comLigas = Object.entries(PAISES).map(([pais, [ligas, resto]]) => [pais, cheias([...ligas, ''].map((liga) => [liga || resto, quais((t) => t.pais === pais && t.liga === liga)]))]);
  const outros = [...new Set(times.map((t) => t.pais))].filter((pais) => !PAISES[pais]).sort(emOrdem);
  const regiao = (pais) => Object.keys(REGIOES).find((r) => REGIOES[r].includes(pais));
  const perdido = outros.find((pais) => !regiao(pais));
  if (perdido) throw new Error(`país sem região em filtros.mjs: ${perdido}`);
  const grandes = outros.filter((pais) => quais((t) => t.pais === pais).length >= POUCOS);
  const juntos = Object.keys(REGIOES).map((r) => [r, quais((t) => !PAISES[t.pais] && !grandes.includes(t.pais) && regiao(t.pais) === r)]);

  return {
    ligas: cheias([...comLigas, ['Outros países', cheias([...grandes.map((pais) => [pais, quais((t) => t.pais === pais)]), ...juntos])]]),
    elementos: cheias(Object.entries(ELEMENTOS).map(([grupo, opcoes]) => [grupo, cheias(Object.entries(opcoes).map(([palavra, nome]) => [nome, quais((t) => t.elementos.includes(palavra))]))])),
  };
}

/** Refaz dados/mix/filtros.json. @param {string} raiz  a pasta do site, com a barra no fim */
export function gravarFiltros(raiz) {
  const ler = (caminho) => readFileSync(`${raiz}${caminho}`, 'utf8');
  const filtros = montarFiltros(lerLinhas(ler('ferramentas/mix/filtros.csv'), CABECALHO), JSON.parse(ler('dados/mix/criar.json')));
  writeFileSync(`${raiz}dados/mix/filtros.json`, `${JSON.stringify(filtros)}\n`);
  return filtros;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { ligas, elementos } = gravarFiltros(fileURLToPath(new URL('../../', import.meta.url)));
  for (const [grupo, opcoes] of [...ligas, ...elementos]) console.log(`${grupo}: ${opcoes.map(([nome, ids]) => `${nome} (${ids.length})`).join(', ')}`);
}
