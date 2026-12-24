// testes/imagem.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMATOS } from '../js/comum/desenho.js';
import { nomeDoArquivo } from '../js/escalacoes/compartilhar.js';
import { linhasDoResumo } from '../js/escalacoes/imagem.js';
import { analisar } from '../js/escalacoes/analise.js';
import { jogoPadrao } from './apoio/jogo.js';

test('formatos', () => {
  assert.deepEqual(FORMATOS, { story: { w: 1080, h: 1920 }, post: { w: 1080, h: 1350 } });
});
test('linhas de destaque da imagem', () => {
  const { clube, resultado } = jogoPadrao();
  assert.deepEqual(linhasDoResumo(analisar(resultado, clube), clube), ['Mais lembrada: 2017 (5/11)', 'Mais esquecida: 2018 (3/11)', 'Esquecido de peso: Leonardo Silva']);
  const tudo = jogoPadrao(2018, 2018, ['Victor', 'Leonardo Silva', 'Emerson', 'Iago Maidana', 'Fábio Santos', 'Elias', 'Cazares', 'Adilson', 'Luan', 'Ricardo Oliveira', 'Otero']);
  assert.deepEqual(linhasDoResumo(analisar(tudo.resultado, tudo.clube), tudo.clube), []);
});
test('sem acertos em nenhuma temporada: sem linhas de mais lembrada/esquecida', () => {
  const nada = jogoPadrao(2016, 2018, []);
  const linhas = linhasDoResumo(analisar(nada.resultado, nada.clube), nada.clube);
  assert.ok(linhas.every((l) => !/^Mais (lembrada|esquecida)/.test(l)));
});
test('nome do arquivo', () => {
  assert.equal(nomeDoArquivo({ sigla: 'CAM', de: 2016, ate: 2018 }), 'de-cabeca-escalacoes-CAM-2016-2018.png');
});
