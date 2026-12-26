// Oficina do Mix de escudos: baixa os escudos grandes em img/mix/escudos/. Nunca troca um que já existe: as receitas dependem dos pontos dele.
// Uso: node ferramentas/mix/escudos.mjs Q50602 Q18656-2 …
// Fonte: ferramentas/mix/escudos.csv; sem linha lá, a do escudo pequeno (dados/carreiras/escudos.csv) ou o código do clube na ESPN. Um escudo novo de um time que já tem entra como Q18656-2.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { baixar } from '../../robo/atualizar-escudos.js';
import { lerLinhas } from './times.mjs';

const ENDERECOS = {
  espn: (codigo) => `https://a.espncdn.com/i/teamlogos/soccer/500/${codigo}.png`,
  commons: (arquivo) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(arquivo)}?width=500`, // só há larguras fixas; esta é uma
  sportsdb: (arquivo) => `https://r2.thesportsdb.com/images/media/team/badge/${arquivo}`,
};

/** @param {string} arquivo  @param {{ times: Object, fontes: string[][], pequenos?: string[][] }} o  fontes e pequenos: [arquivo, fonte, valor, nome] */
export function enderecoDoEscudo(arquivo, { times, fontes, pequenos = [] }) {
  const time = times[arquivo];
  const daqui = (linhas) => linhas.find(([q]) => q === arquivo);
  const [, fonte, valor] = daqui(fontes) ?? (time?.selecao ? [] : daqui(pequenos) ?? (time?.espn ? [arquivo, 'espn', time.espn] : []));
  if (!fonte || fonte === 'nenhum') throw new Error(`${arquivo}: falta a fonte em escudos.csv`);
  if (fonte === 'dono') throw new Error(`${arquivo}: o arquivo é do dono do projeto, não dá para baixar`);
  if (!ENDERECOS[fonte]) throw new Error(`${arquivo}: fonte desconhecida: ${fonte}`);
  return ENDERECOS[fonte](valor);
}

/** Baixa os que ainda não existem. @param {string} raiz  @param {string[]} arquivos  @returns {Promise<{ pedidos: number, falhas: string[] }>} */
export async function baixarEscudos(raiz, arquivos) {
  const pasta = join(raiz, 'img', 'mix', 'escudos');
  mkdirSync(pasta, { recursive: true });
  const ler = (...nome) => readFileSync(join(raiz, ...nome), 'utf8');
  const times = JSON.parse(ler('dados', 'carreiras', 'times.json'));
  const fontes = lerLinhas(ler('ferramentas', 'mix', 'escudos.csv'), 'arquivo;fonte;valor;nome');
  const pequenos = lerLinhas(ler('dados', 'carreiras', 'escudos.csv'), 'time;fonte;valor;nome');
  const faltam = [...new Set(arquivos)].filter((arquivo) => !existsSync(join(pasta, `${arquivo}.png`)));
  const falhas = [];
  const fila = faltam.values();
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (const arquivo of fila) {
      try {
        const imagem = await baixar(enderecoDoEscudo(arquivo, { times, fontes, pequenos }), { buscar: fetch, esperar: (ms) => new Promise((r) => setTimeout(r, ms)) });
        if (!imagem) throw new Error(`${arquivo}: não veio imagem`);
        writeFileSync(join(pasta, `${arquivo}.png`), imagem);
      } catch (erro) {
        falhas.push(erro.message);
      }
    }
  }));
  return { pedidos: faltam.length, falhas };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { pedidos, falhas } = await baixarEscudos(fileURLToPath(new URL('../../', import.meta.url)), process.argv.slice(2));
  falhas.forEach((f) => console.error(f));
  if (falhas.length) process.exitCode = 1;
  console.log(`${pedidos} pedidos`);
}
