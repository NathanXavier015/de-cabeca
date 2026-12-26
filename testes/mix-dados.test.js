// Confere o que está publicado do Mix de escudos (dados/mix/ e img/mix/). Com a fila vazia, só a lista de chutes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { diasEntre, somarDias } from '../js/comum/dias.js';
import { desembaralhar } from '../js/comum/embaralho.js';
import { normalizar } from '../js/comum/nomes.js';
import { decodificar } from '../js/mix/grade.js';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const json = (nome) => JSON.parse(readFileSync(`${RAIZ}dados/mix/${nome}`, 'utf8'));
const times = json('times.json');
const indice = existsSync(`${RAIZ}dados/mix/indice.json`) ? json('indice.json') : null;
const dias = [];
if (indice) for (let d = indice.primeiro; d <= indice.ultimo; d = somarDias(d, 1)) dias.push(d);

test('lista de chutes: nomes sem repetição e ids sem repetição', () => {
  for (const tipo of ['clubes', 'selecoes']) {
    const lista = times[tipo];
    assert.ok(lista.length > 50, tipo);
    assert.equal(new Set(lista.map(([id]) => id)).size, lista.length);
    const nomes = new Map();
    for (const [id, nome] of lista) {
      const chave = normalizar(nome);
      assert.ok(chave && !nomes.has(chave), `${tipo}: "${nome}" em ${id} e ${nomes.get(chave)}`);
      nomes.set(chave, id);
    }
  }
});

test('um arquivo por dia da fila, e nenhum a mais', { skip: !indice }, () => {
  assert.deepEqual(readdirSync(`${RAIZ}dados/mix/dias`).sort(), dias.map((d) => `${d}.json`));
});

test('cada dia está inteiro', { skip: !indice }, () => {
  for (const data of dias) {
    const dia = json(`dias/${data}.json`);
    const n = diasEntre(indice.primeiro, data) + 1;
    assert.equal(dia.n, n, data);
    assert.equal(dia.imagem, `${String(n).padStart(4, '0')}.webp`, data);
    assert.ok(existsSync(`${RAIZ}img/mix/dias/${dia.imagem}`), dia.imagem);
    const { times: respostas, grade } = desembaralhar(dia.d);
    assert.ok(respostas.length >= 5 && respostas.length <= 16, `${data}: ${respostas.length} times`);
    const naLista = new Map(times[dia.tipo].map(([id, nome]) => [id, nome]));
    const contagem = new Array(respostas.length + 1).fill(0);
    decodificar(grade).forEach((v) => { contagem[v]++; });
    assert.equal(contagem.length, respostas.length + 1, `${data}: valor de grade sem time`);
    respostas.forEach((t, i) => {
      assert.equal(naLista.get(t.id), t.nome, `${data}: ${t.nome} (${t.id}) na lista de ${dia.tipo}`);
      assert.ok(contagem[i + 1] >= 40, `${data}: ${t.nome} quase não aparece`);
      assert.ok(t.pecas, `${data}: ${t.nome} sem peças`);
      const png = readFileSync(`${RAIZ}img/mix/escudos/${t.escudo}`);
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [t.origem.l, t.origem.a], `${data}: origem de ${t.nome}`);
      assert.ok(decodificar(t.origem).includes(1), `${data}: origem vazia de ${t.nome}`);
    });
  }
});
