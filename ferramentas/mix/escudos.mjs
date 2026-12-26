// Oficina do Mix de escudos: baixa os escudos grandes em img/mix/escudos/. Nunca troca um que já existe: as receitas dependem dos pontos dele.
// Uso: node ferramentas/mix/escudos.mjs Q50602 Q18656-2 …
// Fonte: ferramentas/mix/escudos.csv ou, sem linha lá, o código do clube na ESPN. Um escudo novo de um time que já tem entra como Q18656-2.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { baixar } from '../../robo/atualizar-escudos.js';
import { lerLinhas } from './times.mjs';

const ENDERECOS = {
  espn: (codigo) => `https://a.espncdn.com/i/teamlogos/soccer/500/${codigo}.png`,
  sportsdb: (arquivo) => `https://r2.thesportsdb.com/images/media/team/badge/${arquivo}`,
};

/** @param {string} arquivo  @param {{ times: Object, fontes: string[][] }} o  fontes: [arquivo, fonte, valor, nome] */
export function enderecoDoEscudo(arquivo, { times, fontes }) {
  const time = times[arquivo];
  const [, fonte, valor] = fontes.find(([q]) => q === arquivo) ?? (time?.espn && !time.selecao ? [arquivo, 'espn', time.espn] : []);
  if (!fonte) throw new Error(`${arquivo}: falta a fonte em escudos.csv`);
  if (fonte === 'dono') throw new Error(`${arquivo}: o arquivo é do dono do projeto, não dá para baixar`);
  if (!ENDERECOS[fonte]) throw new Error(`${arquivo}: fonte desconhecida: ${fonte}`);
  return ENDERECOS[fonte](valor);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raiz = fileURLToPath(new URL('../../', import.meta.url));
  const pasta = join(raiz, 'img', 'mix', 'escudos');
  mkdirSync(pasta, { recursive: true });
  const times = JSON.parse(readFileSync(join(raiz, 'dados', 'carreiras', 'times.json'), 'utf8'));
  const fontes = lerLinhas(readFileSync(join(raiz, 'ferramentas', 'mix', 'escudos.csv'), 'utf8'), 'arquivo;fonte;valor;nome');
  const faltam = [...new Set(process.argv.slice(2))].filter((arquivo) => !existsSync(join(pasta, `${arquivo}.png`)));
  const fila = faltam.values();
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (const arquivo of fila) {
      try {
        const imagem = await baixar(enderecoDoEscudo(arquivo, { times, fontes }), { buscar: fetch, esperar: (ms) => new Promise((r) => setTimeout(r, ms)) });
        if (!imagem) throw new Error(`${arquivo}: não veio imagem`);
        writeFileSync(join(pasta, `${arquivo}.png`), imagem);
      } catch (erro) {
        console.error(erro.message);
        process.exitCode = 1;
      }
    }
  }));
  console.log(`${faltam.length} pedidos`);
}
