import test from 'node:test';
import assert from 'node:assert/strict';
import { enderecoDoEscudo } from '../../../ferramentas/mix/escudos.mjs';

const times = { Q1: { nome: 'Um', espn: '360' }, Q2: { nome: 'Dois' }, Q3: { nome: 'Seleção Três', selecao: true, espn: '207' } };
const fontes = [['Q2', 'sportsdb', 'abc123.png', 'Dois'], ['Q1-2', 'espn', '999', 'Um, escudo novo'], ['Q3', 'dono', '', 'Três']];
const endereco = (arquivo) => enderecoDoEscudo(arquivo, { times, fontes });

test('de onde vem cada escudo', () => {
  assert.equal(endereco('Q1'), 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png');
  assert.equal(endereco('Q1-2'), 'https://a.espncdn.com/i/teamlogos/soccer/500/999.png');
  assert.equal(endereco('Q2'), 'https://r2.thesportsdb.com/images/media/team/badge/abc123.png');
});

test('sem linha própria, vale a fonte do escudo pequeno do site, no tamanho grande', () => {
  const pequenos = [['Q1', 'espn', '777', 'Um'], ['Q4', 'commons', 'Escudo do Quatro.svg', 'Quatro'], ['Q5', 'nenhum', '', 'Cinco']];
  const de = (arquivo) => enderecoDoEscudo(arquivo, { times, fontes, pequenos });
  assert.equal(de('Q1'), 'https://a.espncdn.com/i/teamlogos/soccer/500/777.png', 'o código da base estava errado');
  assert.equal(de('Q4'), 'https://commons.wikimedia.org/wiki/Special:FilePath/Escudo%20do%20Quatro.svg?width=500');
  assert.equal(de('Q2'), 'https://r2.thesportsdb.com/images/media/team/badge/abc123.png');
  assert.throws(() => de('Q5'), /Q5: falta a fonte/);
});

test('sem fonte, o motivo', () => {
  assert.throws(() => endereco('Q3'), /Q3: o arquivo é do dono/);
  assert.throws(() => enderecoDoEscudo('Q3', { times, fontes: [] }), /Q3: falta a fonte/, 'na ESPN, o código da seleção leva à bandeira, não ao escudo');
  assert.throws(() => endereco('Q2-2'), /Q2-2: falta a fonte/, 'o escudo novo não herda a fonte do antigo');
  assert.throws(() => enderecoDoEscudo('Q2', { times, fontes: [['Q2', 'comons', 'x', '']] }), /fonte desconhecida: comons/);
});
