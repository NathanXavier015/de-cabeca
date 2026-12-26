import test from 'node:test';
import assert from 'node:assert/strict';
import { montarDia, planejar } from '../../../ferramentas/mix/publicar.mjs';
import { desembaralhar } from '../../../js/comum/embaralho.js';

test('dia que já chegou não muda sem --corrigir', () => {
  const o = { calendario: [['2027-01-09', '001'], ['2027-01-10', '014'], ['2027-01-11', '002']], publicados: { '2027-01-09': '001', '2027-01-10': '013' }, hoje: '2027-01-10' };
  assert.deepEqual(planejar(o), { gravar: ['2027-01-11'], recusados: ['2027-01-10'] });
  assert.deepEqual(planejar({ ...o, corrigir: '2027-01-10' }), { gravar: ['2027-01-10', '2027-01-11'], recusados: [] });
  assert.deepEqual(planejar({ ...o, corrigir: '2027-01-09' }).gravar, ['2027-01-09', '2027-01-11'], 'corrigir também serve para a mesma receita, que mudou por dentro');
});

test('dia que saiu do calendário depois de chegar é recusado; se ainda não chegou, some', () => {
  const o = { calendario: [['2027-01-09', '001']], publicados: { '2027-01-09': '001', '2027-01-10': '002', '2027-01-11': '003' }, hoje: '2027-01-10' };
  assert.deepEqual(planejar(o).recusados, ['2027-01-10']);
});

test('calendário com buraco, data repetida ou receita repetida é recusado', () => {
  const plano = (...calendario) => () => planejar({ calendario, publicados: {}, hoje: '2027-01-01' });
  assert.throws(plano(['2027-01-09', '001'], ['2027-01-11', '002']), /falta 2027-01-10/);
  assert.throws(plano(['2027-01-09', '001'], ['2027-01-09', '002']), /data repetida: 2027-01-09/);
  assert.throws(plano(['2027-01-09', '014'], ['2027-01-10', '014']), /receita repetida: 014/);
  assert.throws(plano(['2027-01-10', '014'], ['2027-01-09', '013']), /fora de ordem: 2027-01-09/);
});

test('o começo da fila não muda depois de publicado: mudaria o número de todos os dias', () => {
  assert.throws(() => planejar({ calendario: [['2027-01-10', '002']], publicados: { '2027-01-09': '001', '2027-01-10': '002' }, hoje: '2027-01-10' }), /começo/);
});

test('o arquivo do dia: número, imagem e gabarito embaralhado', () => {
  const gabarito = { times: [{ id: 'Q1' }], grade: { l: 1, a: 1, r: 'AQE=' } };
  const dia = montarDia({ data: '2027-01-20', primeiro: '2027-01-09', receita: '014', tipo: 'clubes', gabarito });
  assert.deepEqual({ ...dia, d: undefined }, { n: 12, tipo: 'clubes', receita: '014', imagem: '0012.webp', d: undefined });
  assert.deepEqual(desembaralhar(dia.d), gabarito);
  assert.ok(!JSON.stringify(dia).includes('Q1'));
});
