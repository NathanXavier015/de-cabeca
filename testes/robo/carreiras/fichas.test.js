import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coletarFichas } from '../../../robo/carreiras/fichas.js';

const en = (clube, anos = '2000–2002') => `{{Infobox football biography|years1=${anos}|clubs1=[[${clube}]]|caps1=20}}`;
const pt = (clube) => `{{Info/Futebol|nome=Apelido|ano1=2000–2003|clube1=${clube}|jogos1=50}}`;
const paginas = {
  en: { Alex: en('Fenerbahçe S.K. (football)'), 'Joe Bloggs': en('Old Name F.C.'), Vazio: '{{Infobox person}}' },
  pt: { 'Alex (futebolista)': pt('{{Futebol Palmeiras}}'), 'Joe Bloggs': pt('[[Clube Sem Artigo]]'), Vazio: pt('[[Santos Futebol Clube|Santos]]'), 'Predefinição:Futebol Palmeiras': '[[Sociedade Esportiva Palmeiras|Palmeiras]]' },
};
const dump = (wiki, lidos) => ({
  paginas: async (titulos, extrair = (t) => t) => { lidos.push(...titulos); return new Map(titulos.filter((t) => paginas[wiki][t]).map((t) => [t, extrair(paginas[wiki][t])])); },
  resolver: async (titulos) => new Map(titulos.filter((t) => t === 'Old Name F.C.').map((t) => [t, 'New Name F.C.'])),
});
const itens = { en: { 'Fenerbahçe S.K. (football)': 'T1', 'New Name F.C.': 'T2' }, pt: { 'Sociedade Esportiva Palmeiras': 'T3', 'Santos Futebol Clube': 'T4' } };
const wikidata = {
  titulosEmIngles: async () => new Map([['Q1', 'Alex'], ['Q2', 'Joe Bloggs'], ['Q3', 'Vazio']]),
  porTitulos: async (wiki, titulos, { futebolistas }) => { assert.equal(futebolistas, false); return new Map(titulos.filter((t) => itens[wiki][t]).map((t) => [t, itens[wiki][t]])); },
};

test('as duas fichas de cada jogador, com o clube já como id e o nome da ficha em português', async () => {
  const lidos = { en: [], pt: [] };
  const universo = new Map([['Q1', { titulo: 'Alex (futebolista)' }], ['Q2', { titulo: 'Joe Bloggs' }], ['Q3', { titulo: 'Vazio' }], ['Q4', { titulo: null }]]);
  const { fichas: r, nomes } = await coletarFichas({ wikidata, dumps: { en: dump('en', lidos.en), pt: dump('pt', lidos.pt) }, universo });
  const f = (time, ini, fim, jogos) => ({ time, ini, fim, mesIni: null, mesFim: null, jogos, emprestimo: false });
  assert.deepEqual(r.get('Q1'), { en: [f('T1', 2000, 2002, 20)], pt: [f('T3', 2000, 2003, 50)], nome: 'Apelido' });
  assert.deepEqual(r.get('Q2'), { en: [f('T2', 2000, 2002, 20)], pt: [], nome: 'Apelido' }, 'clube que ninguém reconhece sai');
  assert.deepEqual(r.get('Q3'), { en: [], pt: [f('T4', 2000, 2003, 50)], nome: 'Apelido' });
  assert.equal(r.get('Q4'), undefined);
  assert.deepEqual([...nomes], [['T3', 'Palmeiras'], ['T4', 'Santos']], 'nome usual de cada time, pelas fichas em português');
});
