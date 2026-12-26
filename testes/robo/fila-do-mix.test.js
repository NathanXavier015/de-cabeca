import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINIMO, avisoDaFila, conferir } from '../../robo/conferir-fila-do-mix.js';

test('avisa com menos de 15 dias, uma vez só', () => {
  assert.equal(MINIMO, 15);
  assert.equal(avisoDaFila({ ultimo: '2027-01-25', hoje: '2027-01-10', abertos: [] }), null, '15 dias à frente');
  const a = avisoDaFila({ ultimo: '2027-01-24', hoje: '2027-01-10', abertos: [] });
  assert.equal(a.titulo, 'Mix de escudos: a fila está acabando');
  assert.match(a.corpo, /14 dias.*24 de janeiro de 2027/s);
  assert.equal(avisoDaFila({ ultimo: '2027-01-24', hoje: '2027-01-10', abertos: [a.titulo] }), null);
  assert.match(avisoDaFila({ ultimo: '2027-01-08', hoje: '2027-01-10', abertos: [] }).corpo, /acabou/);
});

test('um dia só: no singular; no próprio dia, é o último', () => {
  assert.match(avisoDaFila({ ultimo: '2027-01-11', hoje: '2027-01-10', abertos: [] }).corpo, /mais 1 dia\b/);
  assert.match(avisoDaFila({ ultimo: '2027-01-10', hoje: '2027-01-10', abertos: [] }).corpo, /hoje é o último/i);
});

const apoio = (indice, abertos = '[]') => {
  const chamadas = [];
  return {
    chamadas,
    ler: (arquivo) => {
      assert.equal(arquivo, 'dados/mix/indice.json');
      return indice;
    },
    gh: (argumentos) => { chamadas.push(argumentos); return argumentos[1] === 'list' ? abertos : ''; },
    hoje: '2027-01-10',
  };
};

test('conferir abre um aviso no GitHub quando a fila está curta', () => {
  const a = apoio('{"primeiro":"2027-01-01","ultimo":"2027-01-12"}');
  conferir(a);
  const [lista, criar] = a.chamadas;
  assert.deepEqual(lista, ['issue', 'list', '--state', 'open', '--limit', '100', '--json', 'title']);
  assert.deepEqual(criar.slice(0, 4), ['issue', 'create', '--title', 'Mix de escudos: a fila está acabando']);
  assert.equal(criar[4], '--body');
  assert.match(criar[5], /12 de janeiro de 2027/);
});

test('conferir não repete o aviso aberto, e nem pergunta quando a fila está cheia ou ainda não começou', () => {
  const repetido = apoio('{"primeiro":"2027-01-01","ultimo":"2027-01-12"}', '[{"title":"Mix de escudos: a fila está acabando"}]');
  conferir(repetido);
  assert.equal(repetido.chamadas.length, 1);
  for (const indice of ['{"primeiro":"2027-01-01","ultimo":"2027-03-01"}', null]) {
    const a = apoio(indice);
    conferir(a);
    assert.deepEqual(a.chamadas, []);
  }
});
