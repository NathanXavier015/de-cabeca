import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisoDaFila, avisoDasLigas, conferir } from '../../robo/avisos-do-mix.js';

test('a fila avisa com menos de 15 dias à frente', () => {
  assert.equal(avisoDaFila('2027-01-25', '2027-01-10'), null, '15 dias à frente');
  const a = avisoDaFila('2027-01-24', '2027-01-10');
  assert.equal(a.titulo, 'Mix de escudos: a fila acaba em 24 de janeiro de 2027');
  assert.match(a.corpo, /mais 14 dias/);
  assert.match(avisoDaFila('2027-01-11', '2027-01-10').corpo, /mais 1 dia\b/);
  assert.match(avisoDaFila('2027-01-10', '2027-01-10').corpo, /hoje é o último/i);
});
test('fila que já acabou é outro aviso', () => {
  const a = avisoDaFila('2027-01-08', '2027-01-10');
  assert.equal(a.titulo, 'Mix de escudos: a fila acabou em 8 de janeiro de 2027');
  assert.match(a.corpo, /não abre/);
});

test('as ligas avisam em janeiro e em agosto, a partir do dia 10', () => {
  assert.equal(avisoDasLigas('2027-01-10').titulo, 'Mix de escudos: atualizar as ligas (janeiro de 2027)');
  assert.equal(avisoDasLigas('2027-08-31').titulo, 'Mix de escudos: atualizar as ligas (agosto de 2027)');
  for (const dia of ['2027-01-09', '2027-02-10', '2027-07-31', '2027-08-09', '2027-12-26']) assert.equal(avisoDasLigas(dia), null, dia);
});

const apoio = ({ ultimo, hoje, titulos = [] }) => {
  const chamadas = [];
  return {
    chamadas, hoje, dono: 'fulano',
    ler: (arquivo) => {
      assert.equal(arquivo, 'dados/mix/indice.json');
      return ultimo ? JSON.stringify({ primeiro: '2026-12-20', ultimo }) : null;
    },
    gh: (argumentos) => { chamadas.push(argumentos); return argumentos[1] === 'list' ? JSON.stringify(titulos.map((title) => ({ title }))) : ''; },
  };
};
const criados = ({ chamadas }) => chamadas.filter(([, acao]) => acao === 'create').map((c) => c[c.indexOf('--title') + 1]);

test('conferir abre os avisos no nome do dono, que recebe o e-mail', () => {
  const a = apoio({ ultimo: '2027-01-12', hoje: '2027-01-10' });
  conferir(a);
  assert.deepEqual(a.chamadas[0], ['issue', 'list', '--state', 'all', '--limit', '100', '--json', 'title']);
  assert.deepEqual(a.chamadas[1].slice(0, 6), ['issue', 'create', '--assignee', 'fulano', '--title', 'Mix de escudos: a fila acaba em 12 de janeiro de 2027']);
  assert.equal(criados(a)[1], 'Mix de escudos: atualizar as ligas (janeiro de 2027)');
});
test('conferir roda todo dia e não repete aviso, nem o que o dono já fechou', () => {
  const a = apoio({ ultimo: '2027-01-24', hoje: '2027-01-11', titulos: ['Mix de escudos: a fila acaba em 24 de janeiro de 2027'] });
  conferir(a);
  assert.deepEqual(criados(a), ['Mix de escudos: atualizar as ligas (janeiro de 2027)']);
});
test('sem nada a avisar, nem pergunta ao GitHub', () => {
  for (const ultimo of ['2027-04-30', null]) {
    const a = apoio({ ultimo, hoje: '2027-03-01' });
    conferir(a);
    assert.deepEqual(a.chamadas, []);
  }
});
