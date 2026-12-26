import test from 'node:test';
import assert from 'node:assert/strict';
import { criarNomes, lerLinhas, montarTimes } from '../../../ferramentas/mix/times.mjs';

const base = {
  times: {
    Q1: { nome: 'Um FC', selecao: false }, Q2: { nome: 'Dois Luneng', selecao: false }, Q3: { nome: 'Sem Escudo', selecao: false }, Q9: { nome: 'Nove', selecao: false },
    Q164089: { nome: 'Seleção Mexicana', selecao: true }, Q166776: { nome: 'Seleção Belga', selecao: true }, Q189275: { nome: 'Seleção Soviética', selecao: true },
  },
  comEscudo: ['Q1', 'Q2', 'Q164089'],
  // por fama: o primeiro jogador é o mais famoso
  carreiras: { J1: ['Q2', 'Q166776'], J2: ['Q2', 'Q1', 'Q164089'], J3: ['Q1', 'Q3', 'Q164089'], J4: ['Q164089'] },
  apelidos: [['Q2', 'Dois, Duo', 'Dois Taishan'], ['Q1', 'Uno', '']],
  selecoes: [['Q166776', 'Bélgica', ''], ['Q164089', 'México', 'Tri']],
  respostas: ['Q9'],
};

test('lista de chutes: todos com escudo, mais as respostas, por fama, seleções com nome de país', () => {
  const r = montarTimes(base);
  assert.deepEqual(r.clubes, [['Q2', 'Dois Taishan', ['Dois', 'Duo', 'Dois Luneng']], ['Q1', 'Um FC', ['Uno']], ['Q9', 'Nove', []]], 'Q9 não tem escudo, mas é resposta; o nome antigo continua valendo');
  assert.deepEqual(r.selecoes, [['Q164089', 'México', ['Tri', 'Seleção Mexicana']], ['Q166776', 'Bélgica', ['Seleção Belga']]], 'fora da lista de seleções, não entra');
});

test('nome repetido na lista é recusado', () => {
  assert.throws(() => montarTimes({ ...base, apelidos: [['Q2', '', 'um fc']] }), /nome repetido: um fc \(Q2 e Q1\)|nome repetido: Um FC \(Q1 e Q2\)/);
});

test('nome de cada time: o da lista, o do país ou o da base', () => {
  const nome = criarNomes(base);
  assert.deepEqual(['Q2', 'Q1', 'Q164089', 'Q77'].map(nome), ['Dois Taishan', 'Um FC', 'México', undefined]);
});

test('linhas do csv: sem cabeçalho, comentário e vazio', () => {
  assert.deepEqual(lerLinhas('# nota\ntime;apelidos;nome\n\nQ1; a, b ;\n', 'time;apelidos;nome'), [['Q1', 'a, b', '']]);
  assert.throws(() => lerLinhas('Q1;a;b\n', 'time;apelidos;nome'), /cabeçalho/);
  assert.throws(() => lerLinhas('time;apelidos;nome\nQ1;a\n', 'time;apelidos;nome'), /linha 2/);
});
