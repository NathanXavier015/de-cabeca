import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { desembaralhar } from '../../../js/companheiros/embaralho.js';
import { prepararDesafios } from '../../../robo/preparar-desafios.js';
import { mundo } from './mundo.js';

const HOJE = '2026-12-01';
function pastaNova({ ajustes = '', m = mundo() } = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'desafios-'));
  mkdirSync(join(raiz, 'dados', 'carreiras'), { recursive: true });
  mkdirSync(join(raiz, 'dados', 'companheiros'), { recursive: true });
  gravarBase(raiz, m);
  writeFileSync(join(raiz, 'dados', 'companheiros', 'ajustes.csv'), `acao;data;jogador;motivo\n${ajustes}`);
  return raiz;
}
function gravarBase(raiz, m) {
  const gravar = (n, v) => writeFileSync(join(raiz, 'dados', 'carreiras', n), JSON.stringify(v));
  gravar('pool.json', { jogadores: m.pool });
  gravar('jogadores.json', m.base);
  gravar('times.json', m.times);
  gravar('jogos.json', m.jogos);
  gravar('torneios.json', {});
}
const ler = (raiz, n) => JSON.parse(readFileSync(join(raiz, 'dados', 'companheiros', n), 'utf8'));
// Só X rende desafio neste mundo: um dia basta.
const rodar = (raiz, o = {}) => prepararDesafios({ raiz, hoje: HOJE, dias: 0, ...o });

test('grava os dias, o índice e os nomes', () => {
  const m = mundo();
  m.pool.find((j) => j.id === 'F1').outros = ['Apelido'];
  const raiz = pastaNova({ m });
  assert.deepEqual(rodar(raiz), { novos: 1, ultimo: HOJE });
  const desafio = desembaralhar(ler(raiz, `dias/${HOJE}.json`).d);
  assert.deepEqual([desafio.n, desafio.data, desafio.resposta, desafio.pistas.length], [1, HOJE, { id: 'X', nome: 'Jogador X', nasc: 1980 }, 5]);
  assert.deepEqual(ler(raiz, 'indice.json'), { primeiro: HOJE, ultimo: HOJE });
  assert.deepEqual(ler(raiz, 'nomes.json').jogadores.slice(0, 2), [['X', 'Jogador X', 1980, [], null], ['F1', 'Jogador F1', 1980, ['Apelido'], null]]);
});
test('rodar de novo não toca em arquivo nenhum', async () => {
  const raiz = pastaNova();
  rodar(raiz);
  const pasta = join(raiz, 'dados', 'companheiros');
  const datas = () => readdirSync(pasta, { recursive: true }).sort().map((f) => [f, statSync(join(pasta, f)).mtimeMs]);
  const antes = datas();
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(rodar(raiz), { novos: 0, ultimo: HOJE });
  assert.deepEqual(datas(), antes);
});
test('resposta antiga que saiu da pool continua na lista de chutes', () => {
  const raiz = pastaNova();
  rodar(raiz);
  const m = mundo();
  m.pool.splice(0, 1);
  gravarBase(raiz, m);
  rodar(raiz);
  assert.deepEqual(ler(raiz, 'nomes.json').jogadores.at(-1), ['X', 'Jogador X', 1980, [], null]);
});
test('grava o elenco de cada time e apaga o de time que sumiu', () => {
  const raiz = pastaNova();
  rodar(raiz);
  assert.equal(ler(raiz, 'times/T1.json').jogadores.F1[0], 'Jogador F1');
  assert.deepEqual(ler(raiz, 'carreiras.json').F1, ['T1']);
  const m = mundo();
  delete m.base.jogadores.F1.p.T1;
  gravarBase(raiz, m);
  rodar(raiz);
  assert.deepEqual(readdirSync(join(raiz, 'dados', 'companheiros', 'times')).sort(), ['S.json', 'T2.json', 'T3.json', 'T4.json', 'T5.json', 'T6.json']);
});
test('erro no ajuste: nada é gravado', () => {
  const raiz = pastaNova({ ajustes: 'marcar;2027-01-01;F1;' });
  assert.throws(() => rodar(raiz), /inválida/);
  const outra = pastaNova({ ajustes: 'marcar;2027-01-01;Q1;' });
  assert.throws(() => rodar(outra), /Q1 em 2027-01-01: não está na base/);
  assert.equal(existsSync(join(outra, 'dados', 'companheiros', 'indice.json')), false);
});
test('fotos: a de quem dá para chutar numa lista só, a dos outros no arquivo do time, e o crédito à parte', () => {
  const m = mundo();
  m.por('Q1234', { T1: m.base.jogadores.X.p.T1 }, {}, { naPool: false });
  const raiz = pastaNova({ m });
  rodar(raiz);
  assert.deepEqual(ler(raiz, 'fotos.json'), {}, 'sem a coleta das fotos, o jogo segue sem elas');
  writeFileSync(join(raiz, 'dados', 'carreiras', 'fotos.json'), JSON.stringify({ jogadores: {
    X: ['Zico 2012.jpg', 900, 'Ana', 'CC BY 4.0'], Q1234: ['Zico 2012.jpg', 300, null, null], SUMIU: ['A.jpg', 900, null, null],
  } }));
  rodar(raiz);
  assert.deepEqual(ler(raiz, 'fotos.json'), { X: '97Zico_2012.jpg' });
  const { jogadores } = ler(raiz, 'times/T1.json');
  assert.deepEqual(jogadores.Q1234.slice(5), [null, '97Zico_2012.jpg|300']);
  assert.equal(jogadores.X.length, 5);
  assert.deepEqual(ler(raiz, 'creditos/34.json'), { Q1234: [null, null] });
  assert.deepEqual(readdirSync(join(raiz, 'dados', 'companheiros', 'creditos')).sort(), ['0X.json', '34.json']);
});
