import test from 'node:test';
import assert from 'node:assert/strict';
import { codificar } from '../../js/mix/grade.js';
import { lerAreas } from '../../js/mix/areas.js';
import { abrirReceita, escreverCodigo, lerCodigo } from '../../js/mix/codigo.js';

// Um escudo com 20 áreas em faixas; a 20 cerca a 19.
const areas = lerAreas({ ...codificar(40, 40, Uint8Array.from({ length: 1600 }, (_, p) => {
  const [x, y] = [p % 40, Math.floor(p / 40)];
  if (x >= 10 && x < 30 && y >= 30 && y < 38) return x >= 15 && x < 25 && y >= 32 && y < 36 ? 19 : 20;
  return Math.floor(y / 2.3) + 1;
})), cores: Array.from({ length: 20 }, () => [1, 2, 3]) });
const areasDe = () => areas;
const peca = (o) => ({ escudo: 'Q18739', areas: [3], x: 250, y: 100, tamanho: 80, giro: 0, espelho: false, ...o });
const receita = {
  base: 'Q80955',
  apagadas: [[1], [19, 20]],
  pecas: [peca(), peca({ x: -150, y: 650, tamanho: 700, giro: 358, espelho: true }), peca({ escudo: 'Q50602-2', areas: [2, 4, 19, 20] }), peca({ escudo: 'Q20855983', areas: [19] }), peca({ escudo: 'Q50602-2', areas: [2, 4, 19, 20], giro: 14 })],
};
const abrir = (texto) => { const fechada = lerCodigo(texto); return fechada && abrirReceita(fechada, areasDe); };
// Este código está em links de verdade se alguém o copiou daqui: a leitura dele não pode mudar.
const FIXO = 'yceT3uo28CYvf0iFBbQ4EQ01kWh7A7wDn1zH7GKNBGFqdS7LMcmrb9OBjBQOYx9CikDIJ0mU6tmFJXIcA1';

test('vai e volta, com apagadas, repetidas, giro, espelho e escudo mais novo', () => {
  assert.deepEqual(abrir(escreverCodigo(receita, areasDe)), receita);
});

test('o código fixo abre a mesma receita para sempre', () => {
  assert.equal(escreverCodigo(receita, areasDe), FIXO);
  assert.deepEqual(abrir(FIXO), receita);
});

test('os escudos do link vêm antes das áreas, para a página saber o que buscar', () => {
  assert.deepEqual(lerCodigo(FIXO).escudos, ['Q80955', 'Q18739', 'Q50602-2', 'Q20855983']);
});

test('aceita o link e a mensagem inteira', () => {
  for (const texto of [`https://exemplo.com/mix/#desafio=${FIXO}`, `De Cabeça · Mix de escudos\nhttps://exemplo.com/mix/#desafio=${FIXO}\n`, `  ${FIXO} `]) assert.deepEqual(abrir(texto), receita);
});

test('um mix de 6 peças cabe em 130 letras', () => {
  const pecas = ['Q18739', 'Q19480', 'Q50602', 'Q8682', 'Q7156', 'Q35933'].map((escudo, k) => peca({ escudo, areas: [k + 1], x: 100 + 40 * k }));
  assert.ok(escreverCodigo({ base: 'Q80955', apagadas: pecas.map((p) => p.areas), pecas }, areasDe).length <= 130);
});

test('letra trocada, pedaço faltando ou outra coisa: recusa', () => {
  for (let k = 0; k < FIXO.length; k++) assert.equal(lerCodigo(FIXO.slice(0, k) + (FIXO[k] === 'a' ? 'b' : 'a') + FIXO.slice(k + 1)), null, `letra ${k}`);
  for (const ruim of ['', 'oi', FIXO.slice(0, -1), FIXO.slice(1), FIXO + FIXO, 'z'.repeat(5000), null, undefined, 'ção']) assert.equal(lerCodigo(ruim), null, String(ruim).slice(0, 20));
});

test('código bem escrito com mix impossível também é recusado', () => {
  const com = (o) => abrir(escreverCodigo({ ...receita, ...o }, areasDe));
  assert.equal(com({ pecas: [peca()] }), null, 'poucos times');
  assert.equal(com({ pecas: Array.from({ length: 25 }, (_, k) => peca({ escudo: `Q${k % 5}7`, x: k })) }), null, 'peças demais');
  assert.equal(com({ pecas: Array.from({ length: 16 }, (_, k) => peca({ escudo: `Q${k + 1}` })) }), null, 'times demais');
  assert.equal(com({ pecas: [peca({ areas: [] }), ...receita.pecas] }), null, 'peça vazia');
  const pequena = lerAreas({ ...codificar(2, 1, Uint8Array.of(1, 2)), cores: [[0, 0, 0], [0, 0, 0]] });
  assert.equal(abrirReceita(lerCodigo(FIXO), () => pequena), null, 'área que não existe');
});
