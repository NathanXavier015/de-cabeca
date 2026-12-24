// Robô do Companheiros: prepara os desafios dos próximos dias e os elencos que a tela de criar usa. Só lê arquivos do
// repositório e só grava no fim.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hojeEmBrasilia } from '../js/companheiros/dias.js';
import { desembaralhar, embaralhar } from '../js/companheiros/embaralho.js';
import { pastaDoCredito } from '../js/companheiros/fotos.js';
import { lerAjustes } from './companheiros/ajustes.js';
import { montarElencos } from './companheiros/elencos.js';
import { codigoDaFoto } from './companheiros/fotos.js';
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

/** O autor e a licença de cada foto, em arquivos pequenos: só se lê o de quem teve a foto ampliada. */
function montarCreditos(fotos) {
  const pastas = {};
  for (const [id, [, , autor, licenca]] of fotos) (pastas[`creditos/${pastaDoCredito(id)}.json`] ??= {})[id] = [autor, licenca];
  return pastas;
}

const emLinhas = (o) => `{\n${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}`;

/**
 * @param {{ raiz: string, hoje: string, dias?: number, avisar?: (m: string) => void }} o
 * @returns {{ novos: number, ultimo: string }}
 */
export function prepararDesafios({ raiz, hoje, dias, avisar = () => {} }) {
  const base = (nome) => JSON.parse(readFileSync(join(raiz, 'dados', 'carreiras', nome), 'utf8'));
  const pasta = join(raiz, 'dados', 'companheiros');
  const { jogadores: pool } = base('pool.json');
  const dados = { pool, base: base('jogadores.json'), times: base('times.json'), jogos: base('jogos.json'), torneios: base('torneios.json') };
  const coletadas = existsSync(join(raiz, 'dados', 'carreiras', 'fotos.json')) ? base('fotos.json').jogadores : {};
  dados.fotos = Object.fromEntries(Object.entries(coletadas).map(([id, [arquivo, largura]]) => [id, codigoDaFoto({ arquivo, largura })]));
  const sorteio = criarSorteio(dados);
  const ajustes = lerAjustes(readFileSync(join(pasta, 'ajustes.csv'), 'utf8'));

  for (const p of ['dias', 'times', 'creditos']) mkdirSync(join(pasta, p), { recursive: true });
  const prontos = new Map(readdirSync(join(pasta, 'dias')).filter((f) => f.endsWith('.json')).sort()
    .map((f) => [f.slice(0, -5), desembaralhar(JSON.parse(readFileSync(join(pasta, 'dias', f), 'utf8')).d)]));
  const novos = planejar({ existentes: prontos, hoje, ajustes, sorteio, dias });
  for (const [data, d] of novos) avisar(`${data}: ${prontos.has(data) ? 'refeito' : 'novo'}, ${d.pistas.length} pistas`);

  const elencos = montarElencos(dados);
  const noJogo = new Set([...pool.map((j) => j.id), ...Object.values(elencos.times).flatMap((t) => Object.keys(t.jogadores))]);
  const comFoto = pool.filter((j) => dados.fotos[j.id]).map((j) => [j.id, dados.fotos[j.id]]);
  const todos = new Map([...prontos, ...novos]);
  const datas = [...todos.keys()].sort();
  const arquivos = {
    ...Object.fromEntries([...novos].map(([data, d]) => [`dias/${data}.json`, JSON.stringify({ d: embaralhar(d) })])),
    'nomes.json': `{"jogadores":[\n${montarNomes(pool, todos, sorteio.pessoa).map((j) => JSON.stringify(j)).join(',\n')}\n]}`,
    ...Object.fromEntries(Object.entries(elencos.times).map(([id, { jogadores, ...time }]) => [`times/${id}.json`, `${JSON.stringify(time).slice(0, -1)},"jogadores":${emLinhas(jogadores)}}`])),
    'fotos.json': emLinhas(Object.fromEntries(comFoto)),
    ...Object.fromEntries(Object.entries(montarCreditos(Object.entries(coletadas).filter(([id]) => noJogo.has(id)))).map(([nome, creditos]) => [nome, emLinhas(creditos)])),
    'carreiras.json': emLinhas(elencos.carreiras),
    'indice.json': JSON.stringify({ primeiro: datas[0], ultimo: datas.at(-1) }),
  };
  const mudou = Object.entries(arquivos).filter(([nome, texto]) => !existsSync(join(pasta, nome)) || readFileSync(join(pasta, nome), 'utf8') !== `${texto}\n`);
  for (const [nome, texto] of mudou) writeFileSync(join(pasta, `${nome}.tmp`), `${texto}\n`);
  for (const [nome] of mudou) renameSync(join(pasta, `${nome}.tmp`), join(pasta, nome));
  for (const p of ['times', 'creditos']) for (const f of readdirSync(join(pasta, p))) if (!(`${p}/${f}` in arquivos)) rmSync(join(pasta, p, f));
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
