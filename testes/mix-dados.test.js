// Confere o que está publicado do Mix de escudos (dados/mix/ e img/mix/). Com a fila vazia, só a lista de chutes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { criarBusca } from '../js/comum/busca.js';
import { diasEntre, somarDias } from '../js/comum/dias.js';
import { desembaralhar } from '../js/comum/embaralho.js';
import { normalizar } from '../js/comum/nomes.js';
import { decodificar, noPonto, paradas, regioes } from '../js/mix/grade.js';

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
    assert.ok(respostas.length >= 4 && respostas.length <= 20, `${data}: ${respostas.length} times`);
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

const abertos = dias.map((data) => {
  const { times: respostas, grade } = desembaralhar(json(`dias/${data}.json`).d);
  return { data, respostas, l: grade.l, a: grade.a, valores: decodificar(grade) };
});

test('pelo teclado, a dica alcança todo time, sem passeio comprido demais', { skip: !indice }, () => {
  for (const { data, respostas, l, a, valores } of abertos) {
    const lista = paradas(valores, l, a);
    respostas.forEach((t, i) => assert.ok(lista.some((p) => p.k === i + 1), `${data}: sem parada para ${t.nome}`));
    assert.ok(lista.length <= 45, `${data}: ${lista.length} paradas`);
  }
});

test('no celular, o toque no meio de uma peça pequena não escolhe o fundo', { skip: !indice }, () => {
  const [LADO, DEDO, PEQUENA] = [328, 10, 75]; // em pontos da tela de 390
  const erradas = [];
  for (const { data, respostas, l, a, valores } of abertos) {
    const caixas = respostas.map(() => [l, a, 0, 0]);
    valores.forEach((k, p) => {
      if (!k) return;
      const [c, x, y] = [caixas[k - 1], p % l, Math.floor(p / l)];
      c[0] = Math.min(c[0], x); c[1] = Math.min(c[1], y); c[2] = Math.max(c[2], x); c[3] = Math.max(c[3], y);
    });
    const naTela = LADO / l;
    caixas.forEach(([x0, y0, x1, y1], i) => {
      if (!i || Math.max(x1 - x0, y1 - y0) * naTela > PEQUENA) return;
      const escolheOFundo = ([u0, v0, u1, v1]) => noPonto(valores, l, a, (u0 + u1) / 2, (v0 + v1) / 2, DEDO / naTela, 1).k === 1;
      if (!escolheOFundo([x0, y0, x1, y1])) return;
      // Se a base passa na frente e corta a peça ao meio, o meio é mesmo da base: vale o meio de cada pedaço grande.
      const pedacos = regioes(valores, l, a).filter((r) => r.k === i + 1);
      const total = pedacos.reduce((soma, r) => soma + r.pontos.length, 0);
      const grandes = pedacos.filter((r) => r.pontos.length >= total / 4);
      if (grandes.length < 2 || grandes.some((r) => escolheOFundo(r.caixa))) erradas.push(`${data} ${respostas[i].nome}`);
    });
  }
  assert.deepEqual(erradas, []);
});

// Como as pessoas chamam as respostas. Se o nome serve para mais de um, a lista abre; nunca conta como outro time.
const COMO_CHAMAM = {
  Q8687: ['Athletic', 'Bilbao', 'Athletic Club', 'Atlético Bilbao'], Q12236: ['Racing', 'Racing Santander', 'Racing de Santander'], Q223566: ['Al Ahli', 'Al-Ahli', 'Al Ahly', 'Al Ahly do Cairo'],
  Q506832: ['Athletico Paranaense', 'Atlético-PR', 'Athletico', 'CAP'], Q20855983: ['FC Cincinnati', 'Cincinnati'], Q204357: ['Los Angeles Galaxy', 'Galaxy'], Q19521: ['St. Etienne', 'Saint Etienne'],
  Q631: ['Inter Milan', 'Inter', 'Inter Milão'], Q75729: ['Sporting de Lisboa', 'Sporting', 'Sporting Portugal'], Q1508285: ['Paissandu', 'Paysandu', 'Papão'], Q522283: ['Red Star', 'Red Star Paris'],
};
test('o jeito comum de chamar uma resposta chega nela', () => {
  const busca = criarBusca(times.clubes.map(([id, nome, apelidos]) => [id, nome, null, apelidos, null]));
  const ruins = Object.entries(COMO_CHAMAM).flatMap(([id, nomes]) => nomes.filter((nome) => {
    const r = busca.resolver(nome);
    return r.tipo === 'ok' ? r.id !== id : !busca.sugerir(nome).some((p) => p.id === id);
  }).map((nome) => `${nome} (${id})`));
  assert.deepEqual(ruins, []);
});
