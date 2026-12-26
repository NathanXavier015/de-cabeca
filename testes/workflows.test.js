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
  for (const linha of y.split('\n').filter((l) => /inputs\./.test(l) && !l.trim().startsWith('#')))
    assert.match(linha, /^\s+ARGUMENTOS: /, `entrada só em env: ${linha}`);
  assert.ok(y.includes('set -f'));
  assert.ok(y.includes('ref: ${{ github.event.repository.default_branch }}'));
  assert.ok(y.includes('git pull --rebase origin "$RAMO"') && y.includes('git push origin HEAD:"$RAMO"'));
});
test('testes em cada envio', () => {
  const y = ler('testes.yml');
  assert.ok(y.includes('push') && y.includes('pull_request') && y.includes('npm test'));
});
test('robô mensal das carreiras: mesma fila do outro, testes antes do commit', () => {
  const y = ler('atualizar-carreiras.yml');
  for (const trecho of ["cron: '43 7 6 * *'", 'workflow_dispatch', 'contents: write', 'group: atualizar-dados', 'cancel-in-progress: false', 'node-version: 22', 'node robo/atualizar-carreiras.js', 'ref: ${{ github.event.repository.default_branch }}', 'git add dados/carreiras'])
    assert.ok(y.includes(trecho), trecho);
  assert.ok(y.indexOf('npm test') < y.indexOf('git commit'), 'testes antes do commit');
  assert.ok(y.includes('git pull --rebase origin "$RAMO"') && y.includes('git push origin HEAD:"$RAMO"'));
});
test('aviso da fila do mix: só lê o projeto e abre issue', () => {
  const y = ler('conferir-mix.yml');
  for (const trecho of ["cron: '23 9 * * 5'", 'workflow_dispatch', 'issues: write', 'contents: read', 'node-version: 22', 'node robo/conferir-fila-do-mix.js', 'GH_TOKEN: ${{ github.token }}'])
    assert.ok(y.includes(trecho), trecho);
  assert.ok(!y.includes('contents: write'));
});
