import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerFicha, modeloDeClube, unirPassagens } from '../../../robo/carreiras/ficha.js';

const s = (alvo, ini, fim, jogos, emprestimo = false) => ({ alvo, ini, fim, jogos, emprestimo });

test('ficha em inglês: clubes, empréstimo, seleção; base e texto fora da ficha não entram', () => {
  const texto = `{{Short description|x}}
{{Infobox football biography
| name = Riquelme <!-- | years9 = 1900 -->
| youthyears1 = 1992–1996 | youthclubs1 = [[Argentinos Juniors]]
| years1  = 1996–2002 | clubs1  = [[Boca Juniors]] | caps1 = 151 | goals1 = 38
| years2  = 2002–2005 | clubs2  = [[FC Barcelona|Barcelona]] | caps2 = {{0}}30<ref name="a">{{cite web|title=x|url=y}}</ref> | goals2 = 3
| years3  = 2003–2005 | clubs3  = → [[Villarreal CF|Villarreal]] (loan) | caps3 = 68
| years4  = 2014 | clubs4 = [[Argentinos Juniors]] | caps4 =
| years5  = 2015&ndash; | clubs5 = {{ill|Clube X|pt}} | caps5 = 1
| years6  = 2016– | clubs6 = {{flagicon|ARG}} [[Clube_Y]] | caps6 = ?
| nationalyears1 = 1997–2008 | nationalteam1 = [[Argentina national football team|Argentina]] | nationalcaps1 = 51
}}
Later [[Other]] {{Infobox football biography | years1 = 1950 | clubs1 = [[Z]]}}`;
  assert.deepEqual(lerFicha(texto, 'en'), [
    s('Boca Juniors', 1996, 2002, 151), s('FC Barcelona', 2002, 2005, 30), s('Villarreal CF', 2003, 2005, 68, true),
    s('Argentinos Juniors', 2014, 2014, null), s('Clube Y', 2016, null, null), s('Argentina national football team', 1997, 2008, 51)]);
});
test('ficha em português: o clube vem num modelo', () => {
  const texto = `{{Info/Futebol
|ano1 = 2012-13
|clube1 = {{Futebol Uberlândia}} (emp.)
|jogos1 = 17 (3)
|ano2 = 2019–
|clube2 = {{Futebol Flamengo}}
|jogos2 = 396
|seleção-ano1 = 2019
|seleção1 = [[Seleção Brasileira de Futebol|Brasil]]
|seleção-jogos1 = 2
}}`;
  assert.deepEqual(lerFicha(texto, 'pt'), [s('Predefinição:Futebol Uberlândia', 2012, 2013, 17, true), s('Predefinição:Futebol Flamengo', 2019, null, 396), s('Seleção Brasileira de Futebol', 2019, 2019, 2)]);
});
test('dois períodos no mesmo campo; time B escrito fora do link; virada do século', () => {
  const f = (anos, clube = '[[X]]') => lerFicha(`{{Infobox football biography|years1=${anos}|clubs1=${clube}|caps1=20}}`, 'en').map((x) => [x.ini, x.fim]);
  assert.deepEqual(f('1999–2000, 2003–2004'), [[1999, 2000], [2003, 2004]]);
  assert.deepEqual(f('1999–00'), [[1999, 2000]]);
  assert.deepEqual(f('2010–present'), [[2010, null]]);
  assert.deepEqual(f('2010', '[[Real Madrid CF|Real Madrid]] B'), []);
  assert.deepEqual(f('?'), []);
});
test('sem ficha de futebolista: lista vazia', () => {
  assert.deepEqual(lerFicha('{{Infobox person|name=x}} texto', 'en'), []);
  assert.deepEqual(lerFicha('', 'pt'), []);
});
test('modelo de clube: o artigo para onde aponta', () => {
  assert.equal(modeloDeClube('[[Clube de Regatas do Flamengo|{{{1|Flamengo}}}]]<noinclude>[[Categoria:X]]</noinclude>'), 'Clube de Regatas do Flamengo');
  assert.equal(modeloDeClube('{{Futebol/Clube|bandeira=BRA|[[Uberlândia Esporte Clube]]}}'), 'Uberlândia Esporte Clube');
  assert.equal(modeloDeClube('[[Imagem:Flag.svg|20px]] [[Goiás Esporte Clube|Goiás]]'), 'Goiás Esporte Clube');
  assert.equal(modeloDeClube('nada'), null);
});

const p = (time, ini, fim, jogos, extra = {}) => ({ time, ini, fim, mesIni: null, mesFim: null, jogos, ...extra });
test('fontes: brasileiro usa a ficha em português; os demais, a em inglês; o Wikidata é a reserva', () => {
  const en = [p('T1', 2000, 2002, 10)], pt = [p('T1', 2000, 2003, 50)], wikidata = [p('T9', 1990, 1991, 5)];
  assert.deepEqual(unirPassagens({ en, pt, wikidata, brasileiro: true }).map((x) => x.jogos), [50]);
  assert.deepEqual(unirPassagens({ en, pt, wikidata, brasileiro: false }).map((x) => x.jogos), [10]);
  assert.deepEqual(unirPassagens({ en: [], pt, wikidata, brasileiro: false }).map((x) => x.time), ['T1']);
  assert.deepEqual(unirPassagens({ en: [], pt: [], wikidata, brasileiro: false }).map((x) => x.time), ['T9']);
});
test('o que falta na ficha principal vem das outras: jogos e meses', () => {
  const pt = [p('T1', 2000, 2002, null), p('T2', 2002, 2004, null)];
  const en = [p('T1', 2000, 2002, 33)];
  const wikidata = [p('T2', 2002, 2004, 7, { mesIni: 8, mesFim: 1 }), p('T1', 2005, 2006, 99)];
  assert.deepEqual(unirPassagens({ en, pt, wikidata, brasileiro: true }), [p('T1', 2000, 2002, 33), p('T2', 2002, 2004, 7, { mesIni: 8, mesFim: 1 })]);
});
