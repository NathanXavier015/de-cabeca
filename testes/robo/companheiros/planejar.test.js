import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diasEntre, somarDias } from '../../../js/companheiros/dias.js';
import { planejar } from '../../../robo/companheiros/planejar.js';

// Sorteio de mentira: 500 jogadores; quem está em `ruins` não rende desafio, quem está em `caidos` deixou de valer.
const HOJE = '2026-12-24';
function sorteio({ quantos = 500, ruins = [], caidos = [], completaveis = [] } = {}) {
  return {
    misteriosos: Array.from({ length: quantos }, (_, k) => `Q${k}`),
    pessoa: (id) => (/^Q\d+$/.test(id) ? { id, nome: `Nome ${id}` } : null),
    montar: (id, semente) => (ruins.includes(id) ? { erro: 'só 3 times com pista possível' } : { resposta: { id }, pistas: [semente] }),
    vale: (d) => !caidos.includes(d.resposta.id),
    completar: (d) => (completaveis.includes(d.resposta.id) ? { ...d, pistas: ['nova', ...d.pistas] } : d),
  };
}
const ajustes = ({ marcar = [], trocar = [] } = {}) => ({ marcar: new Map(marcar), trocar: new Map(trocar.map(([d, ids]) => [d, new Set(ids)])) });
const rodar = (o = {}) => planejar({ existentes: new Map(), hoje: HOJE, ajustes: ajustes(o.ajustes), sorteio: sorteio(o.sorteio), ...o.resto });
const juntar = (antes, novos) => new Map([...antes, ...novos]);
const quem = (m, dia) => m.get(dia).resposta.id;

test('do nº 1 até 60 dias à frente, sem buraco nem repetição', () => {
  const dias = rodar();
  const datas = [...dias.keys()].sort();
  assert.equal(datas[0], '2026-12-01');
  assert.equal(datas.at(-1), '2027-02-22');
  assert.equal(datas.length, 84);
  assert.deepEqual([dias.get('2026-12-01').n, dias.get('2026-12-01').data], [1, '2026-12-01']);
  assert.equal(new Set([...dias.values()].map((d) => d.resposta.id)).size, 84);
});
test('com tudo pronto, nada muda; na semana seguinte, só os dias novos', () => {
  const prontos = rodar();
  assert.equal(rodar({ resto: { existentes: prontos } }).size, 0);
  assert.deepEqual([...rodar({ resto: { existentes: prontos, hoje: '2026-12-31' } }).keys()], Array.from({ length: 7 }, (_, k) => somarDias('2027-02-23', k)));
});
test('ninguém se repete em 365 dias, e depois pode voltar', () => {
  const dias = rodar({ sorteio: { quantos: 370 }, resto: { hoje: '2028-06-01' } });
  const porJogador = new Map();
  let voltas = 0;
  for (const [data, d] of [...dias].sort()) {
    const antes = porJogador.get(d.resposta.id);
    if (antes) { voltas++; assert.ok(diasEntre(antes, data) >= 365, `${antes} ${data}`); }
    porJogador.set(d.resposta.id, data);
  }
  assert.ok(voltas > 100);
});
test('dia que já chegou não muda; dia futuro com pista errada é refeito', () => {
  const prontos = rodar();
  const [passado, hoje, futuro] = ['2026-12-10', HOJE, '2027-01-10'].map((d) => quem(prontos, d));
  const novos = rodar({ sorteio: { caidos: [passado, hoje, futuro], ruins: [futuro] }, resto: { existentes: prontos } });
  assert.deepEqual([...novos.keys()], ['2027-01-10']);
  assert.notEqual(quem(novos, '2027-01-10'), futuro);
});
test('dia futuro ganha a pista que faltava; o que já chegou, não', () => {
  const prontos = rodar();
  const completaveis = ['2026-12-10', HOJE, '2027-01-10', '2027-01-29'].map((d) => quem(prontos, d));
  const novos = rodar({ sorteio: { completaveis }, ajustes: { marcar: [['2027-01-29', completaveis[3]]] }, resto: { existentes: prontos } });
  assert.deepEqual([...novos.keys()].sort(), ['2027-01-10', '2027-01-29']);
  assert.deepEqual(novos.get('2027-01-10'), { ...prontos.get('2027-01-10'), pistas: ['nova', '2027-01-10'] });
});
test('marcar: vale no dia futuro, e tira o jogador do outro dia em que estava', () => {
  const prontos = rodar();
  const escolhido = quem(prontos, '2027-02-01');
  const novos = rodar({ ajustes: { marcar: [['2027-01-29', escolhido]] }, resto: { existentes: prontos } });
  assert.deepEqual([...novos.keys()].sort(), ['2027-01-29', '2027-02-01']);
  assert.equal(quem(novos, '2027-01-29'), escolhido);
  assert.notEqual(quem(novos, '2027-02-01'), escolhido);
  assert.equal(rodar({ ajustes: { marcar: [['2027-01-29', escolhido]] }, resto: { existentes: juntar(prontos, novos) } }).size, 0, 'rodar de novo não muda');
});
test('marcar em dia que já chegou não faz nada; marcar vale mais que os 365 dias', () => {
  const prontos = rodar();
  assert.equal(rodar({ ajustes: { marcar: [[HOJE, 'Q499']] }, resto: { existentes: prontos } }).size, 0);
  const passado = quem(prontos, '2026-12-10');
  assert.equal(quem(rodar({ ajustes: { marcar: [['2027-01-29', passado]] }, resto: { existentes: prontos } }), '2027-01-29'), passado);
});
test('marcar quem não rende: erro com o nome e o motivo, mesmo longe', () => {
  assert.throws(() => rodar({ ajustes: { marcar: [['2027-10-23', 'Q7']] }, sorteio: { ruins: ['Q7'] } }), /Nome Q7 em 2027-10-23: só 3 times com pista possível/);
  assert.throws(() => rodar({ ajustes: { marcar: [['2027-10-23', 'QX']] } }), /QX em 2027-10-23: não está na base/);
});
test('marcado para depois dos 60 dias não aparece antes', () => {
  const quando = '2027-06-01';
  for (const id of ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6']) assert.ok(![...rodar({ sorteio: { quantos: 90 }, ajustes: { marcar: [[quando, id]] } }).values()].some((d) => d.resposta.id === id));
});
test('trocar: refaz até dia passado, uma vez só', () => {
  const prontos = rodar();
  const errado = quem(prontos, '2026-12-10');
  const o = { trocar: [['2026-12-10', [errado]]] };
  const novos = rodar({ ajustes: o, resto: { existentes: prontos } });
  assert.deepEqual([...novos.keys()], ['2026-12-10']);
  assert.notEqual(quem(novos, '2026-12-10'), errado);
  assert.equal(rodar({ ajustes: o, resto: { existentes: juntar(prontos, novos) } }).size, 0);
});
test('sem jogador livre: erro, em vez de repetir', () => {
  assert.throws(() => rodar({ sorteio: { quantos: 50 } }), /sem jogador livre para 2027-01-20/);
});
