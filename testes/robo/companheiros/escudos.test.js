import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { atualizarEscudos } from '../../../robo/atualizar-escudos.js';
import { enderecoDoEscudo, lerFontes } from '../../../robo/companheiros/escudos.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200)]);
const resposta = (corpo, status = 200, cabecalhos = {}) => ({ ok: status === 200, status, headers: new Headers(cabecalhos), arrayBuffer: async () => corpo });
function pasta({ csv = '', times = {}, carreiras = { X: Object.keys(times) } } = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'escudos-'));
  for (const p of ['dados/carreiras', 'dados/companheiros']) mkdirSync(join(raiz, p), { recursive: true });
  writeFileSync(join(raiz, 'dados/carreiras/times.json'), JSON.stringify(times));
  writeFileSync(join(raiz, 'dados/carreiras/escudos.csv'), csv);
  writeFileSync(join(raiz, 'dados/companheiros/carreiras.json'), JSON.stringify(carreiras));
  return raiz;
}
const rodar = async (raiz, responder = () => resposta(PNG)) => {
  const pedidos = [];
  const r = await atualizarEscudos({ raiz, esperar: async () => {}, buscar: async (url) => { pedidos.push(url); return responder(url, pedidos.length); } });
  return { ...r, pedidos, lista: JSON.parse(readFileSync(join(raiz, 'dados/companheiros/escudos.json'), 'utf8')) };
};

test('de onde vem cada imagem: a lista à mão, depois o código da ESPN; seleção, só pela lista', () => {
  const fontes = lerFontes('# nota\ntime;fonte;valor;nome\nQ1;espn;77;Um\nQ2;commons;Flag of Brazil.svg;Brasil\nQ3;nenhum;;Três');
  assert.match(enderecoDoEscudo('Q1', { espn: '5' }, fontes), /soccer\/500\/77\.png/);
  assert.equal(enderecoDoEscudo('Q2', { selecao: true }, fontes), 'https://commons.wikimedia.org/wiki/Special:FilePath/Flag%20of%20Brazil.svg?width=120');
  assert.equal(enderecoDoEscudo('Q3', { espn: '5' }, fontes), null);
  assert.match(enderecoDoEscudo('Q4', { espn: '5' }, fontes), /soccer\/500\/5\.png/);
  assert.equal(enderecoDoEscudo('Q5', { espn: '5', selecao: true }, fontes), null);
  assert.equal(enderecoDoEscudo('Q6', {}, fontes), null);
  assert.throws(() => lerFontes('Q1;espn;;Um'), /escudos.csv, linha 1/);
  assert.throws(() => lerFontes('Q1;site;1;Um'), /escudos.csv, linha 1/);
});
test('baixa só o que falta e publica a lista de quem tem', async () => {
  const raiz = pasta({ times: { Q1: { espn: '1' }, Q2: { espn: '2' }, Q3: {}, Q9: { espn: '9' } }, carreiras: { X: ['Q1', 'Q2'], Y: ['Q3', 'Q1'] } });
  const um = await rodar(raiz);
  assert.deepEqual([um.lista, um.novos, um.pedidos.length], [['Q1', 'Q2'], 2, 2]);
  assert.ok(existsSync(join(raiz, 'img/times/Q1.png')) && !existsSync(join(raiz, 'img/times/Q9.png')));
  assert.deepEqual((await rodar(raiz)).pedidos, []);
});
test('o que não é imagem fica de fora sem derrubar o resto', async () => {
  const raiz = pasta({ times: { Q1: { espn: '1' }, Q2: { espn: '2' }, Q3: { espn: '3' }, Q4: { espn: '4' } } });
  const { lista } = await rodar(raiz, (url) => {
    if (url.includes('/1.png')) return resposta(Buffer.from('<html>'));
    if (url.includes('/2.png')) return resposta(PNG, 404);
    if (url.includes('/3.png')) throw new Error('sem rede');
    return resposta(PNG);
  });
  assert.deepEqual(lista, ['Q4']);
});
test('"nenhum" tira o time da lista mesmo com a imagem já guardada', async () => {
  const raiz = pasta({ times: { Q1: { espn: '1' } } });
  await rodar(raiz);
  writeFileSync(join(raiz, 'dados/carreiras/escudos.csv'), 'Q1;nenhum;;Um');
  assert.deepEqual((await rodar(raiz)).lista, []);
});
test('o site pede calma (429): espera e tenta de novo', async () => {
  const raiz = pasta({ times: { Q1: { espn: '1' } } });
  const { lista, pedidos } = await rodar(raiz, (_u, vez) => (vez < 3 ? resposta(PNG, 429, { 'retry-after': '1' }) : resposta(PNG)));
  assert.deepEqual([lista, pedidos.length], [['Q1'], 3]);
});
