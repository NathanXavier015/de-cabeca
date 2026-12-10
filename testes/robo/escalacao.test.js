import { test } from 'node:test';
import assert from 'node:assert/strict';
import { somarMinutos, escolherTime } from '../../robo/escalacao.js';

const jog = (id, nome, pos, ent, sai, tit = true) => ({ id, nome, pos, tit, ent, sai });
const partida = (id, data, jogadores, titulares = 11) => ({ id, liga: 'bra.1', data, titulares, jogadores });
const j = (id, pos, min, tit = 10, nome = id) => ({ id, nome, pos, min, tit, jogos: tit });

test('soma só partidas com 11 titulares', () => {
  const m = somarMinutos([
    partida('1', '2024-05-01', [jog('a', 'Ana', 'G', 0, 90), jog('b', 'Bia', 'CD', 0, 60), jog('c', 'Caio', null, 60, 90, false)]),
    partida('2', '2024-05-08', [jog('a', 'Ana', 'G', 0, 90)], 12),
  ]);
  assert.deepEqual(m.get('a'), { id: 'a', nome: 'Ana', min: 90, tit: 1, jogos: 1, pos: 'GOL' });
  assert.deepEqual(m.get('b'), { id: 'b', nome: 'Bia', min: 60, tit: 1, jogos: 1, pos: 'DEF' });
  assert.deepEqual(m.get('c'), { id: 'c', nome: 'Caio', min: 30, tit: 0, jogos: 1, pos: 'MEI' });
});

test('posição mais frequente; empate fica com a mais recente', () => {
  const m = somarMinutos([
    partida('1', '2024-05-01', [jog('x', 'X', 'LB', 0, 90), jog('y', 'Y', 'LB', 0, 90)]),
    partida('2', '2024-05-08', [jog('x', 'X', 'CM', 0, 90), jog('y', 'Y', 'LB', 0, 90)]),
    partida('3', '2024-04-20', [jog('y', 'Y', 'CM', 0, 90)]),
  ]);
  assert.equal(m.get('x').pos, 'MEI');
  assert.equal(m.get('y').pos, 'DEF');
});

test('goleiro com mais minutos + 10 de linha, em ordem GOL DEF MEI ATA por minutos', () => {
  const time = escolherTime([j('g2', 'GOL', 800), j('g1', 'GOL', 900), j('d1', 'DEF', 1000), j('d2', 'DEF', 990), j('m1', 'MEI', 980),
    j('a1', 'ATA', 970), j('d3', 'DEF', 960), j('m2', 'MEI', 950), j('m3', 'MEI', 940), j('a2', 'ATA', 930), j('d4', 'DEF', 920),
    j('m4', 'MEI', 910), j('a3', 'ATA', 905), j('x', 'MEI', 100)]);
  assert.deepEqual(time.map((v) => v.id), ['g1', 'd1', 'd2', 'd3', 'd4', 'm1', 'm2', 'm3', 'm4', 'a1', 'a2']);
  assert.deepEqual(time[0], { id: 'g1', pos: 'GOL', min: 900, tit: 10, jogos: 10 });
});

test('desempate: mais jogos como titular, depois nome', () => {
  const nove = ['d1', 'd2', 'd3', 'd4', 'm1', 'm2', 'm3', 'a1', 'a2'].map((id, i) => j(id, id[0] === 'd' ? 'DEF' : id[0] === 'm' ? 'MEI' : 'ATA', 2000 - i));
  const ids = (t) => t.map((v) => v.id);
  assert.ok(ids(escolherTime([j('g', 'GOL', 900), ...nove, j('p', 'MEI', 500, 6, 'Pedro'), j('q', 'MEI', 500, 5, 'Ana')])).includes('p'));
  assert.ok(ids(escolherTime([j('g', 'GOL', 900), ...nove, j('r', 'MEI', 500, 5, 'Bruno'), j('s', 'MEI', 500, 5, 'Álvaro')])).includes('s'));
});

test('sem goleiro ou com menos de 10 de linha: null', () => {
  const linha = Array.from({ length: 10 }, (_, i) => j(`l${i}`, 'MEI', 1000 - i));
  assert.equal(escolherTime(linha), null);
  assert.equal(escolherTime([j('g', 'GOL', 900), ...linha.slice(0, 9)]), null);
});

test('nome vazio de partida posterior não apaga o nome anterior', () => {
  const j = (nome) => [{ id: '9', nome, pos: 'CM', tit: true, ent: 0, sai: 90 }];
  const m = somarMinutos([
    { id: 'a', data: '2014-05-01', titulares: 11, jogadores: j('Fulano') },
    { id: 'b', data: '2014-06-01', titulares: 11, jogadores: j('') },
  ]);
  assert.equal(m.get('9').nome, 'Fulano');
  assert.equal(somarMinutos([{ id: 'c', data: '2014-05-01', titulares: 11, jogadores: j('') }]).get('9').nome, '');
});
