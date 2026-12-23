import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noitesAte, enderecoDaNoite, somarNoite, acrescentar, ordenar, leituraVazia } from '../../../robo/carreiras/leitura.js';

test('3 noites por ano desde 2016, só as que já passaram', () => {
  const n = noitesAte('2017-08-10');
  assert.deepEqual(n, ['20160309-02', '20160726-01', '20161112-02', '20170309-02', '20170726-01']);
  assert.equal(noitesAte('2017-07-27').at(-1), '20170309-02', 'a Wikimedia leva uns dias para publicar');
  assert.equal(enderecoDaNoite('20160309-02'), 'https://dumps.wikimedia.org/other/pageviews/2016/2016-03/pageviews-20160309-020000.gz');
});
test('pt e pt.m somam, outros projetos não; título antigo conta para o jogador', async () => {
  const linhas = ['en Ronaldinho 90 0', 'pt Ronaldinho_Ga%C3%BAcho 4 0', 'pt.m Ronaldinho_Gaúcho 29 0', 'pt.m Ronaldinho 2 0', 'pt.b Ronaldinho_Gaúcho 50 0', 'pt Outro 7 0', 'pt.m %E0%A4%A 3 0', 'lixo'];
  const ids = new Map([['Ronaldinho Gaúcho', 'Q1'], ['Ronaldinho', 'Q1']]);
  assert.deepEqual([...await somarNoite(linhas, ids)], [['Q1', 35]]);
});
test('pico isolado perde para leitura constante', () => {
  const l = leituraVazia();
  for (let k = 0; k < 10; k++) acrescentar(l, `n${k}`, new Map([['Constante', 20], ...(k === 3 ? [['Pico', 5000]] : [])]));
  assert.deepEqual(ordenar(l).geral, ['Constante', 'Pico']);
});
test('recente olha só as 6 últimas noites', () => {
  const l = leituraVazia();
  for (let k = 0; k < 20; k++) acrescentar(l, `n${k}`, new Map([['Antigo', k < 14 ? 40 : 1], ['Novo', k >= 14 ? 40 : 0]].filter(([, v]) => v)));
  assert.deepEqual(ordenar(l), { geral: ['Antigo', 'Novo'], recente: ['Novo', 'Antigo'] });
  assert.deepEqual(l.jogadores.Novo.slice(1), [40, 40, 40, 40, 40, 40]);
});
test('noite já somada não soma de novo', () => {
  const l = leituraVazia();
  acrescentar(l, 'n1', new Map([['Q1', 5]]));
  const antes = structuredClone(l);
  acrescentar(l, 'n1', new Map([['Q1', 5]]));
  assert.deepEqual(l, antes);
});
test('empate se resolve pelo id, para a ordem não mudar sozinha', () => {
  const l = leituraVazia();
  acrescentar(l, 'n1', new Map([['Q2', 5], ['Q1', 5]]));
  assert.deepEqual(ordenar(l).geral, ['Q1', 'Q2']);
});
