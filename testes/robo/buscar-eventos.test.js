import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diasEntre, eventosDoClube, formatarLinhas } from '../../ferramentas/buscar-eventos.mjs';

const ev = (id, date, times, completed = true) => ({ id, date, competitions: [{ status: { type: { completed } }, competitors: times.map((t) => ({ team: { id: t, displayName: 'Botafogo' } })) }] });

test('filtra pelo id ESPN do time, não pelo nome', () => {
  const placar = { events: [ev('1', '2015-05-10T00:00Z', ['15424', '6086']), ev('2', '2015-05-09T19:30Z', ['6154', '9967']), ev('3', '2015-05-11T00:00Z', ['6086', '1'], false)] };
  assert.deepEqual(eventosDoClube(placar, '6086'), [
    { id: '1', data: '2015-05-10', concluido: true },
    { id: '3', data: '2015-05-11', concluido: false },
  ]);
  assert.deepEqual(eventosDoClube({}, '6086'), []);
});
test('formata linhas CSV e lista os dias', () => {
  assert.deepEqual(formatarLinhas('BOT', 'bra.2', [{ id: '1', data: '2015-05-10' }]), ['BOT;2015;bra.2;1;2015-05-10']);
  assert.deepEqual(diasEntre('2015-02-27', '2015-03-02'), ['2015-02-27', '2015-02-28', '2015-03-01', '2015-03-02']);
});
