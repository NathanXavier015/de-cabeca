// Dados do Companheiros para os testes de tela: o desafio do exemplo da conversa com o dono, em dois dias.
import { numeroDoDia } from '../../js/companheiros/dias.js';
import { embaralhar } from '../../js/companheiros/embaralho.js';

const pista = (id, nome, nasc, idTime, time, periodo, jogos, exato = false) => ({ id, nome, nasc, idTime, time, periodo, jogos, exato });
export const desafioDeTeste = (data) => ({
  n: numeroDoDia(data), data,
  resposta: { id: 'Q1', nome: 'Casemiro', nasc: 1992 },
  pistas: [
    pista('Q5', 'Anthony Martial', 1995, 'Q101', 'Manchester United', '2022/23 e 2023/24', 24),
    pista('Q13', 'Ricardo Quaresma', 1983, 'Q102', 'Porto', '2014/15', 32),
    pista('Q6', 'Pepe', 1983, 'Q103', 'Real Madrid', '2013/14, 2015/16 e 2016/17', 38),
    pista('Q14', 'Oscar', 1991, 'Q104', 'Seleção Brasileira', '2011 a 2015', 41),
    pista('Q15', 'Cícero', 1984, 'Q105', 'São Paulo', '2011 e 2012', 53, true),
  ],
});
export const nomesDeTeste = () => ({
  jogadores: [
    ['Q1', 'Casemiro', 1992, ['Carlos Henrique Casimiro'], null],
    ['Q2', 'Bruno Fernandes', 1994, [], null],
    ['Q3', 'Luka Modrić', 1985, [], null],
    ['Q4', 'Toni Kroos', 1990, [], null],
    ['Q5', 'Anthony Martial', 1995, [], null],
    ['Q6', 'Pepe', 1983, [], null],
    ['Q7', 'James Rodríguez', 1991, [], null],
    ['Q8', 'Danilo', 1991, [], null],
    ['Q9', 'Marcelo', 1988, [], null],
    ['Q10', 'Fabinho', 1993, [], null],
    ['Q11', 'Paulinho', 1988, [], 'José Maciel'],
    ['Q12', 'Paulinho', 1988, [], 'Paulo Santos'],
    ['Q14', 'Oscar', 1991, [], 'Emboaba'],
  ],
});
export const indiceDeTeste = () => ({ primeiro: '2026-12-01', ultimo: '2027-01-06' });
// Elencos para a tela de criar: [nome, nascimento, presença, jogos, fama, apelido ou sobrenome?] (robo/companheiros/elencos.js).
const time = (nome, calendario, jogadores, torneios) => ({ nome, selecao: Boolean(torneios), calendario, ...(torneios && { torneios }), jogadores });
export const timesDeTeste = () => ({
  Q101: time('Manchester United', 'europa', {
    Q1: ['Casemiro', 1992, '2022-2023', { 2022: 28, 2023: 25 }, 2], Q2: ['Bruno Fernandes', 1994, '2019-2023', { 2022: 37, 2023: 35 }, 2],
    Q5: ['Anthony Martial', 1995, '2015-2023', { 2022: 21, 2023: 13 }, 2], Q21: ['Zidane Iqbal', 2003, '2021-2022', { 2022: 0 }, 0, null, '21Iqbal.jpg'],
  }),
  Q102: time('Porto', 'europa', {
    Q1: ['Casemiro', 1992, '2014', { 2014: 28 }, 2], Q8: ['Danilo', 1991, '2011-2014', { 2014: 29 }, 2], Q13: ['Ricardo Quaresma', 1983, '2013-2014', { 2014: 30 }, 1],
  }),
  Q103: time('Real Madrid', 'europa', {
    Q1: ['Casemiro', 1992, '2013,2015-2021', { 2013: 12, 2015: 23, 2016: 25, 2017: 30, 2018: 29, 2019: 35, 2020: 34, 2021: 32 }, 2],
    Q3: ['Luka Modrić', 1985, '2012-2021', { 2013: 34, 2015: 32, 2016: 25, 2017: 26, 2018: 34, 2019: 31, 2020: 35, 2021: 28 }, 2],
    Q4: ['Toni Kroos', 1990, '2014-2021', { 2015: 32, 2016: 29, 2017: 27, 2018: 28, 2019: 35, 2020: 28, 2021: 28 }, 2],
    Q6: ['Pepe', 1983, '2007-2016', { 2013: 30, 2015: 21, 2016: 13 }, 2], Q8: ['Danilo', 1991, '2015-2016', { 2015: 24, 2016: 17 }, 2],
  }),
  // Na seleção, os jogos são a média por ano.
  Q104: time('Seleção Brasileira', 'ano', {
    Q1: ['Casemiro', 1992, 's2011-2023:C18,C22', 6, 2], Q8: ['Danilo', 1991, 's2011-2023:C18,C22', 5, 2],
    Q14: ['Oscar', 1991, 's2011-2015:', 9, 2], Q10: ['Fabinho', 1993, 's2015-2022:C22', 4, 2],
  }, { C18: 'Copa do Mundo 2018', C22: 'Copa do Mundo 2022' }),
  Q105: time('São Paulo', 'ano', {
    Q1: ['Casemiro', 1992, '2010-2012', { 2010: 18, 2011: 21, 2012: 22 }, 2], Q15: ['Cícero', 1984, '2011-2012', { 2011: 27, 2012: 30 }, 1],
  }),
});
/** O São Paulo (Q105) fica sem imagem, para mostrar o que acontece. */
export const COM_ESCUDO = ['Q101', 'Q102', 'Q103', 'Q104'];
/** Pepe (Q6) não tem foto; a do Oscar (Q14) cita o misterioso, e a do Zidane Iqbal vem no arquivo do time. */
export const fotosDeTeste = () => ({
  Q1: '11Casemiro_2022.jpg', Q2: '22Bruno.jpg', Q5: '55Martial.jpg', Q8: '88Danilo.jpg', Q11: 'aaPaulinho_1.jpg', Q12: 'bbPaulinho_2.jpg|200',
  Q9: '99Marcelo_and_Casemiro.jpg', Q13: '13Quaresma.jpg|300', Q14: '14Oscar_and_Casemiro.jpg', Q15: '15Nao_abre.jpg',
});
export const carreirasDeTeste = () => {
  const c = {};
  for (const [id, t] of Object.entries(timesDeTeste())) for (const q of Object.keys(t.jogadores)) (c[q] ??= []).push(id);
  return c;
};
export const arquivosDeTeste = () => ({
  'carreiras.json': carreirasDeTeste(),
  ...Object.fromEntries(Object.entries(timesDeTeste()).map(([id, t]) => [`times/${id}.json`, t])),
  'escudos.json': COM_ESCUDO,
  'fotos.json': fotosDeTeste(),
  'creditos/05.json': { Q5: ['Ana Souza', 'CC BY-SA 4.0'] },
  'creditos/01.json': { Q1: [null, null] },
  'creditos/08.json': { Q8: [null, 'CC0'] },
  'indice.json': indiceDeTeste(),
  'nomes.json': nomesDeTeste(),
  ...Object.fromEntries(['2026-12-31', '2027-01-04', '2027-01-05', '2027-01-06'].map((d) => [`dias/${d}.json`, { d: embaralhar(desafioDeTeste(d)) }])),
});
