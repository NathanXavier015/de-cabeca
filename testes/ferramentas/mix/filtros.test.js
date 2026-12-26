// A classificação dos escudos da tela de criar: país, liga e o que há em cada um.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montarFiltros } from '../../../ferramentas/mix/filtros.mjs';
import { linkDaLiga, ondeJoga } from '../../../ferramentas/mix/ligas.mjs';

const linha = (q, pais, liga = '', elementos = '') => [q, `Time ${q}`, pais, liga, elementos];
const nomes = (grupos) => grupos.map(([grupo, opcoes]) => [grupo, opcoes.map(([nome, ids]) => `${nome}: ${ids.join(' ')}`)]);

test('país com liga própria vira grupo, na ordem das divisões, e o resto fica em "Outros"', () => {
  const linhas = [linha('Q1', 'Brasil'), linha('Q2', 'Brasil', 'Brasileirão Série B'), linha('Q3', 'Brasil', 'Brasileirão Série A'), linha('Q4', 'Inglaterra', 'Premier League')];
  const { ligas } = montarFiltros(linhas, ['Q4', 'Q3', 'Q2-2', 'Q1']);
  assert.deepEqual(nomes(ligas), [['Brasil', ['Brasileirão Série A: Q3', 'Brasileirão Série B: Q2', 'Outros do Brasil: Q1']], ['Inglaterra', ['Premier League: Q4']]]);
});

test('país sem liga própria é uma opção só, e os de poucos escudos se juntam', () => {
  const paises = ['Uruguai', 'Uruguai', 'Uruguai', 'Uruguai', 'Bélgica', 'Bélgica', 'Bélgica', 'Bélgica', 'Suécia', 'Bolívia', 'Noruega'];
  const linhas = paises.map((pais, i) => linha(`Q${i + 1}`, pais));
  const { ligas } = montarFiltros(linhas, linhas.map(([q]) => q));
  assert.deepEqual(nomes(ligas), [['Outros países', ['Bélgica: Q5 Q6 Q7 Q8', 'Uruguai: Q1 Q2 Q3 Q4', 'Outros da Europa: Q9 Q11', 'Outros da América: Q10']]]);
});

test('os elementos saem em grupos, por fama, e escudo fora da tela não entra', () => {
  const linhas = [linha('Q1', 'Brasil', '', 'bola, pássaro'), linha('Q2', 'Brasil', '', 'pássaro'), linha('Q3', 'Brasil', '', 'bola')];
  const { elementos } = montarFiltros(linhas, ['Q2', 'Q1-2']);
  assert.deepEqual(nomes(elementos), [['Bichos', ['Pássaros e asas: Q2 Q1']], ['Figuras', ['Bola: Q1']]]);
});

test('o que falta ou está errado na classificação para o comando', () => {
  assert.throws(() => montarFiltros([], ['Q1']), /Q1.*filtros\.csv/);
  assert.throws(() => montarFiltros([linha('Q1', 'Brasil', '', 'passaro')], ['Q1']), /Time Q1.*passaro/);
  assert.throws(() => montarFiltros([linha('Q1', 'Brasil', 'Premier League')], ['Q1']), /Time Q1.*Premier League/);
  assert.throws(() => montarFiltros([linha('Q1', 'Narnia')], ['Q1']), /Narnia/);
});

test('a liga sai da ficha do clube na Wikipédia', () => {
  assert.equal(linkDaLiga('{{Infobox football club\n| league      = [[AFA Liga Profesional de Fútbol|Liga Profesional]]<ref>x [[Outro]]</ref>\n| season = [[2026]]'), 'AFA Liga Profesional de Fútbol');
  assert.equal(linkDaLiga('| league = [[Campeonato Brasileiro Série B]] (2026)<br />[[Campeonato Pernambucano]]'), 'Campeonato Brasileiro Série B');
  assert.equal(linkDaLiga('| league = \n| season = [[2019 Serie A]]'), '');
  assert.equal(linkDaLiga('sem ficha'), '');
});

test('onde o clube joga: o país é o da liga, e liga sem opção própria fica em branco', () => {
  assert.deepEqual(ondeJoga('Reino Unido', 'EFL Championship'), ['Inglaterra', 'Championship']);
  assert.deepEqual(ondeJoga('Reino Unido', 'Scottish Premiership'), ['Escócia', '']);
  assert.deepEqual(ondeJoga('Reino Unido', 'National League'), ['Inglaterra', '']);
  assert.deepEqual(ondeJoga('Mônaco', 'Ligue 1'), ['França', 'Ligue 1']);
  assert.deepEqual(ondeJoga('Canadá', 'Major League Soccer'), ['Estados Unidos', 'MLS']);
  assert.deepEqual(ondeJoga('Itália', 'Serie A'), ['Itália', 'Serie A da Itália']);
  assert.deepEqual(ondeJoga('Equador', 'Ecuadorian Serie A'), ['Equador', '']);
  assert.deepEqual(ondeJoga('Países Baixos', 'Eredivisie'), ['Holanda', '']);
});
