import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textoDoAviso, contarNomes, atalhosDoPeriodo } from '../js/escalacoes/ui-escolha.js';
import { clubeDeTeste } from './apoio/clube.js';

const clube = clubeDeTeste();
const FIM = 'o time pode não ser exatamente o dos 11 que mais jogaram.';

test('aviso de lacunas no plural e no singular', () => {
  assert.equal(textoDoAviso(clube, 2017, [2016, 2017, 2018]),
    `Antes de 2017, os dados do Atlético-MG têm lacunas. Das 3 temporadas escolhidas, 1 tem dados parciais: nela, ${FIM}`);
  assert.equal(textoDoAviso(clube, 2017, [2016]),
    `Antes de 2017, os dados do Atlético-MG têm lacunas. A temporada escolhida tem dados parciais: nela, ${FIM}`);
  const doisParciais = { ...clube, temporadas: clube.temporadas.map((t) => ({ ...t, avisos: [{ tipo: 'sem-estadual', texto: 'x' }] })) };
  assert.equal(textoDoAviso(doisParciais, 2018, [2016, 2017, 2018]),
    `Antes de 2018, os dados do Atlético-MG têm lacunas. Das 3 temporadas escolhidas, 2 têm dados parciais: nelas, ${FIM}`);
  assert.equal(textoDoAviso(clube, 2017, [2017, 2018]), null);
});

test('nomes distintos nos times das temporadas escolhidas', () => {
  assert.equal(contarNomes(clube, [2017, 2018]), 16);
  assert.equal(contarNomes(clube, [2016]), 11);
});

test('atalhos de período', () => {
  assert.deepEqual(atalhosDoPeriodo([2010, 2011, 2012, 2013, 2014, 2015, 2016], 2012), [
    { rotulo: 'Mais confiável · 2012–2016', de: 2012, ate: 2016 },
    { rotulo: 'Tudo · 2010–2016', de: 2010, ate: 2016 },
    { rotulo: 'Últimos 5 anos', de: 2012, ate: 2016 },
  ]);
  assert.deepEqual(atalhosDoPeriodo([2016, 2017, 2018], 2017).map((a) => [a.de, a.ate]), [[2017, 2018], [2016, 2018], [2016, 2018]]);
});

test('o preload da página só conhece as siglas de TIMES (clubes e campeões)', async () => {
  const { readFile } = await import('node:fs/promises');
  const { TIMES } = await import('../js/config.js');
  const html = await readFile(new URL('../escalacoes/index.html', import.meta.url), 'utf8');
  const lista = /var SIGLAS = \[([^\]]*)\]/.exec(html)[1].match(/[A-Z]{3}/g);
  assert.deepEqual(lista, TIMES.map((c) => c.sigla));
});

test('aviso de lacunas no time dos campeões: "dos Campeões brasileiros"', async () => {
  const { clubeDeTeste } = await import('./apoio/clube.js');
  const clube = { ...clubeDeTeste(), sigla: 'CBR', nome: 'Campeões brasileiros' };
  assert.match(textoDoAviso(clube, 2017, [2016, 2017]), /^Antes de 2017, os dados dos Campeões brasileiros têm lacunas\./);
});
