// O que define a base de carreiras: cortes de fama, páginas de prêmio e ligas da ESPN.

export const LIDOS_NO_BRASIL = 1000;
export const LIDOS_RECENTES = 500;
export const FAMOSOS_NO_MUNDO = 400;
export const TIMES_MINIMOS = 3;
export const QUEDA_MAXIMA = 0.1; // a pool nunca encolhe mais que isso de uma execução para outra
export const PISTA_CONHECIDA = 3000; // para contar pistas, só valem companheiros até esta posição na fama (ou da pool)

const anos = (de, ate) => Array.from({ length: ate - de + 1 }, (_, k) => de + k);
const temporada = (a) => `${a}–${a % 100 === 99 ? a + 1 : String((a + 1) % 100).padStart(2, '0')}`;

/**
 * Prêmios da pool. Cada um: código gravado em pool.json, a Wikipédia (pt para o futebol brasileiro, en para o resto) e as páginas.
 * `porAno`: páginas que podem não existir ainda. `secoes`: só essas seções da página.
 * `corrido`: a página lista os premiados em frases, não em tabelas.
 * @param {number} ano  ano de hoje
 */
export function premios(ano) {
  return [
    { codigo: 'bola-de-ouro', wiki: 'en', paginas: ["Ballon d'Or"], porAno: [...anos(1956, ano).map((a) => `${a} Ballon d'Or`), ...anos(2010, 2015).map((a) => `${a} FIFA Ballon d'Or`)], ignorar: /f[ée]minin|women|club of the year/i },
    { codigo: 'melhor-do-mundo', wiki: 'en', paginas: ['FIFA World Player of the Year', "The Best FIFA Men's Player", 'World Soccer Awards', "Onze d'Or", "FIFA FIFPRO Men's World 11", 'FIFA 100', 'World Team of the 20th Century', "Ballon d'Or Dream Team", 'Golden Foot', "IFFHS World's Best Goalkeeper", "IFFHS World's Best Playmaker"], ignorar: /women|f[ée]minin|team of the year/i },
    { codigo: 'melhor-jovem', wiki: 'en', paginas: ['Golden Boy (award)', 'Kopa Trophy'], ignorar: /women/i },
    { codigo: 'melhor-goleiro', wiki: 'en', paginas: ['Yashin Trophy'], ignorar: /women/i },
    { codigo: 'selecao-da-copa', wiki: 'en', paginas: ['FIFA World Cup awards'], ignorar: /fair play|entertaining|goal of the/i },
    { codigo: 'selecao-da-euro', wiki: 'en', paginas: ['UEFA European Championship Team of the Tournament', 'UEFA European Championship awards'] },
    { codigo: 'selecao-da-copa-america', wiki: 'en', paginas: ['Copa América awards'] },
    { codigo: 'selecao-da-champions', wiki: 'en', paginas: ['UEFA Club Football Awards'], porAno: anos(2013, ano - 1).map((a) => `${temporada(a)} UEFA Champions League`), secoes: /(squad|team) of the (season|tournament)|players? of the season|top (goal)?scorers|winners|award/i },
    { codigo: 'selecao-da-europa', wiki: 'en', paginas: ['UEFA Team of the Year', 'ESM Team of the Season'] },
    { codigo: 'selecao-da-premier-league', wiki: 'en', paginas: ['PFA Team of the Year', "PFA Players' Player of the Year", 'FWA Footballer of the Year', 'Premier League Player of the Season'], porAno: ['1970s', '1980s', '1990s', '2000s', '2010s', '2020s'].map((d) => `PFA Team of the Year (${d})`), ignorar: /women|second division|third|fourth|division two|division three|championship|league (one|two)|first division \(1992/i },
    { codigo: 'selecao-de-la-liga', wiki: 'en', paginas: ['La Liga Team of the Season', 'Trofeo Alfredo Di Stéfano', 'Don Balón Award', 'La Liga Awards'] },
    { codigo: 'selecao-da-serie-a', wiki: 'en', paginas: ['Serie A Team of the Year', 'Serie A Footballer of the Year', 'Serie A Awards'], ignorar: /women/i },
    { codigo: 'selecao-da-ligue-1', wiki: 'en', paginas: ['Trophées UNFP du football'], ignorar: /women|ligue 2|division 2|f[ée]min/i },
    { codigo: 'melhor-da-liga', wiki: 'en', paginas: ['Footballer of the Year (Germany)', 'Dutch Footballer of the Year', 'Primeira Liga Player of the Year', 'Footballer of the Year of Argentina'], ignorar: /women/i },
    { codigo: 'artilheiro-da-copa', wiki: 'en', paginas: ['List of FIFA World Cup top goalscorers'] },
    { codigo: 'artilheiro-da-euro', wiki: 'en', paginas: ['UEFA European Championship top goalscorers'] },
    { codigo: 'artilheiro-da-copa-america', wiki: 'en', paginas: ['List of Copa América top scorers'] },
    { codigo: 'artilheiro-da-champions', wiki: 'en', paginas: ['List of European Cup and UEFA Champions League top scorers'] },
    { codigo: 'artilheiro-da-liga-europa', wiki: 'en', paginas: ['List of UEFA Cup and Europa League top scorers', "List of UEFA Cup Winners' Cup top scorers"] },
    { codigo: 'artilheiro-da-libertadores', wiki: 'en', paginas: ['List of Copa Libertadores top scorers', 'List of Copa Sudamericana top scorers'] },
    { codigo: 'chuteira-de-ouro', wiki: 'en', paginas: ['European Golden Shoe'] },
    { codigo: 'artilheiro-de-liga', wiki: 'en', paginas: ['Pichichi Trophy', 'List of La Liga top scorers', 'Capocannoniere', 'Premier League Golden Boot', 'List of English football first tier top scorers', 'List of Bundesliga top scorers', 'List of Ligue 1 top scorers', 'List of Eredivisie top scorers', 'Bola de Prata (Portugal)', 'List of Süper Lig top scorers', 'List of Argentine Primera División top scorers', 'List of Uruguayan Primera División top scorers', 'List of Mexican league top scorers'], ignorar: /by club|multiple|by country|nationality/i },
    { codigo: 'melhor-da-america', wiki: 'en', paginas: ['South American Footballer of the Year'] },
    { codigo: 'selecao-da-america', wiki: 'pt', paginas: ['Equipe Ideal da América'] },
    // Prêmios do jornal El País, de Montevidéu: seleção da América e, em alguns anos, o melhor da Europa.
    { codigo: 'melhores-do-el-pais', wiki: 'pt', paginas: ['Melhores do Futebol (El País)'] },
    { codigo: 'melhor-da-africa', wiki: 'en', paginas: ['African Footballer of the Year', 'CAF Team of the Year'], ignorar: /women/i },
    { codigo: 'bola-de-prata', wiki: 'pt', paginas: ['Bola de Prata'], corrido: true, ignorar: /feminin/i },
    { codigo: 'craque-do-brasileirao', wiki: 'pt', paginas: ['Prêmio Craque do Brasileirão'], ignorar: /feminin|árbitr|arbitr/i },
    { codigo: 'artilheiro-do-brasileirao', wiki: 'pt', paginas: ['Lista de artilheiros do Campeonato Brasileiro de Futebol'] },
    { codigo: 'artilheiro-no-brasil', wiki: 'pt', paginas: ['Chuteira de Ouro da Revista Placar', 'Predefinição:Artilheiros da Copa do Brasil - Cronologia'], porAno: anos(2019, ano).map((a) => `Artilheiros do futebol brasileiro em ${a}`) },
  ];
}

/** Prêmios que vêm direto do Wikidata. */
export const COPA_BRASIL = 'copa-do-mundo-pelo-brasil';
export const CAMPEAO_DO_MUNDO = 'campeao-do-mundo';

/**
 * Ligas da ESPN com jogos por jogador. `calendario`: 'europa' (2003 = 2003/04) ou 'ano'. `ausencia: false`: a liga mudou de
 * calendário no período, então quem falta no elenco pode só estar na temporada vizinha.
 */
const ligas = (calendario, slugs, extra = {}) => slugs.map((slug) => ({ slug, calendario, ...extra }));
export const LIGAS_ESPN = [
  ...ligas('europa', ['eng.1', 'eng.2', 'esp.1', 'esp.2', 'ita.1', 'ita.2', 'ger.1', 'ger.2', 'fra.1', 'fra.2', 'por.1', 'ned.1', 'sco.1', 'mex.1', 'ksa.1', 'tur.1', 'bel.1', 'gre.1', 'sui.1', 'den.1', 'aus.1']),
  ...ligas('europa', ['rus.1'], { ausencia: false }),
  ...ligas('ano', ['bra.1', 'bra.2', 'usa.1', 'col.1', 'chi.1', 'par.1', 'ecu.1', 'per.1', 'ven.1', 'bol.1', 'jpn.1', 'chn.1']),
  ...ligas('ano', ['arg.1', 'arg.2', 'uru.1'], { ausencia: false }),
];

/** Torneios de seleções na ESPN: quem foi convocado para o mesmo torneio pela mesma seleção foi companheiro. */
export const TORNEIOS_ESPN = ['fifa.world', 'conmebol.america', 'uefa.euro', 'fifa.confederations', 'caf.nations', 'afc.asian.cup', 'concacaf.gold'];
