// Dados do Mix de escudos para os testes de tela: um mix de 180×180 com lugares conhecidos.
import { diasEntre, somarDias } from '../../js/comum/dias.js';
import { embaralhar } from '../../js/comum/embaralho.js';
import { codificar } from '../../js/mix/grade.js';

const LADO = 180;
/** Um quadrado por peça: [valor, x0, x1, y0, y1]. O que não é peça é a base (1), com 5 pontos vazios em volta. */
const PECAS = [[2, 10, 50, 10, 50], [2, 130, 170, 10, 50], [3, 70, 110, 70, 110], [4, 70, 110, 130, 170]];

export function gradeDeTeste(pecas = PECAS, fundo = 1) {
  const v = new Uint8Array(LADO * LADO);
  for (let y = 5; y < LADO - 5; y++) v.fill(fundo, y * LADO + 5, (y + 1) * LADO - 5);
  for (const [k, x0, x1, y0, y1] of pecas) for (let y = y0; y < y1; y++) v.fill(k, y * LADO + x0, y * LADO + x1);
  return codificar(LADO, LADO, v);
}

const origem = gradeDeTeste([[1, 40, 140, 40, 140]], 0);
const time = (id, nome, pecas) => ({ id, nome, pecas, escudo: `${id}.png`, origem });
const CLUBES = [time('Q101', 'Manchester United', 'a base'), time('Q102', 'Porto', 'os dois dragões'), time('Q103', 'Real Madrid', 'a coroa'), time('Q105', 'São Paulo', 'as letras')];
const SELECOES = [time('Q201', 'Brasil', 'a base'), time('Q202', 'México', 'a águia'), time('Q203', 'Bélgica', 'a coroa'), time('Q204', 'Austrália', 'a bola')];

const PRIMEIRO = '2026-12-30';
const ULTIMO = '2027-01-06';
export const DIA_DE_SELECOES = '2027-01-03';

export function diaDeTeste(data, times) {
  const selecoes = data === DIA_DE_SELECOES;
  const n = diasEntre(PRIMEIRO, data) + 1;
  return {
    n, tipo: selecoes ? 'selecoes' : 'clubes', imagem: `${String(n).padStart(4, '0')}.webp`,
    d: embaralhar({ times: times ?? (selecoes ? SELECOES : CLUBES), grade: gradeDeTeste() }),
  };
}

export const arquivosDoMix = () => {
  const arquivos = {
    'indice.json': { primeiro: PRIMEIRO, ultimo: ULTIMO },
    'times.json': {
      clubes: [...CLUBES.map((t) => [t.id, t.nome, []]), ['Q111', 'Atlético de Madrid', ['Atleti']], ['Q112', 'Atlético-MG', ['Galo']], ['Q113', 'Benfica', []],
        ['Q114', 'Santos', []], ['Q115', 'Milan', []], ['Q116', 'Ajax', []], ['Q117', 'Boca Juniors', []]],
      selecoes: [...SELECOES.map((t) => [t.id, t.nome, []]), ['Q205', 'Argentina', []]],
    },
  };
  for (let d = PRIMEIRO; d <= ULTIMO; d = somarDias(d, 1)) arquivos[`dias/${d}.json`] = diaDeTeste(d);
  return arquivos;
};
