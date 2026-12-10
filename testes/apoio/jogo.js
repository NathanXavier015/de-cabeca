// testes/apoio/jogo.js — partida padrão dos testes: acerta 5 nomes e desiste aos 95 s.
import { criarPartida } from '../../js/escalacoes/partida.js';
import { clubeDeTeste } from './clube.js';

export function jogoPadrao(de = 2016, ate = 2018, chutes = ['Victor', 'Fred', 'Robinho', 'Elias', 'Cazares']) {
  const clube = clubeDeTeste(), relogio = { t: 0 };
  const p = criarPartida({ clube, de, ate, agora: () => relogio.t });
  for (const c of chutes) p.chutar(c);
  relogio.t = 95_000; p.desistir();
  return { clube, resultado: p.resultado() };
}
