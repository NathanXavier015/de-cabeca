// Confere a base publicada (dados/carreiras/) com fatos conhecidos. Quem não jogou junto importa tanto quanto quem jogou.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { companheirosDe, criarElencos, lerSelecao } from '../js/comum/companheiros.js';
import { criarJuntos } from '../js/comum/juntos.js';

const ler = (n) => JSON.parse(readFileSync(new URL(`../dados/carreiras/${n}`, import.meta.url), 'utf8'));
const base = ler('jogadores.json');
const { jogadores: pool } = ler('pool.json');
const times = ler('times.json');
const jogos = ler('jogos.json');
const torneios = ler('torneios.json');
const elencos = criarElencos(base.jogadores);
const contar = criarJuntos({ base, jogos, times });

const RONALDINHO = 'Q39444';
const achar = (nome) => {
  const ids = pool.filter((j) => j.nome === nome || j.outros.includes(nome)).map((j) => j.id);
  assert.ok(ids.length, `${nome} fora da pool`);
  return ids[0];
};
const [GALO, SELECAO, BARCELONA, MILAN, INTER, REAL, SANTOS, FLAMENGO] = ['Q270995', 'Q83459', 'Q7156', 'Q1543', 'Q631', 'Q8682', 'Q80955', 'Q17479'];
const juntos = (a, b, time) => (companheirosDe(a, base, elencos).find((t) => t.time === time)?.ids ?? []).includes(b);

test('o exemplo do dono: Ronaldinho, Victor e Marcos Rocha no Galo, Gilberto Silva na seleção', () => {
  assert.ok(pool.find((j) => j.id === RONALDINHO).pistas >= 5);
  assert.ok(juntos(RONALDINHO, achar('Victor'), GALO));
  assert.ok(juntos(RONALDINHO, achar('Marcos Rocha'), GALO));
  assert.ok(juntos(RONALDINHO, achar('Gilberto Silva'), SELECAO));
});
test('quem chegou depois, ou foi emprestado antes, não foi companheiro', () => {
  for (const nome of ['Sergio Busquets', 'Gerard Piqué', 'Juan Román Riquelme']) assert.ok(!juntos(RONALDINHO, achar(nome), BARCELONA), nome);
  assert.ok(!juntos(RONALDINHO, achar('Pierre-Emerick Aubameyang'), MILAN));
  assert.ok(!juntos(achar('Philippe Coutinho'), achar('Zlatan Ibrahimović'), INTER));
  assert.ok(!juntos(achar('Zico'), achar('Romário'), SELECAO), 'o Zico só voltou à seleção na despedida');
});
test('duplas famosas estão na base', () => {
  assert.ok(juntos(achar('Neymar'), achar('Lionel Messi'), BARCELONA));
  assert.ok(juntos(achar('Cristiano Ronaldo'), achar('Karim Benzema'), REAL));
  assert.ok(juntos(achar('Pelé'), achar('Coutinho'), SANTOS));
  assert.ok(juntos(achar('Zico'), achar('Andrade'), FLAMENGO));
});
test('todo jogador da pool tem presença, nome e motivo; todo time tem um nome só dele', () => {
  const nomes = Object.values(times).map((t) => t.nome);
  assert.equal(new Set(nomes).size, nomes.length);
  assert.deepEqual([GALO, SELECAO, FLAMENGO].map((t) => times[t].nome), ['Atlético-MG', 'Seleção Brasileira', 'Flamengo']);
  for (const j of pool) {
    assert.ok(base.jogadores[j.id], j.nome);
    assert.ok(j.nome && !/[()]/.test(j.nome) && !/^Q\d+$/.test(j.nome), `nome ruim: ${j.nome}`);
    assert.ok(j.motivos.length > 0, `${j.nome} sem motivo`);
  }
  for (const j of Object.values(base.jogadores)) for (const t of Object.keys(j.p)) assert.ok(times[t]?.nome, `time ${t} sem nome`);
});
test('tamanho: cabe num celular (o arquivo maior, até 6 MB antes da compressão)', () => {
  const mb = statSync(new URL('../dados/carreiras/jogadores.json', import.meta.url)).size / 1e6;
  assert.ok(mb < 6, `${mb.toFixed(1)} MB`);
  assert.ok(pool.filter((j) => j.pistas >= 5).length >= 500, 'jogadores com 5 pistas');
});
test('jogos juntos de duplas conhecidas', () => {
  const faixa = (a, b, time, de, ate, exato) => {
    const r = contar(achar(a), achar(b), time);
    assert.ok(r.n >= de && r.n <= ate, `${a} e ${b}: ${r.n}`);
    assert.equal(r.exato, exato, `${a} e ${b}`);
  };
  faixa('Ronaldinho Gaúcho', 'Victor', GALO, 60, 75, true);
  faixa('Neymar', 'Paulo Henrique Ganso', SANTOS, 110, 135, true);
  faixa('Ronaldinho Gaúcho', 'Vágner Love', FLAMENGO, 10, 19, true);
  faixa('Ronaldinho Gaúcho', 'Xavi', BARCELONA, 110, 170, false);
  assert.deepEqual(contar(RONALDINHO, achar('Victor'), GALO).temporadas, [2012, 2013, 2014]);
});
test('jogos por temporada de todos; goleiros marcados; torneios com nome', () => {
  assert.deepEqual(Object.keys(jogos.jogadores).filter((q) => !base.jogadores[q]), []);
  const goleiro = (nome) => pool.find((j) => j.id === achar(nome)).goleiro;
  assert.deepEqual(['Dida', 'Rogério Ceni', 'Neymar'].map(goleiro), [true, true, undefined]);
  for (const j of Object.values(base.jogadores)) for (const p of Object.values(j.p)) if (p.startsWith('s')) for (const t of lerSelecao(p).torneios) assert.ok(torneios[t], `torneio ${t} sem nome`);
});
