import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarComplementos } from '../../../robo/carreiras/complementos.js';

const montar = (gente, o = {}) => Object.fromEntries(montarComplementos(gente.map(([id, nome, outros, naPool = true]) => ({ id, nome, outros, naPool })), o));

test('nome repetido: apelido antes de sobrenome, sobrenome antes de nome completo', () => {
  assert.deepEqual(montar([
    ['A', 'Adriano', ['Adriano Leite Ribeiro', 'Adriano Imperador']],
    ['B', 'Adriano', ['Adriano Correia Claro']],
    ['C', 'Adriano', ['Carlos Adriano de Sousa Cruz']],
    ['D', 'Kaká', ['Ricardo Izecson']],
  ]), { A: 'Imperador', B: 'Correia Claro', C: 'Carlos Cruz' });
});
test('nome completo encurtado: sem partículas, sem Júnior', () => {
  assert.deepEqual(montar([['A', 'Paulinho', ['José Paulo Bezerra Maciel Júnior']], ['B', 'Paulinho', ['Paulo Henrique Sampaio Filho']]]), { A: 'José Maciel', B: 'Paulo Sampaio' });
});
test('não sobra partícula solta na ponta', () => {
  assert.deepEqual(montar([['A', 'Douglas Silva', ['Wilson Barros da Silva Douglas']], ['B', 'Douglas Silva', ['Douglas Costa da Silva']]]), { A: 'Wilson Barros', B: 'Costa' });
});
test('o mesmo complemento para dois: vale o nome inteiro', () => {
  assert.deepEqual(montar([['A', 'Dudu', ['Eduardo Lima Silva']], ['B', 'Dudu', ['Eduardo Costa Silva']]]), { A: 'Eduardo Lima Silva', B: 'Eduardo Costa Silva' });
});
test('quem é da pool só se distingue de outro da pool; quem não é, de todos', () => {
  assert.deepEqual(montar([['A', 'Fred', ['Frederico Chaves Guedes']], ['B', 'Fred', ['Frederico Souza']], ['X', 'Fred', ['Frederico Martins'], false]]), { A: 'Frederico Guedes', B: 'Frederico Souza', X: 'Frederico Martins' });
  assert.deepEqual(montar([['A', 'Hulk', ['Givanildo Vieira']], ['X', 'Hulk', ['João Hulk Pereira'], false]]), { X: 'João Pereira' });
});
test('sem outro nome: o país; sem país, nada. O escrito à mão vence', () => {
  const gente = [['A', 'Luis Suárez', ['Luis Alberto Suárez Díaz']], ['B', 'Luis Suárez', []], ['C', 'Luis Suárez', ['Luis Suárez']]];
  assert.deepEqual(montar(gente, { paises: new Map([['B', 'Colômbia']]) }), { A: 'Alberto Díaz', B: 'Colômbia' });
  assert.deepEqual(montar(gente, { aMao: new Map([['A', 'Luisito'], ['C', 'Miramontes']]) }), { A: 'Luisito', C: 'Miramontes' });
});
