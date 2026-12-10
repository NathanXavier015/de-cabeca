import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (n) => readFileSync(new URL(`../.github/workflows/${n}`, import.meta.url), 'utf8');
test('robô semanal (e diário no fim do ano) com permissão de escrita', () => {
  const y = ler('atualizar-dados.yml');
  for (const trecho of ["cron: '17 9 * * 1'", "cron: '17 9 15-31 12 *'", 'workflow_dispatch', 'contents: write', 'group: atualizar-dados', 'node-version: 22', 'ARGUMENTOS: ${{ inputs.argumentos }}'])
    assert.ok(y.includes(trecho), trecho);
  assert.ok(y.indexOf('npm test') < y.indexOf('git commit'), 'testes antes do commit');
  assert.ok(!/run:.*\$\{\{\s*inputs/.test(y), 'entrada do usuário não vai direto no shell');
});
test('testes em cada envio', () => {
  const y = ler('testes.yml');
  assert.ok(y.includes('push') && y.includes('pull_request') && y.includes('npm test'));
});
