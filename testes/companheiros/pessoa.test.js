import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comApelidos, criarEscudos, enderecoNaWikipedia, nomeInteiro } from '../../js/companheiros/pessoa.js';

test('o nome com o apelido, só para quem tem', () => {
  assert.equal(nomeInteiro({ nome: 'Ronaldo', nasc: 1976, detalhe: 'Fenômeno' }), 'Ronaldo (Fenômeno)');
  assert.equal(nomeInteiro({ nome: 'Neymar', nasc: 1992 }), 'Neymar');
});
test('desafio publicado antes: vale o apelido que está na lista de nomes hoje', () => {
  const lista = { A: { id: 'A', nome: 'Ronaldo', detalhe: 'Fenômeno' }, B: { id: 'B', nome: 'Gil' } };
  const d = comApelidos({ n: 1, resposta: { id: 'A', nome: 'Ronaldo' }, pistas: [{ id: 'B', nome: 'Gil', detalhe: 'Antigo', time: 'X' }, { id: 'C', nome: 'Fora', detalhe: 'Da Lista' }] }, (id) => lista[id] ?? null);
  assert.deepEqual(d, { n: 1, resposta: { id: 'A', nome: 'Ronaldo', detalhe: 'Fenômeno' }, pistas: [{ id: 'B', nome: 'Gil', time: 'X' }, { id: 'C', nome: 'Fora', detalhe: 'Da Lista' }] });
});
test('Wikipédia: português primeiro, depois outras línguas', () => {
  assert.match(enderecoNaWikipedia('Q142794'), /^https:\/\/www\.wikidata\.org\/wiki\/Special:GoToLinkedPage\/ptwiki,enwiki,[a-z,]+\/Q142794$/);
});
test('escudo: imagem com o nome no texto alternativo, ou um escudo neutro', () => {
  const escudos = criarEscudos(['Q1']);
  assert.match(escudos.imagem('Q1', 'Real "B"'), /src="\.\.\/img\/times\/Q1\.png" alt="Real &quot;B&quot;"/);
  assert.match(escudos.imagem('Q1', ''), /alt=""/);
  assert.match(escudos.imagem('Q2', ''), /^<svg/);
  assert.deepEqual([escudos.tem('Q1'), escudos.tem('Q2')], [true, false]);
});
