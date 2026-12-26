// Robô dos escudos: baixa a imagem dos times do Companheiros que ainda não têm uma em img/times/ e publica a lista de quem tem.
// Imagem que não veio fica para a próxima vez: a tela mostra o nome do time.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { enderecoDoEscudo, lerFontes } from './companheiros/escudos.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const PEQUENO_DEMAIS = 100; // a ESPN às vezes devolve um arquivo vazio
const TENTATIVAS = 4;
const POR_VEZ = 4;

export async function baixar(url, { buscar, esperar }) {
  for (let vez = 1; vez <= TENTATIVAS; vez++) {
    const r = await buscar(url, { headers: { 'User-Agent': 'robo-escalacoes/1.0' }, signal: AbortSignal.timeout(20_000) });
    if (r.status === 429 || r.status >= 500) {
      await esperar(1000 * (Number(r.headers.get('retry-after')) || 5 * vez));
      continue;
    }
    const corpo = r.ok ? Buffer.from(await r.arrayBuffer()) : null;
    return corpo && corpo.length > PEQUENO_DEMAIS && corpo.subarray(0, 4).equals(PNG) ? corpo : null;
  }
  return null;
}

/**
 * @param {{ raiz: string, buscar?: typeof fetch, esperar?: (ms: number) => Promise<void>, avisar?: (m: string) => void }} o
 * @returns {Promise<{ novos: number, total: number, semImagem: number }>}
 */
export async function atualizarEscudos({ raiz, buscar = fetch, esperar = (ms) => new Promise((r) => setTimeout(r, ms)), avisar = () => {} }) {
  const ler = (...nome) => readFileSync(join(raiz, 'dados', ...nome), 'utf8');
  const times = JSON.parse(ler('carreiras', 'times.json'));
  const fontes = lerFontes(ler('carreiras', 'escudos.csv'));
  const pasta = join(raiz, 'img', 'times');
  const arquivo = (id) => join(pasta, `${id}.png`);
  const doJogo = [...new Set(Object.values(JSON.parse(ler('companheiros', 'carreiras.json'))).flat())].filter((id) => times[id]).sort();
  const comFonte = doJogo.map((id) => [id, enderecoDoEscudo(id, times[id], fontes)]).filter(([, url]) => url);
  const faltam = comFonte.filter(([id]) => !existsSync(arquivo(id)));

  mkdirSync(pasta, { recursive: true });
  let novos = 0;
  const fila = faltam.values();
  await Promise.all(Array.from({ length: POR_VEZ }, async () => {
    for (const [id, url] of fila) {
      const imagem = await baixar(url, { buscar, esperar }).catch(() => null);
      if (!imagem) avisar(`sem imagem: ${times[id].nome} (${id})`);
      else {
        writeFileSync(arquivo(id), imagem);
        novos++;
      }
    }
  }));
  const lista = comFonte.map(([id]) => id).filter((id) => existsSync(arquivo(id)));
  writeFileSync(join(raiz, 'dados', 'companheiros', 'escudos.json'), `${JSON.stringify(lista)}\n`);
  return { novos, total: lista.length, semImagem: doJogo.length - lista.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const r = await atualizarEscudos({ raiz: join(dirname(fileURLToPath(import.meta.url)), '..'), avisar: (m) => console.log(m) });
    console.log(`${r.novos} imagens novas; ${r.total} times com imagem, ${r.semImagem} sem.`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
