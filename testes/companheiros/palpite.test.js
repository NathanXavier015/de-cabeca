import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abertasNoLance, criarAvaliador, cruzar, fraseDoPalpite, notaDe, resumoDaNota } from '../../js/companheiros/palpite.js';
import { carreirasDeTeste, timesDeTeste } from '../apoio/companheiros.js';

const j = (presenca, jogos = {}, fama = 1) => ['Nome', 1980, presenca, jogos, fama];
const clube = (jogadores, o = {}) => ({ id: 'T', nome: 'Clube', selecao: false, calendario: 'ano', jogadores, ...o });
const selecao = (jogadores) => ({ ...clube(jogadores), selecao: true, torneios: {} });
const v = (a, b, o) => cruzar('A', 'B', [clube({ A: a, B: b }, o)]).v;

test('jogou junto, talvez ou nunca', () => {
  assert.equal(v(j('2010-2012', { 2010: 30, 2011: 30, 2012: 30 }), j('2012-2014', { 2012: 30 })), 'sim');
  assert.equal(v(j('2010-2011'), j('2012-2014')), 'nao', 'mesmo clube, épocas diferentes');
  assert.equal(cruzar('A', 'B', []).v, 'nao', 'nenhum time em comum');
  assert.equal(v(j('2010*'), j('2010*')), 'talvez', 'cada um em parte da temporada');
  assert.equal(v(j('2010', { 2010: 'f' }), j('2010', { 2010: 'f0' })), 'talvez', 'no elenco, mas nunca na mesma partida');
  assert.equal(v(j('2010', {}, 5), j('2010', {}, 5)), 'talvez', 'dois goleiros: do mesmo elenco, nunca em campo ao mesmo tempo');
  assert.equal(v(j('2010'), j('2010'), { separados: ['B|A'] }), 'nao', 'dupla separada à mão');
});
test('na seleção, poucos anos em comum são dúvida', () => {
  const s = (a, b) => cruzar('A', 'B', [selecao({ A: j(a, 5), B: j(b, 5) })]).v;
  assert.equal(s('s2005-2012:', 's2010-2014:'), 'sim');
  assert.equal(s('s2005-2010:', 's2010-2014:'), 'talvez');
  assert.equal(s('s2005-2009:', 's2010-2014:'), 'nao');
  assert.equal(s('s:', 's2010-2014:'), 'talvez', 'sem os anos, não dá para negar');
});
test('vale o time que confirma, com o nome dele; time sem os dois não conta', () => {
  const times = [clube({ A: j('2010') }), clube({ A: j('2010*'), B: j('2010*') }), { ...clube({ A: j('2015', { 2015: 20 }), B: j('2015', { 2015: 20 }) }), id: 'T2', nome: 'Outro' }];
  assert.deepEqual(cruzar('A', 'B', times), { v: 'sim', idTime: 'T2', time: 'Outro' });
  assert.deepEqual(cruzar('A', 'B', times.slice(0, 2)), { v: 'talvez' });
});
test('pistas abertas em cada lance', () => {
  assert.deepEqual([0, 1, 4, 5].map((k) => abertasNoLance(k, 5, 'uma')), [1, 2, 5, 5]);
  assert.equal(abertasNoLance(0, 4, 'todas'), 4);
});

const m = (texto) => [...texto].map((c) => ({ v: { s: 'sim', n: 'nao', '?': 'talvez' }[c] }));
test('nota e resumo do palpite', () => {
  const notas = { s: ['bom', 'Bom palpite'], ss: ['bom', 'Bom palpite'], 's?': ['bom', 'Bom palpite'], sn: ['parte', 'Bate com 1 de 2'], '?n': ['parte', 'Talvez bata com 1 de 2'],
    n: ['nada', 'Nunca jogou com ele'], nnn: ['nada', 'Nunca jogou com nenhum deles'], '?': ['talvez', 'Talvez tenha jogado com ele'], '??': ['talvez', 'Talvez tenha jogado com eles'] };
  for (const [marcas, esperado] of Object.entries(notas)) assert.deepEqual([notaDe(m(marcas)), resumoDaNota(m(marcas))], esperado, marcas);
  assert.deepEqual([notaDe(null), resumoDaNota(null)], [null, '']);
});
test('frase depois do chute', () => {
  const frase = (marcas, pistas = ['Bernard', 'D’Alessandro', 'Cássio', 'Neymar'].slice(0, marcas.length)) => fraseDoPalpite('Réver', pistas, m(marcas));
  assert.equal(frase('s'), 'Bom palpite! Réver jogou com Bernard, mas não é ele.');
  assert.equal(frase('ss'), 'Bom palpite! Réver jogou com Bernard e D’Alessandro, mas não é ele.');
  assert.equal(frase('ssss'), 'Bom palpite! Réver jogou com todos eles, mas não é ele.');
  assert.equal(frase('s?'), 'Bom palpite! Réver jogou com Bernard, mas não é ele.');
  assert.equal(frase('n'), 'Réver não é ele: nunca jogou com Bernard.');
  assert.equal(frase('nn'), 'Réver não é ele: nunca jogou com Bernard nem com D’Alessandro.');
  assert.equal(frase('nnn'), 'Réver não é ele: nunca jogou com nenhum deles.');
  assert.equal(frase('ssn'), 'Réver não é ele: jogou com Bernard e D’Alessandro, mas nunca com Cássio.');
  assert.equal(frase('snns'), 'Réver não é ele: bate com 2 das 4 pistas.');
  assert.equal(frase('?n'), 'Réver não é ele: nunca jogou com D’Alessandro.');
  assert.equal(frase('?'), 'Réver não é ele, mas talvez tenha jogado com Bernard.');
  assert.equal(frase('??'), 'Réver não é ele, mas talvez tenha jogado com eles.');
  assert.equal(fraseDoPalpite('Réver', ['Bernard'], null), 'Réver não é ele.', 'sem os dados');
});

function rede(o = {}) {
  const pedidos = [];
  const avaliar = criarAvaliador({
    carreiras: async () => { pedidos.push('carreiras'); if (o.cai?.()) throw new Error('caiu'); return carreirasDeTeste(); },
    times: async (ids) => { pedidos.push(...ids); return new Map(ids.map((id) => [id, timesDeTeste()[id]])); },
  });
  return { avaliar, pedidos };
}
test('avalia com os times em comum, sem baixar nada duas vezes', async () => {
  const { avaliar, pedidos } = rede();
  const pistas = [{ id: 'Q5' }, { id: 'Q13' }, { id: 'Q6' }];
  assert.deepEqual(await avaliar('Q8', pistas), [{ v: 'nao' }, { v: 'sim', idTime: 'Q102', time: 'Porto' }, { v: 'sim', idTime: 'Q103', time: 'Real Madrid' }]);
  assert.deepEqual(pedidos, ['carreiras', 'Q102', 'Q103'], 'a seleção do Danilo não é a das pistas');
  await avaliar('Q8', pistas);
  assert.equal(pedidos.length, 3);
});
test('pista fora da lista de carreiras: olha todos os times do chute', async () => {
  const { avaliar, pedidos } = rede();
  assert.deepEqual(await avaliar('Q1', [{ id: 'Q999' }]), [{ v: 'nao' }]);
  assert.deepEqual(pedidos, ['carreiras', 'Q101', 'Q102', 'Q103', 'Q104', 'Q105']);
});
test('rede caída: null, e na próxima tenta de novo', async () => {
  let cai = true;
  const { avaliar } = rede({ cai: () => cai });
  assert.equal(await avaliar('Q2', [{ id: 'Q5' }]), null);
  cai = false;
  assert.equal((await avaliar('Q2', [{ id: 'Q5' }]))[0].v, 'sim');
});
