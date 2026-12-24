import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarDump, cadaLinha, criarPedido } from '../../../robo/carreiras/dump.js';

const bz = (s) => execFileSync('bzip2', ['-c'], { input: s });
const pagina = (t, texto) => `<page>\n<title>${t.replace(/&/g, '&amp;')}</title>\n<ns>0</ns>\n<text bytes="1" xml:space="preserve">${texto.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>\n</page>\n`;

// Um dump de mentira: dois blocos de páginas, o índice e a tabela de redirecionamentos.
function dumpFalso() {
  const b1 = bz(pagina('Prêmio A', '| [[Zico]] <ref>x</ref>') + pagina('Antigo', '#REDIRECIONAMENTO [[Meio]]'));
  const b2 = bz(pagina('Meio', '#REDIRECT [[Prêmio B]]') + pagina('Prêmio B', '| [[Tom & Jerry]]'));
  const b3 = bz(pagina('Fim', 'x') + '</mediawiki>');
  const inicio = 100;
  const corpo = Buffer.concat([Buffer.alloc(inicio), b1, b2, b3]);
  const indice = bz([`${inicio}:1:Prêmio A`, `${inicio}:2:Antigo`, `${inicio + b1.length}:3:Meio`, `${inicio + b1.length}:4:Prêmio B`, `${inicio + b1.length}:5:Kaká Leite`, `${inicio + b1.length}:6:D'Alessandro (velho)`, `${inicio + b1.length + b2.length}:7:Fim`].join('\n') + '\n');
  const sql = gzipSync("-- cabeçalho\nINSERT INTO `redirect` VALUES (2,0,'Meio','',''),(3,0,'Prêmio_B','','');\nINSERT INTO `redirect` VALUES\n(5,0,'Kaká','','História'),\n(6,0,'Andrés_D\\'Alessandro','',''),(9,4,'Wikipédia:X','','');\n");
  const pedidos = [];
  const buscar = async (url, { headers }) => {
    pedidos.push({ url, faixa: headers.Range ?? null, agente: headers['User-Agent'] });
    let dados = url.includes('index') ? indice : url.includes('redirect') ? sql : corpo;
    if (headers.Range) {
      const [, a, b] = /bytes=(\d+)-(\d*)/.exec(headers.Range);
      dados = corpo.subarray(Number(a), b ? Number(b) + 1 : undefined);
    }
    return new Response(dados, { status: headers.Range ? 206 : 200 });
  };
  return { dump: criarDump({ wiki: 'ptwiki', pasta: mkdtempSync(join(tmpdir(), 'dump-')), buscar, esperar: async () => {} }), pedidos };
}

test('páginas pelo título, baixando só a faixa do bloco', async () => {
  const { dump, pedidos } = dumpFalso();
  const p = await dump.paginas(['Prêmio A', 'Prêmio B', 'Não existe']);
  assert.deepEqual([...p], [['Prêmio A', '| [[Zico]] <ref>x</ref>'], ['Prêmio B', '| [[Tom & Jerry]]']]);
  assert.equal(pedidos.filter((x) => x.faixa).length, 1, 'blocos vizinhos vão num pedido só');
  assert.equal((await dump.paginas(['Fim'])).get('Fim'), 'x', 'o último bloco não tem fim conhecido');
  assert.ok(pedidos.every((x) => x.agente === 'robo-escalacoes/1.0' && x.url.startsWith('https://dumps.wikimedia.org/ptwiki/latest/')));
});
test('página que virou redirecionamento, mesmo em cadeia, traz o texto do destino', async () => {
  const { dump } = dumpFalso();
  assert.equal((await dump.paginas(['Antigo'])).get('Antigo'), '| [[Tom & Jerry]]');
});
test('resolver: título antigo -> atual; título que não é redirecionamento fica de fora', async () => {
  const { dump } = dumpFalso();
  assert.deepEqual([...await dump.resolver(['Antigo', 'Kaká Leite', 'Prêmio A', "D'Alessandro (velho)"])],
    [['Antigo', 'Meio'], ['Kaká Leite', 'Kaká'], ["D'Alessandro (velho)", "Andrés D'Alessandro"]]);
});
test('apontamPara: todos os títulos que levam a um artigo', async () => {
  const { dump } = dumpFalso();
  assert.deepEqual([...await dump.apontamPara(['Kaká', "Andrés D'Alessandro"])], [['Kaká Leite', 'Kaká'], ["D'Alessandro (velho)", "Andrés D'Alessandro"]]);
});
test('índice baixado uma vez só', async () => {
  const { dump, pedidos } = dumpFalso();
  await dump.paginas(['Prêmio A']);
  await dump.resolver(['Antigo']);
  assert.equal(pedidos.filter((x) => x.url.includes('index')).length, 1);
});
test('falha da Wikimedia vira erro com o arquivo', async () => {
  const dump = criarDump({ wiki: 'ptwiki', pasta: mkdtempSync(join(tmpdir(), 'dump-')), buscar: async () => new Response('x', { status: 503 }), esperar: async () => {} });
  await assert.rejects(dump.paginas(['X']), /Wikimedia falhou: 503 .*index/);
});
test('linhas de um fluxo, mesmo com acento e linha partidos entre pedaços', async () => {
  const dados = Buffer.from('Atlético\nSão Paulo\nfim sem quebra');
  const linhas = [];
  await cadaLinha([dados.subarray(0, 5), dados.subarray(5, 12), dados.subarray(12)], (l) => linhas.push(l));
  assert.deepEqual(linhas, ['Atlético', 'São Paulo', 'fim sem quebra']);
});
test('extrair: guarda só o que interessa de cada página', async () => {
  const { dump } = dumpFalso();
  assert.deepEqual([...await dump.paginas(['Prêmio A', 'Antigo'], (t) => t.length)], [['Prêmio A', 23], ['Antigo', 17]]);
});
test('conexão que cai no meio do corpo: pede de novo', async () => {
  let n = 0;
  const buscar = async () => ({ ok: true, status: 206, arrayBuffer: async () => { if (++n < 3) throw new Error('terminated'); return new ArrayBuffer(4); } });
  const esperas = [];
  const pedir = criarPedido({ buscar, esperar: async (ms) => { esperas.push(ms); } });
  assert.equal((await pedir('https://x', '0-3', (r) => r.arrayBuffer())).byteLength, 4);
  assert.equal(esperas.length, 2);
  n = -9;
  await assert.rejects(pedir('https://x', '0-3', (r) => r.arrayBuffer()), /Wikimedia falhou: terminated/);
});
