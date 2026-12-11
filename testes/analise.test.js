import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analisar } from '../js/escalacoes/analise.js';
import { jogoPadrao } from './apoio/jogo.js';

test('análise da partida padrão', () => {
  const { clube, resultado } = jogoPadrao();
  const a = analisar(resultado, clube);
  assert.deepEqual([a.acertos, a.total, a.percentual, a.tempoMs], [12, 33, 36, 95000]);
  assert.deepEqual(a.porTemporada, [{ ano: 2016, acertos: 4, total: 11 }, { ano: 2017, acertos: 5, total: 11 }, { ano: 2018, acertos: 3, total: 11 }]);
  assert.deepEqual(a.maisLembrada, { ano: 2017, acertos: 5 });
  assert.deepEqual(a.maisEsquecida, { ano: 2018, acertos: 3 });
  assert.deepEqual(a.porPosicao, { GOL: { acertos: 3, total: 3 }, DEF: { acertos: 0, total: 12 }, MEI: { acertos: 5, total: 10 }, ATA: { acertos: 4, total: 8 } });
  assert.deepEqual(a.maisPresente, { id: '101', temporadas: 3, min: 16800, acertou: true });
  assert.deepEqual(a.esquecidoDePeso, { id: '103', temporadas: 3, min: 13500 });
  assert.deepEqual(a.esquecidos, [
    { id: '103', min: 13500, anos: [2016, 2017, 2018] }, { id: '105', min: 11900, anos: [2016, 2017, 2018] },
    { id: '106', min: 8000, anos: [2016, 2017] }, { id: '102', min: 7900, anos: [2016, 2017] },
    { id: '114', min: 7700, anos: [2017, 2018] }, { id: '119', min: 4300, anos: [2018] }]);
  assert.deepEqual(a.curiosidades, { maiorSequencia: { id: '101', de: 2016, ate: 2018, n: 3 }, maisMinutosNumAno: { id: '101', ano: 2018, min: 5800 },
    maiorReformulacao: { ano: 2018, novos: 5 }, soUmaTemporada: 9, elenco: 19 });
});
test('uma temporada só e tudo acertado', () => {
  const nomes = ['Victor', 'Leonardo Silva', 'Emerson', 'Iago Maidana', 'Fábio Santos', 'Elias', 'Cazares', 'Adilson', 'Luan', 'Ricardo Oliveira', 'Otero'];
  const { clube, resultado } = jogoPadrao(2018, 2018, nomes);
  const a = analisar(resultado, clube);
  assert.deepEqual([a.maisLembrada, a.maisEsquecida, a.esquecidoDePeso, a.esquecidos, a.curiosidades.maiorReformulacao], [null, null, null, [], null]);
});
test('melhor e pior temporada iguais: nem mais lembrada nem mais esquecida', () => {
  const nada = jogoPadrao(2016, 2018, []);               // 0 de 11 em todas
  const a0 = analisar(nada.resultado, nada.clube);
  assert.deepEqual([a0.maisLembrada, a0.maisEsquecida], [null, null]);
  const { clube, resultado } = jogoPadrao();
  for (const t of resultado.temporadas) t.vagas.forEach((v, i) => { v.acertou = i < 4; }); // 4 de 11 em todas
  const a4 = analisar(resultado, clube);
  assert.deepEqual([a4.maisLembrada, a4.maisEsquecida], [null, null]);
  resultado.temporadas[2].vagas[5].acertou = true;        // agora 2018 é a melhor
  const a5 = analisar(resultado, clube);
  assert.deepEqual([a5.maisLembrada, a5.maisEsquecida], [{ ano: 2018, acertos: 5 }, { ano: 2017, acertos: 4 }]);
});
