// testes/robo/campeoes.test.js — lista de campeões, tabela da ESPN e o time dos campeões (só Brasileirão). Sem rede.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubePorSigla } from '../../js/config.js';
import { lerCampeoes, escreverCampeoes, campeaoDaTabela, publicarCampeoes } from '../../robo/campeoes.js';

const ONZE = ['g', 'd1', 'd2', 'd3', 'd4', 'm1', 'm2', 'm3', 'm4', 'a1', 'a2'];
const POS = { g: 'G', d: 'CD', m: 'CM', a: 'CF' };

// Temporada de um clube: `brasileirao` jogos bra.1 com os 11 de ONZE (prefixados) e `copa` jogos de Copa do Brasil em que
// "estrela" joga no lugar de a2. `pendente`: um jogo bra.1 a mais ainda por jogar. `troca`: muda um id do XI.
function temporada({ ano, prefixo, brasileirao = 20, copa = 0, pendente = false, troca = {} }) {
  const ligas = { 'bra.1': [], 'bra.copa_do_brazil': [] };
  const partidas = {};
  const jogo = (liga, i, quem) => {
    const id = `${prefixo}${liga === 'bra.1' ? 'b' : 'c'}${ano}-${i}`;
    const data = `${ano}-${String(4 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`;
    ligas[liga].push({ id, data, estado: 'post', concluido: true });
    partidas[id] = { id, liga, data, titulares: 11,
      jogadores: quem.map((j) => ({ id: troca[j] ?? `${prefixo}${j}`, nome: `${prefixo}${j}`.toUpperCase(), pos: POS[j[0]] ?? 'CF', tit: true, ent: 0, sai: 90 })) };
  };
  for (let i = 0; i < brasileirao; i++) jogo('bra.1', i, ONZE);
  for (let i = 0; i < copa; i++) jogo('bra.copa_do_brazil', i, ONZE.map((j) => (j === 'a2' ? 'estrela' : j)));
  if (pendente) ligas['bra.1'].push({ id: `${prefixo}p${ano}`, data: `${ano}-12-06`, estado: 'pre', concluido: false });
  return { ano, ligas, partidas };
}

const entrada = (sigla, temporadas) => ({ clube: clubePorSigla(sigla), brutosPorAno: new Map(temporadas.map((t) => [t.ano, t])) });
const publicar = (o) => publicarCampeoes({ hoje: '2026-12-26', publicados: new Set(), apelidos: new Map(), wikidata: {}, correcoes: [], nascimentos: {}, primeiras: new Map(), ...o });

test('lerCampeoes: ano;sigla, ignora comentário e cabeçalho', () => {
  const mapa = lerCampeoes('ano;sigla\n# campeões\n2009;FLA\n\n2010;FLU\n');
  assert.deepEqual([...mapa], [[2009, 'FLA'], [2010, 'FLU']]);
});

test('lerCampeoes: recusa sigla desconhecida, ano inválido e ano repetido, com a linha', () => {
  assert.throws(() => lerCampeoes('ano;sigla\n2010;XYZ\n'), /linha 2.*XYZ/);
  assert.throws(() => lerCampeoes('ano;sigla\n20x0;FLA\n'), /linha 2/);
  assert.throws(() => lerCampeoes('ano;sigla\n2010;FLU\n2010;FLA\n'), /linha 3.*2010/);
});

test('escreverCampeoes: cabeçalho e anos em ordem', () => {
  assert.equal(escreverCampeoes(new Map([[2010, 'FLU'], [2009, 'FLA']])), 'ano;sigla\n2009;FLA\n2010;FLU\n');
});

const tabela = (jogos) => ({ children: [{ standings: { entries: jogos.map((j, k) => ({
  team: { id: String(100 + k), displayName: `Time ${k}` },
  stats: [{ name: 'rank', value: k === 1 ? 1 : k === 0 ? 2 : k + 1 }, { name: 'gamesPlayed', value: j }],
})) } }] });

test('campeaoDaTabela: tabela completa devolve o 1º colocado (rank 1)', () => {
  assert.deepEqual(campeaoDaTabela(tabela([6, 6, 6, 6])), { completa: true, idEspn: '101', nome: 'Time 1' });
});

test('campeaoDaTabela: time com menos de 2 × (n − 1) jogos deixa a tabela incompleta', () => {
  assert.equal(campeaoDaTabela(tabela([6, 6, 5, 6])).completa, false);
  assert.equal(campeaoDaTabela(null).completa, false);
  assert.equal(campeaoDaTabela({ children: [] }).completa, false);
});

test('só o Brasileirão conta: quem só joga a Copa do Brasil não entra, e a temporada leva o campeão', () => {
  const fla = entrada('FLA', [temporada({ ano: 2019, prefixo: 'f', brasileirao: 20, copa: 30 })]);
  const r = publicar({ campeoes: new Map([[2019, 'FLA']]), entradas: [fla] });
  assert.equal(r.sigla, 'CBR');
  assert.equal(r.nome, 'Campeões brasileiros');
  const [t] = r.temporadas;
  assert.equal(t.ano, 2019);
  assert.equal(t.clube, 'FLA');
  assert.deepEqual(t.competicoes.map((c) => c.liga), ['bra.1']);
  assert.ok(t.time.some((v) => v.id === 'fa2'));
  assert.ok(!t.time.some((v) => v.id === 'festrela'));
  assert.ok(!t.avisos.some((a) => a.tipo.includes('estadual')));
  assert.equal(r.jogadores.fa2.nome, 'FA2');
});

test('ano com menos de 20 jogos válidos do Brasileirão fica de fora', () => {
  const sao = entrada('SAO', [temporada({ ano: 2006, prefixo: 's', brasileirao: 19, copa: 10 }), temporada({ ano: 2007, prefixo: 's', brasileirao: 20 })]);
  const r = publicar({ campeoes: new Map([[2006, 'SAO'], [2007, 'SAO']]), entradas: [sao] });
  assert.deepEqual(r.temporadas.map((t) => t.ano), [2007]);
});

test('Brasileirão do campeão com jogo por jogar: o ano espera (a não ser que já esteja publicado)', () => {
  const fla = () => entrada('FLA', [temporada({ ano: 2026, prefixo: 'f', brasileirao: 37, pendente: true })]);
  assert.equal(publicar({ campeoes: new Map([[2026, 'FLA']]), entradas: [fla()] }), null);
  const r = publicar({ campeoes: new Map([[2026, 'FLA']]), entradas: [fla()], publicados: new Set([2026]) });
  assert.deepEqual(r.temporadas.map((t) => t.ano), [2026]);
});

test('campeão sem brutos do ano fica de fora sem erro', () => {
  const r = publicar({ campeoes: new Map([[2019, 'FLA'], [2020, 'FLA']]), entradas: [entrada('FLA', [temporada({ ano: 2019, prefixo: 'f' })])] });
  assert.deepEqual(r.temporadas.map((t) => t.ano), [2019]);
});

test('correções de ids do clube campeão valem no time dos campeões', () => {
  const fla = entrada('FLA', [temporada({ ano: 2019, prefixo: 'f' })]);
  const r = publicar({ campeoes: new Map([[2019, 'FLA']]), entradas: [fla], correcoes: [{ sigla: 'FLA', ano: '*', origem: 'fa2', destino: 'z9' }] });
  assert.ok(r.temporadas[0].time.some((v) => v.id === 'z9'));
  assert.ok(!r.temporadas[0].time.some((v) => v.id === 'fa2'));
  // A correção de outro clube não vale aqui.
  const r2 = publicar({ campeoes: new Map([[2019, 'FLA']]), entradas: [fla], correcoes: [{ sigla: 'PAL', ano: '*', origem: 'fa2', destino: 'z9' }] });
  assert.ok(r2.temporadas[0].time.some((v) => v.id === 'fa2'));
});

test('homônimos em campeões diferentes ganham detalhe sem "no clube"', () => {
  const fla = entrada('FLA', [temporada({ ano: 2019, prefixo: 'f', troca: { a1: 'gab-f' } })]);
  const pal = entrada('PAL', [temporada({ ano: 2018, prefixo: 'p', troca: { a1: 'gab-p' } })]);
  // As duas pessoas se chamam "Gabriel" (o nome vem dos brutos: a troca de id não muda o nome, então ajusta aqui).
  for (const e of [fla, pal]) for (const b of e.brutosPorAno.values()) for (const p of Object.values(b.partidas)) for (const j of p.jogadores) if (j.id.startsWith('gab')) j.nome = 'Gabriel';
  const r = publicar({ campeoes: new Map([[2018, 'PAL'], [2019, 'FLA']]), entradas: [fla, pal] });
  assert.deepEqual(r.temporadas.map((t) => [t.ano, t.clube]), [[2018, 'PAL'], [2019, 'FLA']]);
  assert.equal(r.jogadores['gab-p'].detalhe, 'atacante, 2018');
  assert.equal(r.jogadores['gab-f'].detalhe, 'atacante, 2019');
});

test('nenhum campeão com dados: null', () => {
  assert.equal(publicar({ campeoes: new Map([[2019, 'FLA']]), entradas: [] }), null);
});
