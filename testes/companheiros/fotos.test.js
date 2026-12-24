import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarFotos, enderecoDaFoto, entregaAResposta, licencaDaFoto, paginaDaFoto } from '../../js/companheiros/fotos.js';

test('endereço: a miniatura pedida ou, se a foto for menor, ela mesma', () => {
  assert.equal(enderecoDaFoto('97Zico_2012.jpg', 250), 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Zico_2012.jpg/250px-Zico_2012.jpg');
  assert.equal(enderecoDaFoto('97Zico_2012.jpg|300', 250), 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Zico_2012.jpg/250px-Zico_2012.jpg');
  assert.equal(enderecoDaFoto('97Zico_2012.jpg|250', 250), 'https://upload.wikimedia.org/wikipedia/commons/9/97/Zico_2012.jpg');
  assert.match(enderecoDaFoto('a1Kaká_(2)?.jpg', 120), /\/Kak%C3%A1_\(2\)%3F\.jpg\/120px-Kak%C3%A1_\(2\)%3F\.jpg$/);
  assert.equal(paginaDaFoto('97Zico_2012.jpg|300'), 'https://commons.wikimedia.org/wiki/File:Zico_2012.jpg');
});
test('licença com o endereço do texto dela', () => {
  assert.deepEqual(licencaDaFoto('CC BY-SA 4.0'), { nome: 'CC BY-SA 4.0', href: 'https://creativecommons.org/licenses/by-sa/4.0/' });
  assert.deepEqual(licencaDaFoto('CC BY 3.0 BR'), { nome: 'CC BY 3.0 BR', href: 'https://creativecommons.org/licenses/by/3.0/br/' });
  assert.deepEqual(licencaDaFoto('CC0'), { nome: 'CC0', href: 'https://creativecommons.org/publicdomain/zero/1.0/' });
  assert.deepEqual(licencaDaFoto('Domínio público'), { nome: 'Domínio público', href: null });
  assert.equal(licencaDaFoto(null), null);
});
test('foto cujo arquivo traz o nome do misterioso não aparece durante a partida', () => {
  const messi = { nome: 'Lionel Messi' };
  assert.equal(entregaAResposta('00Messi_and_Suarez_2015.jpg', messi, { nome: 'Luis Suárez' }), true);
  assert.equal(entregaAResposta('00Luis_Suárez_2015.jpg', messi, { nome: 'Luis Suárez' }), false);
  assert.equal(entregaAResposta('00Thiago_Silva_2015.jpg', { nome: 'David Silva' }, { nome: 'Thiago Silva' }), false, 'o sobrenome é dele também');
  assert.equal(entregaAResposta('00Gio_no_treino.jpg', { nome: 'Gio' }, { nome: 'Fred' }), true);
  assert.equal(entregaAResposta('00Real_Sociedad.jpg', { nome: 'Leo' }, { nome: 'Fred' }), false, 'só palavra inteira');
});
test('quadro: foto, botão que amplia ou silhueta', () => {
  const fotos = criarFotos({ Q1: '97Zico_2012.jpg' });
  const zico = { id: 'Q1', nome: 'Zico' };
  assert.match(fotos.quadro(zico), /^<span class="foto"[^>]*><img src="https:\/\/upload[^"]+\/120px-Zico_2012\.jpg" alt=""/);
  const botao = fotos.quadro(zico, { largura: 250, amplia: true });
  assert.match(botao, /^<button type="button" class="foto" data-foto="97Zico_2012\.jpg" data-id="Q1" data-nome="Zico" aria-label="Ampliar a foto de Zico"/);
  assert.match(botao, /250px/);
  assert.doesNotMatch(fotos.quadro({ id: 'Q2', nome: 'Sem Foto' }, { amplia: true }), /<img|<button/);
  assert.match(fotos.quadro({ id: 'Q3', nome: 'De Fora', foto: '00De_Fora.jpg' }), /De_Fora/, 'fora da lista: vale a do arquivo do time');
  assert.deepEqual([fotos.tem(zico), fotos.tem({ id: 'Q2' })], [true, false]);
  assert.doesNotMatch(fotos.quadro(zico, { esconder: true, amplia: true }), /<img|<button/);
});
test('foto que não abriu descansa meio minuto antes de ser pedida de novo', () => {
  let agora = 0;
  const fotos = criarFotos({ Q1: '97Zico_2012.jpg' }, () => agora);
  const zico = { id: 'Q1', nome: 'Zico' };
  fotos.naoAbriu(enderecoDaFoto('97Zico_2012.jpg', 250));
  assert.doesNotMatch(fotos.quadro(zico, { largura: 250, amplia: true }), /<img|<button/);
  assert.match(fotos.quadro(zico), /<img/, 'as outras larguras continuam');
  agora = 30_001;
  assert.match(fotos.quadro(zico, { largura: 250, amplia: true }), /<button.*<img/s);
});
