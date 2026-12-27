/**
 * Configuração do De Cabeça: clubes, ligas e constantes do jogo.
 *
 * @typedef {Object} Clube
 * @property {string} sigla      Sigla de três letras (ex.: 'FLA').
 * @property {string} nome       Nome de exibição.
 * @property {string|null} espn  Id do time na API da ESPN (null no time dos campeões).
 * @property {string|null} estadual  Slug da liga estadual, ou null se não há.
 * @property {string} cor        Cor principal (#RRGGBB).
 * @property {string} cor2       Cor secundária (#RRGGBB).
 * @property {string} escudo     Nome do arquivo do escudo em img/escudos/.
 * @property {string} [de]       Preposição antes do nome nos textos ("dos Campeões brasileiros"); sem ela, "do".
 * @property {string|null} nota  Observação exibida ao jogador, ou null.
 */

/** @type {Clube[]} */
export const CLUBES = [
  { sigla: 'CAM', nome: 'Atlético-MG', espn: '7632', estadual: 'bra.camp.mineiro', cor: '#111111', cor2: '#FFFFFF', escudo: 'cam.svg', nota: null },
  { sigla: 'CAP', nome: 'Athletico-PR', espn: '3458', estadual: null, cor: '#C8102E', cor2: '#111111', escudo: 'cap.svg',
    nota: 'O Campeonato Paranaense não está na fonte: os minutos do Athletico-PR não incluem o estadual.' },
  { sigla: 'BOT', nome: 'Botafogo', espn: '6086', estadual: 'bra.camp.carioca', cor: '#111111', cor2: '#FFFFFF', escudo: 'bot.svg', nota: null },
  { sigla: 'COR', nome: 'Corinthians', espn: '874', estadual: 'bra.camp.paulista', cor: '#FFFFFF', cor2: '#111111', escudo: 'cor.png', nota: null },
  { sigla: 'CRU', nome: 'Cruzeiro', espn: '2022', estadual: 'bra.camp.mineiro', cor: '#0033A0', cor2: '#FFFFFF', escudo: 'cru.svg', nota: null },
  { sigla: 'FLA', nome: 'Flamengo', espn: '819', estadual: 'bra.camp.carioca', cor: '#C8102E', cor2: '#111111', escudo: 'fla.svg', nota: null },
  { sigla: 'FLU', nome: 'Fluminense', espn: '3445', estadual: 'bra.camp.carioca', cor: '#7A1E3A', cor2: '#00704A', escudo: 'flu.svg', nota: null },
  { sigla: 'GRE', nome: 'Grêmio', espn: '6273', estadual: 'bra.camp.gaucho', cor: '#0D80BF', cor2: '#111111', escudo: 'gre.svg', nota: null },
  { sigla: 'INT', nome: 'Internacional', espn: '1936', estadual: 'bra.camp.gaucho', cor: '#D7141A', cor2: '#FFFFFF', escudo: 'int.svg', nota: null },
  { sigla: 'PAL', nome: 'Palmeiras', espn: '2029', estadual: 'bra.camp.paulista', cor: '#006437', cor2: '#FFFFFF', escudo: 'pal.svg', nota: null },
  { sigla: 'SAN', nome: 'Santos', espn: '2674', estadual: 'bra.camp.paulista', cor: '#FFFFFF', cor2: '#111111', escudo: 'san.png', nota: null },
  { sigla: 'SAO', nome: 'São Paulo', espn: '2026', estadual: 'bra.camp.paulista', cor: '#FFFFFF', cor2: '#D7141A', escudo: 'sao.svg', nota: null },
  { sigla: 'VAS', nome: 'Vasco', espn: '3454', estadual: 'bra.camp.carioca', cor: '#111111', cor2: '#FFFFFF', escudo: 'vas.svg', nota: null },
];

/**
 * Time dos campeões brasileiros: cada ano traz o time do campeão do Brasileirão, só com os jogos do Brasileirão.
 * Não é coletado (fica fora de CLUBES): o robô o monta com os dados dos clubes campeões.
 * @type {Clube}
 */
export const CAMPEOES = { sigla: 'CBR', nome: 'Campeões brasileiros', de: 'dos', espn: null, estadual: null, cor: '#D4A52A', cor2: '#111111', escudo: 'campeoes.svg',
  nota: 'Só jogos do Brasileirão: cada ano traz o time do campeão daquele ano.' };

/** Times do jogo: os 13 clubes e, por último, os campeões. @type {Clube[]} */
export const TIMES = [...CLUBES, CAMPEOES];

/**
 * Ligas da fonte (slug da ESPN), na ordem em que aparecem.
 * @type {{ [slug: string]: { nome: string, tipo: 'nacional'|'estadual'|'continental' } }}
 */
export const LIGAS = {
  'bra.1': { nome: 'Brasileirão', tipo: 'nacional' },
  'bra.2': { nome: 'Série B', tipo: 'nacional' },
  'bra.copa_do_brazil': { nome: 'Copa do Brasil', tipo: 'nacional' },
  'bra.supercopa_do_brazil': { nome: 'Supercopa', tipo: 'nacional' },
  'bra.camp.mineiro': { nome: 'Mineiro', tipo: 'estadual' },
  'bra.camp.paulista': { nome: 'Paulista', tipo: 'estadual' },
  'bra.camp.carioca': { nome: 'Carioca', tipo: 'estadual' },
  'bra.camp.gaucho': { nome: 'Gaúcho', tipo: 'estadual' },
  'conmebol.libertadores': { nome: 'Libertadores', tipo: 'continental' },
  'conmebol.sudamericana': { nome: 'Sul-Americana', tipo: 'continental' },
  'conmebol.recopa': { nome: 'Recopa', tipo: 'continental' },
  'fifa.cwc': { nome: 'Mundial', tipo: 'continental' },
  'fifa.intercontinental_cup': { nome: 'Intercontinental', tipo: 'continental' },
};

/**
 * Ligas que um clube disputa: nacionais (ordem de LIGAS), depois o estadual
 * do clube (se houver), depois as continentais (ordem de LIGAS).
 * @param {Clube} clube
 * @returns {string[]}
 */
export function ligasDoClube(clube) {
  const slugs = Object.keys(LIGAS);
  const nacionais = slugs.filter((s) => LIGAS[s].tipo === 'nacional');
  const continentais = slugs.filter((s) => LIGAS[s].tipo === 'continental');
  const estadual = clube.estadual ? [clube.estadual] : [];
  return [...nacionais, ...estadual, ...continentais];
}

/**
 * @param {string} sigla
 * @returns {Clube|null}
 */
export function clubePorSigla(sigla) {
  return CLUBES.find((c) => c.sigla === sigla) ?? null;
}

/**
 * Como clubePorSigla, mas também acha o time dos campeões.
 * @param {string} sigla
 * @returns {Clube|null}
 */
export function timePorSigla(sigla) {
  return TIMES.find((c) => c.sigla === sigla) ?? null;
}

export const SEGUNDOS_POR_TEMPORADA = 45;
export const MIN_JOGOS_VALIDOS = 20;
export const ANO_CONFIAVEL_MINIMO = 2016;
export const MIN_JOGOS_ESTADUAL = 8;
export const JOGOS_BRASILEIRAO = 38;
export const EXCECOES_BRASILEIRAO = { 'CAM-2016': 37 };
export const POSICOES = ['GOL', 'DEF', 'MEI', 'ATA'];
export const TIPOS_DE_AVISO = ['sem-estadual', 'estadual-incompleto', 'brasileirao-incompleto', 'jogos-descartados'];
export const ENDERECO = 'nathanxavier015.github.io/de-cabeca';
