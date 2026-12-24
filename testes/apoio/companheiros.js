// Dados do Companheiros para os testes de tela: o desafio do exemplo da conversa com o dono, em dois dias.
import { numeroDoDia } from '../../js/companheiros/dias.js';
import { embaralhar } from '../../js/companheiros/embaralho.js';

const pista = (id, nome, nasc, time, periodo, jogos, exato = false) => ({ id, nome, nasc, idTime: `T-${id}`, time, periodo, jogos, exato });
export const desafioDeTeste = (data) => ({
  n: numeroDoDia(data), data,
  resposta: { id: 'CAS', nome: 'Casemiro', nasc: 1992 },
  pistas: [
    pista('MAR', 'Anthony Martial', 1995, 'Manchester United', '2022/23 e 2023/24', 24),
    pista('QUA', 'Ricardo Quaresma', 1983, 'Porto', '2014/15', 32),
    pista('PEP', 'Pepe', 1983, 'Real Madrid', '2013/14, 2015/16 e 2016/17', 38),
    pista('OSC', 'Oscar', 1991, 'Seleção Brasileira', '2011 a 2015', 41),
    pista('CIC', 'Cícero', 1984, 'São Paulo', '2011 e 2012', 53, true),
  ],
});
export const nomesDeTeste = () => ({
  jogadores: [
    ['CAS', 'Casemiro', 1992, ['Carlos Henrique Casimiro'], null],
    ['BRU', 'Bruno Fernandes', 1994, [], null],
    ['MOD', 'Luka Modrić', 1985, [], null],
    ['KRO', 'Toni Kroos', 1990, [], null],
    ['MAR', 'Anthony Martial', 1995, [], null],
    ['PEP', 'Pepe', 1983, [], null],
    ['JAM', 'James Rodríguez', 1991, [], null],
    ['DAN', 'Danilo', 1991, [], null],
    ['MRC', 'Marcelo', 1988, [], null],
    ['FAB', 'Fabinho', 1993, [], null],
    ['PA1', 'Paulinho', 1988, [], 'José Paulo Bezerra Maciel Júnior'],
    ['PA2', 'Paulinho', 1988, [], 'Paulo Luiz Beraldo Santos'],
  ],
});
export const indiceDeTeste = () => ({ primeiro: '2026-12-01', ultimo: '2027-01-06' });
export const arquivosDeTeste = () => ({
  'indice.json': indiceDeTeste(),
  'nomes.json': nomesDeTeste(),
  ...Object.fromEntries(['2026-12-31', '2027-01-04', '2027-01-05', '2027-01-06'].map((d) => [`dias/${d}.json`, { d: embaralhar(desafioDeTeste(d)) }])),
});
