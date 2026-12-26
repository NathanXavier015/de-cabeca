// Oficina do Mix de escudos: prepara os escudos da tela de criar. Baixa os que faltam entre os clubes mais conhecidos,
// separa as áreas de cada um (dados/mix/areas/) e grava a lista (dados/mix/criar.json) e os filtros dela (dados/mix/filtros.json).
// Uso: node ferramentas/mix/preparar-criar.mjs [quantos]
// Imagem e mapa que já existem nunca mudam: os links criados guardam os números das áreas. Escudo novo de um clube entra como Q18656-2.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { idDe } from '../../js/mix/criacao.js';
import { codificar } from '../../js/mix/grade.js';
import { separarAreas } from './areas.mjs';
import { baixarEscudos } from './escudos.mjs';
import { gravarFiltros } from './filtros.mjs';
import { abrirImagens } from './imagens.mjs';
import { lerLinhas } from './times.mjs';

const QUANTOS = 560;
const versao = (escudo) => Number(escudo.split('-')[1] ?? 1);

/**
 * Os escudos oferecidos, por fama: os `quantos` primeiros clubes e todos os que já têm escudo grande.
 * @param {{ clubes: [string, string, string[]][], quantos: number, imagens: string[], fora: string[] }} o  clubes: os de dados/mix/times.json
 */
export function listarParaCriar({ clubes, quantos, imagens, fora }) {
  return clubes.flatMap(([q], lugar) => {
    const dele = imagens.filter((e) => idDe(e) === q);
    const [melhor] = [...(dele.length ? dele : lugar < quantos ? [q] : [])].filter((e) => !fora.includes(e)).sort((a, b) => versao(b) - versao(a));
    return melhor ? [melhor] : [];
  });
}

async function preparar(raiz, quantos) {
  const [escudos, mapas] = [join(raiz, 'img', 'mix', 'escudos'), join(raiz, 'dados', 'mix', 'areas')];
  const { clubes } = JSON.parse(readFileSync(join(raiz, 'dados', 'mix', 'times.json'), 'utf8'));
  const fora = lerLinhas(readFileSync(join(raiz, 'ferramentas', 'mix', 'fora-da-criacao.csv'), 'utf8'), 'arquivo;motivo').map(([arquivo]) => arquivo);
  const nomes = () => readdirSync(escudos).map((nome) => nome.replace('.png', ''));
  const pedidos = listarParaCriar({ clubes, quantos, imagens: nomes(), fora });
  const { falhas } = await baixarEscudos(raiz, pedidos);
  falhas.forEach((f) => console.error(f));

  mkdirSync(mapas, { recursive: true });
  const imagens = await abrirImagens();
  try {
    for (const escudo of pedidos) {
      const [de, para] = [join(escudos, `${escudo}.png`), join(mapas, `${escudo}.json`)];
      if (!existsSync(de) || existsSync(para)) continue;
      const { l, a, valores, cores } = separarAreas(await imagens.ler(de));
      writeFileSync(para, `${JSON.stringify({ ...codificar(l, a, valores), cores })}\n`);
    }
  } finally {
    await imagens.fechar();
  }
  const prontos = pedidos.filter((e) => existsSync(join(mapas, `${e}.json`)));
  writeFileSync(join(raiz, 'dados', 'mix', 'criar.json'), `${JSON.stringify(prontos)}\n`);
  gravarFiltros(join(raiz, '/'));
  return prontos.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`${await preparar(fileURLToPath(new URL('../../', import.meta.url)), Number(process.argv[2] ?? QUANTOS))} escudos para criar`);
}
