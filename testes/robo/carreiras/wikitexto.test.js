import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linksPremiados, redirecionamentoDe } from '../../../robo/carreiras/wikitexto.js';

test('links em tabela e lista contam; texto corrido, referência, comentário e legenda não', () => {
  const texto = `Texto sobre [[Fulano do Texto]].
{| class="wikitable"
|+ Vencedores
!Ano<ref>{{Cite web|title=[[Da Referência]]}}</ref>
|-
| 1995 || {{flagicon|LBR}} [[George Weah]] || [[A.C. Milan|Milan]]<!-- [[Comentado]] -->
|align=left|''[[Ronaldo (Brazilian footballer)|Ronaldo]]''
|}
* [[Zico]] (12)
# [[pelé]]
: {{flagicon|BRA}} [[Tostão#Carreira|Tostão]]
[[File:Foto.jpg|thumb|[[Da Legenda]]]]
[[Ficheiro:Foto.jpg|thumb|[[Da Legenda 2]]]]`;
  assert.deepEqual(linksPremiados(texto), ['George Weah', 'A.C. Milan', 'Ronaldo (Brazilian footballer)', 'Zico', 'Pelé', 'Tostão']);
});
test('modelo sortname vira o título do artigo', () => {
  const texto = `| {{sortname|Paul|Scholes}}
| {{sortname|Gary|Stevens|dab=footballer, born 1963}}
| {{Sortname|Ronaldo||Ronaldo (Brazilian footballer)}}
| {{sortname|Peter|Nada|nolink=1}}
| {{sort name|Ian|Rush|sort=Rush}}`;
  assert.deepEqual(linksPremiados(texto), ['Paul Scholes', 'Gary Stevens (footballer, born 1963)', 'Ronaldo (Brazilian footballer)', 'Ian Rush']);
});
test('links dentro de modelos em linha própria e de modelos de navegação', () => {
  assert.deepEqual(linksPremiados('{{Navbox\n|lista1 = [[Careca (futebolista)|Careca]] • [[Bebeto]]\n}}'), ['Careca (futebolista)', 'Bebeto']);
});
test('só as seções pedidas, com as subseções delas', () => {
  const texto = `==Top scorers==
| [[Artilheiro]]
===Squad of the Season===
| [[Escalado]]
====Reserves====
| [[Reserva]]
==See also==
* [[Outro]]`;
  assert.deepEqual(linksPremiados(texto, { secoes: /squad of the season/i }), ['Escalado', 'Reserva']);
  assert.throws(() => linksPremiados('==Outra==\n| [[X]]', { secoes: /squad/i, obrigatoria: true }), /seção/);
});
test('prêmio de técnico não conta, na linha ou na seção', () => {
  const texto = `==Best XI==
| [[Jogador]]
| Manager: [[Tecnico da Linha]]
| '''Treinador''' || [[Outro Tecnico]]
==Coach of the Year==
| [[Tecnico da Secao]]
==Goalkeepers==
| [[Goleiro]]`;
  assert.deepEqual(linksPremiados(texto), ['Jogador', 'Goleiro']);
  assert.deepEqual(linksPremiados('==A==\n| [[X]]\n==Feminino==\n| [[Y]]', { ignorar: /feminin/i }), ['X']);
});
test('arquivo e categoria não são artigos; espaços e sublinhados se equivalem', () => {
  assert.deepEqual(linksPremiados('| [[Categoria:Prêmios]] [[:Categoria:X]] [[Luis_Suárez|Suárez]] [[ Raí ]] [[Luis Suárez]]'), ['Luis Suárez', 'Raí']);
});
test('redirecionamento em português e inglês', () => {
  assert.equal(redirecionamentoDe('#REDIRECIONAMENTO [[Bota de Ouro da UEFA]]'), 'Bota de Ouro da UEFA');
  assert.equal(redirecionamentoDe('#redirect [[ESM_Team of the Season#History]] {{R}}'), 'ESM Team of the Season');
  assert.equal(redirecionamentoDe('Um texto com #REDIRECT'), null);
  assert.equal(redirecionamentoDe('#Redirecionamento [[Predefinição:Futebol_Vasco]]'), 'Predefinição:Futebol Vasco', 'modelo também redireciona');
});
test('página que lista os premiados em texto corrido', () => {
  const texto = "=== 1982 ===\n'''Seleção:''' [[Carlos Roberto Gallo|Carlos]] e [[Leandro]]\n<br />'''Bola de Ouro:''' [[Zico]]\n=== Premiação feminina ===\n[[Marta]]";
  assert.deepEqual(linksPremiados(texto), []);
  assert.deepEqual(linksPremiados(texto, { corrido: true, ignorar: /feminin/i }), ['Carlos Roberto Gallo', 'Leandro', 'Zico']);
});
