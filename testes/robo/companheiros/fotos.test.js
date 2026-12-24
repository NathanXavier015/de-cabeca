import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { codigoDaFoto, escolherFoto, lerAjustesDeFotos } from '../../../robo/companheiros/fotos.js';
import { enderecoDoArquivo, nomeDoArquivo } from '../../../robo/companheiros/commons.js';
import { atualizarFotos } from '../../../robo/atualizar-fotos.js';

const foto = (arquivo, o = {}) => ({ arquivo, largura: 800, altura: 1000, tipo: 'image/jpeg', autor: 'Ana', licenca: 'CC BY 4.0', ...o });

test('fica com o retrato e recusa o que não mostra o rosto', () => {
  assert.equal(escolherFoto([foto('Zico 2012.jpg')]).arquivo, 'Zico 2012.jpg');
  for (const nome of ['Zico statue.jpg', 'Estátua do Zico.jpg', 'Zico signature.png', 'Mural del Zico.jpg', 'Zico panini cropped.jpg', 'Flamengo-logo.png', 'Zico 1971 stamp.jpg', 'Team line-up.jpg', 'Túmulo de Zico.jpg']) assert.equal(escolherFoto([foto(nome)]), null, nome);
  for (const nome of ['GRENAL Monumental.jpg', 'Ricardo Zico.jpg', 'Zico, Estadio, 1948.jpg', 'Brasil vs Argentina - Zico.jpg']) assert.ok(escolherFoto([foto(nome)]), nome);
  assert.equal(escolherFoto([foto('A.jpg', { largura: 1600, altura: 1000 })]), null, 'larga demais: costuma ser o time inteiro');
  assert.equal(escolherFoto([foto('A.jpg', { largura: 80 })]), null, 'pequena demais');
  assert.equal(escolherFoto([foto('A.svg', { tipo: 'image/svg+xml' })]), null);
  assert.equal(escolherFoto([]), null);
});
test('entre várias, a em pé; depois, a maior', () => {
  const [deitada, menor, maior] = [foto('D.jpg', { largura: 1200, altura: 1000 }), foto('B.jpg', { largura: 300, altura: 400 }), foto('C.jpg')];
  assert.equal(escolherFoto([deitada, menor, maior]).arquivo, 'C.jpg');
  assert.equal(escolherFoto([maior, menor, deitada]).arquivo, 'C.jpg');
});
test('o código da foto leva a pasta dela no Commons e a largura, se for pequena', () => {
  assert.equal(codigoDaFoto({ arquivo: 'Zico 2012.jpg', largura: 900 }), '97Zico_2012.jpg');
  assert.equal(codigoDaFoto({ arquivo: 'Zico 2012.jpg', largura: 300 }), '97Zico_2012.jpg|300');
  assert.equal(codigoDaFoto({ arquivo: 'zico 2012.jpg', largura: 900 }), '97Zico_2012.jpg', 'no Commons, a primeira letra é sempre maiúscula');
});
test('ajustes à mão', () => {
  const a = lerAjustesDeFotos('acao;jogador;arquivo;motivo\n# nota\ntrocar;Q1;Outra foto.jpg;melhor\nsem;Q2;;é outra pessoa\n');
  assert.deepEqual([[...a.trocar], [...a.sem]], [[['Q1', 'Outra foto.jpg']], ['Q2']]);
  assert.throws(() => lerAjustesDeFotos('trocar;Q1;;'), /fotos\.csv, linha 1 inválida/);
  assert.throws(() => lerAjustesDeFotos('mudar;Q1;A.jpg;'), /inválida/);
});

test('o endereço do arquivo é escrito como no Wikidata, com parênteses e aspas em código', () => {
  const doWikidata = 'http://commons.wikimedia.org/wiki/Special:FilePath/Kak%C3%A1%20%282%29%20-%20Milan%27s%20No.%2022%21.jpg';
  assert.equal(nomeDoArquivo(doWikidata), "Kaká (2) - Milan's No. 22!.jpg");
  assert.equal(enderecoDoArquivo("Kaká_(2) - Milan's No. 22!.jpg"), doWikidata);
});

// ---- O robô, com o Wikidata e a cópia do Commons de mentira ----
const FILE = 'http://commons.wikimedia.org/wiki/Special:FilePath/';
const valor = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
function internet({ fotos, commons }) {
  const pedidos = [];
  const buscar = async (url, { body, headers }) => {
    const consulta = new URLSearchParams(body).get('query');
    pedidos.push({ url, agente: headers['User-Agent'] });
    const linhas = url.includes('wikidata.org')
      ? fotos.filter(([q]) => consulta.includes(`wd:${q} `)).map(([q, nome]) => valor({ q: `http://www.wikidata.org/entity/${q}`, f: FILE + encodeURIComponent(nome) }))
      : commons.filter((c) => consulta.includes(`<${FILE}${encodeURIComponent(c.nome)}>`)).flatMap((c) => {
        const u = FILE + encodeURIComponent(c.nome);
        if (consulta.includes('P170')) return c.autor ? [valor({ u, a: c.autor })] : [];
        if (consulta.includes('P275')) return (c.licencas ?? []).map((l) => valor({ u, a: `http://www.wikidata.org/entity/${l}` }));
        return [valor({ u, l: String(c.l ?? 800), a: String(c.a ?? 1000), t: 'image/jpeg' })];
      });
    return { ok: true, status: 200, text: async () => JSON.stringify({ results: { bindings: linhas } }) };
  };
  return { buscar, pedidos };
}
function pasta({ jogadores = ['Q1', 'Q2', 'Q3'], csv = '', antes } = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'fotos-'));
  mkdirSync(join(raiz, 'dados', 'carreiras'), { recursive: true });
  const gravar = (n, t) => writeFileSync(join(raiz, 'dados', 'carreiras', n), t);
  gravar('jogadores.json', JSON.stringify({ jogadores: Object.fromEntries(jogadores.map((q) => [q, {}])) }));
  gravar('fotos.csv', `acao;jogador;arquivo;motivo\n${csv}`);
  if (antes) gravar('fotos.json', JSON.stringify({ jogadores: antes }));
  return raiz;
}
const lidas = (raiz) => JSON.parse(readFileSync(join(raiz, 'dados', 'carreiras', 'fotos.json'), 'utf8')).jogadores;

test('grava arquivo, largura, autor e licença de quem tem foto', async () => {
  const { buscar, pedidos } = internet({
    fotos: [['Q1', 'Zico 2012.jpg'], ['Q2', 'Pelé.jpg'], ['Q3', 'Estátua.jpg']],
    commons: [{ nome: 'Zico 2012.jpg', autor: '  Ana   Souza ', licencas: ['Q50829104', 'Q14946043'] }, { nome: 'Pelé.jpg', l: 300, a: 400, licencas: ['Q999'] }, { nome: 'Estátua.jpg' }],
  });
  const raiz = pasta();
  assert.deepEqual(await atualizarFotos({ raiz, buscar }), { total: 2, jogadores: 3 });
  assert.deepEqual(lidas(raiz), { Q1: ['Zico 2012.jpg', 800, 'Ana Souza', 'CC BY-SA 3.0'], Q2: ['Pelé.jpg', 300, null, null] });
  assert.ok(pedidos.every((p) => p.agente === 'robo-escalacoes/1.0'));
});
test('os ajustes mandam: outra foto, ou nenhuma', async () => {
  const { buscar } = internet({ fotos: [['Q1', 'Ruim.jpg'], ['Q2', 'Errada.jpg']], commons: [{ nome: 'Ruim.jpg' }, { nome: 'Errada.jpg' }, { nome: 'Boa statue.jpg', l: 3000 }] });
  const raiz = pasta({ csv: 'trocar;Q1;Boa statue.jpg;o dono escolheu\nsem;Q2;;não é ele\n' });
  await atualizarFotos({ raiz, buscar });
  assert.deepEqual(lidas(raiz), { Q1: ['Boa statue.jpg', 3000, null, null] });
});
test('sumiram fotos demais de uma vez: não grava', async () => {
  const antes = Object.fromEntries(['Q1', 'Q2', 'Q3'].map((q) => [q, ['A.jpg', 800, null, null]]));
  const raiz = pasta({ antes });
  const { buscar } = internet({ fotos: [['Q1', 'A.jpg']], commons: [{ nome: 'A.jpg' }] });
  await assert.rejects(atualizarFotos({ raiz, buscar }), /de 3 para 1/);
  assert.deepEqual(lidas(raiz), antes);
});
