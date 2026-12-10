// Roda todas as verificações de tela (testes/tela/*.mjs), uma de cada vez. Uso: npm run tela
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PASTA = fileURLToPath(new URL('.', import.meta.url));
const FORA = new Set(['apoio.mjs', 'todas.mjs', 'capturas.mjs']);
const arquivos = readdirSync(PASTA).filter((a) => a.endsWith('.mjs') && !FORA.has(a)).sort();

let falhou = false;
for (const arquivo of arquivos) {
  const r = spawnSync(process.execPath, [join(PASTA, arquivo)], { stdio: 'inherit' });
  if (r.status !== 0) falhou = true;
}
process.exit(falhou ? 1 : 0);
