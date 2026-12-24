// Robô do Companheiros: prepara os desafios dos próximos dias. Só lê arquivos do repositório e só grava no fim.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hojeEmBrasilia } from '../js/companheiros/dias.js';
import { desembaralhar, embaralhar } from '../js/companheiros/embaralho.js';
import { lerAjustes } from './companheiros/ajustes.js';
import { planejar } from './companheiros/planejar.js';
import { criarSorteio } from './companheiros/sorteio.js';

/** Quem dá para chutar: a pool, por fama, e as respostas publicadas que já saíram dela. */
function montarNomes(pool, dias, pessoa) {
  const daPool = new Set(pool.map((j) => j.id));
  const antigas = new Map([...dias.values()].map((d) => d.resposta).filter((r) => !daPool.has(r.id)).map((r) => [r.id, r]));
  return [
    ...pool.map((j) => [j.id, j.nome, j.nasc, j.outros, pessoa(j.id).detalhe ?? null]),
    ...[...antigas.values()].map((r) => [r.id, r.nome, r.nasc, [], r.detalhe ?? null]),
  ];
}

/**
 * @param {{ raiz: string, hoje: string, dias?: number, avisar?: (m: string) => void }} o
 * @returns {{ novos: number, ultimo: string }}
 */
export function prepararDesafios({ raiz, hoje, dias, avisar = () => {} }) {
  const base = (nome) => JSON.parse(readFileSync(join(raiz, 'dados', 'carreiras', nome), 'utf8'));
  const pasta = join(raiz, 'dados', 'companheiros');
  const { jogadores: pool } = base('pool.json');
  const sorteio = criarSorteio({ pool, base: base('jogadores.json'), times: base('times.json'), jogos: base('jogos.json') });
  const ajustes = lerAjustes(readFileSync(join(pasta, 'ajustes.csv'), 'utf8'));

  mkdirSync(join(pasta, 'dias'), { recursive: true });
  const prontos = new Map(readdirSync(join(pasta, 'dias')).filter((f) => f.endsWith('.json')).sort()
    .map((f) => [f.slice(0, -5), desembaralhar(JSON.parse(readFileSync(join(pasta, 'dias', f), 'utf8')).d)]));
  const novos = planejar({ existentes: prontos, hoje, ajustes, sorteio, dias });
  for (const [data, d] of novos) avisar(`${data}: ${prontos.has(data) ? 'refeito' : 'novo'}, ${d.pistas.length} pistas`);

  const todos = new Map([...prontos, ...novos]);
  const datas = [...todos.keys()].sort();
  const arquivos = {
    ...Object.fromEntries([...novos].map(([data, d]) => [`dias/${data}.json`, JSON.stringify({ d: embaralhar(d) })])),
    'nomes.json': `{"jogadores":[\n${montarNomes(pool, todos, sorteio.pessoa).map((j) => JSON.stringify(j)).join(',\n')}\n]}`,
    'indice.json': JSON.stringify({ primeiro: datas[0], ultimo: datas.at(-1) }),
  };
  const mudou = Object.entries(arquivos).filter(([nome, texto]) => !existsSync(join(pasta, nome)) || readFileSync(join(pasta, nome), 'utf8') !== `${texto}\n`);
  for (const [nome, texto] of mudou) writeFileSync(join(pasta, `${nome}.tmp`), `${texto}\n`);
  for (const [nome] of mudou) renameSync(join(pasta, `${nome}.tmp`), join(pasta, nome));
  return { novos: novos.size, ultimo: datas.at(-1) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
    const r = prepararDesafios({ raiz, hoje: hojeEmBrasilia(), avisar: (m) => console.log(m) });
    console.log(`${r.novos} dias novos ou refeitos; prontos até ${r.ultimo}.`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
