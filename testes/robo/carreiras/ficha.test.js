import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerFicha as ler, modeloDeClube, unirPassagens } from '../../../robo/carreiras/ficha.js';

// Os rótulos (nome que a ficha mostra) têm teste próprio.
const lerFicha = (...a) => { const f = ler(...a); return { ...f, passagens: f.passagens.map(({ rotulo, ...x }) => x) }; };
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
  assert.deepEqual(lerFicha(texto, 'en').passagens, [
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
  assert.deepEqual(lerFicha(texto, 'pt').passagens, [s('Predefinição:Futebol Uberlândia', 2012, 2013, 17, true), s('Predefinição:Futebol Flamengo', 2019, null, 396), s('Seleção Brasileira de Futebol', 2019, 2019, 2)]);
});
test('dois períodos no mesmo campo; time B escrito fora do link; virada do século', () => {
  const f = (anos, clube = '[[X]]') => lerFicha(`{{Infobox football biography|years1=${anos}|clubs1=${clube}|caps1=20}}`, 'en').passagens.map((x) => [x.ini, x.fim]);
  assert.deepEqual(f('1999–2000, 2003–2004'), [[1999, 2000], [2003, 2004]]);
  assert.deepEqual(f('1999–00'), [[1999, 2000]]);
  assert.deepEqual(f('2010–present'), [[2010, null]]);
  assert.deepEqual(f('2010', '[[Real Madrid CF|Real Madrid]] B'), []);
  assert.deepEqual(f('?'), []);
});
test('sem ficha de futebolista: lista vazia', () => {
  assert.deepEqual(lerFicha('{{Infobox person|name=x}} texto', 'en'), { nome: null, passagens: [] });
  assert.deepEqual(lerFicha('', 'pt'), { nome: null, passagens: [] });
});
test('ficha antiga em português: listas separadas por <br>, também na ficha de treinador', () => {
  const texto = `{{Info/Treinador de futebol
|nome = {{center|''Dida''}}
|jovemanos = 1990–1991 |jovemclubes = [[Vitória]]
|ano = 1994–1999<br />1999<br/>2012<br>2013
|clubes = [[Cruzeiro Esporte Clube|Cruzeiro]]<br />{{seta fut}} [[FC Lugano|Lugano]] {{emp fut}}<br/>{{Futebol Portuguesa}}<br>{{Futebol Santos}} {{pequeno|sub-20}}
|jogos(golos) = {{0|0}}209 {{0|000}}(0)<br /><br/>{{0|00}}32 {{0|000}}(0)<br>5
|anoselecao = 1995–2006 |selecaonacional = [[Seleção Brasileira de Futebol|Brasil]] |partidasselecao = {{0|00}}92 {{0|000}}(0)
|treinadoranos = 2020 |treinadorclubes = {{Futebol Milan}}
}}`;
  assert.deepEqual(lerFicha(texto, 'pt'), { nome: 'Dida', passagens: [s('Cruzeiro Esporte Clube', 1994, 1999, 209), s('FC Lugano', 1999, 1999, null, true), s('Predefinição:Futebol Portuguesa', 2012, 2012, 32), s('Seleção Brasileira de Futebol', 1995, 2006, 92)] });
});
test('listas desencontradas: anos e clubes que não casam um a um são ignorados; jogos viram desconhecidos', () => {
  const f = (anos, clubes, jogos) => lerFicha(`{{Info/Futebolista|ano=${anos}|clubes=${clubes}|jogos(golos)=${jogos}}}`, 'pt').passagens.map((x) => [x.alvo, x.jogos]);
  assert.deepEqual(f('2000<br>2001', '[[A]]', '1'), []);
  assert.deepEqual(f('2000<br>2001', '[[A]]<br>[[B]]', '10'), [['A', null], ['B', null]]);
  assert.deepEqual(f('2000<br>2001<br>', '[[A]]<br>[[B]]', '10<br>20'), [['A', 10], ['B', 20]]);
});
test('modelo de clube: o artigo para onde aponta', () => {
  assert.equal(modeloDeClube('[[Clube de Regatas do Flamengo|{{{1|Flamengo}}}]]<noinclude>[[Categoria:X]]</noinclude>').alvo, 'Clube de Regatas do Flamengo');
  assert.equal(modeloDeClube('{{Futebol/Clube|bandeira=BRA|[[Uberlândia Esporte Clube]]}}').alvo, 'Uberlândia Esporte Clube');
  assert.equal(modeloDeClube('[[Imagem:Flag.svg|20px]] [[Goiás Esporte Clube|Goiás]]').alvo, 'Goiás Esporte Clube');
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
test('rótulo: o nome curto que a ficha ou o modelo mostra para o time', () => {
  const f = ler("{{Info/Futebol|ano1=2000|clube1=[[FC Dynamo Kyiv|Dínamo de Kiev]]|ano2=2001|clube2={{Futebol Santos}}|ano3=2002|clube3=[[Grêmio (futebol)]]}}", 'pt');
  assert.deepEqual(f.passagens.map((x) => x.rotulo), ['Dínamo de Kiev', null, 'Grêmio']);
  assert.equal(modeloDeClube('[[Clube de Regatas do Flamengo|{{{1|Flamengo}}}]]').rotulo, 'Flamengo');
  assert.equal(modeloDeClube('{{Bandeira|X}} [[Sport Lisboa e Benfica|<span>Benfica</span>]]').rotulo, 'Benfica');
});
test('time que só a outra ficha traz entra se houver jogos suficientes; o que só o Wikidata traz, não', () => {
  const pt = [p('T1', 2000, 2002, 50)], en = [p('T1', 2000, 2002, 10), p('S', 2001, 2006, 40), p('T5', 2003, 2003, 2)], wikidata = [p('T9', 2004, 2005, 80)];
  assert.deepEqual(unirPassagens({ en, pt, wikidata, brasileiro: true }).map((x) => x.time), ['T1', 'S']);
});
test('seleção: campos com sublinhado em inglês; modelo de bandeira em português; olímpica e de base ficam de fora', () => {
  const en = `{{Infobox football biography
| years1 = 1998–2001 | clubs1 = [[Grêmio FBPA|Grêmio]] | caps1 = 89
| national_years1 = 1999 | national_team1 = [[Brazil national under-20 football team|Brazil U20]] | national_caps1 = 5
| national_years2 = 1999–2013 | national_team2 = [[Brazil national football team|Brazil]] | national_caps2 = 97
| national_team_update = 1 May 2020
}}`;
  assert.deepEqual(lerFicha(en, 'en').passagens.filter((x) => /Brazil/.test(x.alvo) && !/under/.test(x.alvo)), [s('Brazil national football team', 1999, 2013, 97)]);
  const pt = (time) => lerFicha(`{{Info/Futebol|seleção-ano1=1999–2013|seleção1=${time}|seleção-jogos1=97}}`, 'pt').passagens;
  assert.deepEqual(pt('{{BRAf|sb}}'), [s('Predefinição:BRAf', 1999, 2013, 97)]);
  assert.deepEqual(pt('{{BRAf}} {{pequeno|Sub-20}}'), []);
  assert.deepEqual(pt('[[Seleção Brasileira de Futebol|Brasil]] [[Futebol nos Jogos Olímpicos de Verão de 1996|Olímpico]]'), []);
  assert.deepEqual(pt('[[Seleção Brasileira de Futebol|Brasil Sub-23]]'), []);
});
test('rótulo sem letras (seta, número) não serve de nome', () => {
  const r = (clube) => ler(`{{Info/Futebol|ano1=2000|clube1=${clube}}}`, 'pt').passagens[0].rotulo;
  assert.equal(r('[[América Futebol Clube (Teófilo Otoni)|→]]'), 'América Futebol Clube');
});
