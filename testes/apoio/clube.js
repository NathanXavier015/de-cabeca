// testes/apoio/clube.js — clube pequeno e fixo para os testes do site (3 temporadas, 19 jogadores).
const v = (id, pos, min) => ({ id, pos, min, tit: Math.floor(min / 90), jogos: Math.floor(min / 90) + 2 });
const comp = (liga, nome, jogos) => ({ liga, nome, jogos, usados: jogos });
const NOMES = { '101': 'Victor', '102': 'Marcos Rocha', '103': 'Leonardo Silva', '104': 'Erazo', '105': 'Fábio Santos', '106': 'Rafael Carioca',
  '107': 'Júnior Urso', '108': 'Cazares', '109': 'Robinho', '110': 'Fred', '111': 'Lucas Pratto', '112': 'Gabriel', '113': 'Elias', '114': 'Otero',
  '115': 'Emerson', '116': 'Iago Maidana', '117': 'Adilson', '118': 'Luan', '119': 'Ricardo Oliveira' };
const OUTROS = { '109': ['Robson de Souza'], '110': ['Frederico Chaves Guedes'] };

export function clubeDeTeste() {
  return {
    sigla: 'CAM', nome: 'Atlético-MG', ano_confiavel: 2017, nota: null,
    temporadas: [
      { ano: 2016, competicoes: [comp('bra.1', 'Brasileirão', 37), comp('bra.copa_do_brazil', 'Copa do Brasil', 8), comp('conmebol.libertadores', 'Libertadores', 10)],
        avisos: [{ tipo: 'sem-estadual', texto: 'Sem o Mineiro: a fonte não tem os jogos do estadual deste ano.' }],
        time: [v('101', 'GOL', 5400), v('103', 'DEF', 4500), v('105', 'DEF', 4300), v('102', 'DEF', 4200), v('104', 'DEF', 3900),
          v('106', 'MEI', 4100), v('108', 'MEI', 3800), v('107', 'MEI', 3600), v('110', 'ATA', 4600), v('109', 'ATA', 4400), v('111', 'ATA', 4000)] },
      { ano: 2017, competicoes: [comp('bra.1', 'Brasileirão', 38), comp('bra.camp.mineiro', 'Mineiro', 12), comp('conmebol.libertadores', 'Libertadores', 8)], avisos: [],
        time: [v('101', 'GOL', 5600), v('103', 'DEF', 4800), v('105', 'DEF', 4000), v('102', 'DEF', 3700), v('112', 'DEF', 3500),
          v('113', 'MEI', 4700), v('108', 'MEI', 4100), v('106', 'MEI', 3900), v('110', 'ATA', 4300), v('109', 'ATA', 3800), v('114', 'ATA', 3600)] },
      { ano: 2018, competicoes: [comp('bra.1', 'Brasileirão', 38), comp('bra.camp.mineiro', 'Mineiro', 11), comp('conmebol.sudamericana', 'Sul-Americana', 4)], avisos: [],
        time: [v('101', 'GOL', 5800), v('103', 'DEF', 4200), v('115', 'DEF', 3900), v('116', 'DEF', 3700), v('105', 'DEF', 3600),
          v('113', 'MEI', 4500), v('108', 'MEI', 4400), v('117', 'MEI', 4000), v('118', 'MEI', 3800), v('119', 'ATA', 4300), v('114', 'ATA', 4100)] },
    ],
    jogadores: Object.fromEntries(Object.entries(NOMES).map(([id, nome]) => [id, { nome, outros: OUTROS[id] ?? [] }])),
  };
}
export const indiceDeTeste = () => ({ atualizado_em: '2026-12-15', clubes: { CAM: { anos: [2016, 2017, 2018], ano_confiavel: 2017 } } });
