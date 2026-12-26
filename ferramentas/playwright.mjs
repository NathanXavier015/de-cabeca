// O Playwright já vem instalado no ambiente, fora do projeto: acha onde ele está.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

export async function carregarPlaywright() {
  try { return await import('playwright'); } catch {
    const caminho = execFileSync('node', ['-e', "console.log(require.resolve('playwright'))"], { cwd: '/tmp' }).toString().trim();
    return createRequire(caminho)(caminho);
  }
}
