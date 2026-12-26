// Uma vez por semana: se os mixes prontos estão acabando, abre um aviso (issue) no GitHub, que chega por e-mail ao dono.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dataPorExtenso, diasEntre, hojeEmBrasilia } from '../js/comum/dias.js';

export const MINIMO = 15; // dias prontos depois de hoje
const TITULO = 'Mix de escudos: a fila está acabando';

/** @param {{ ultimo: string, hoje: string, abertos: string[] }} situacao  abertos: os títulos dos avisos ainda abertos */
export function avisoDaFila({ ultimo, hoje, abertos }) {
  const dias = diasEntre(hoje, ultimo);
  if (dias >= MINIMO || abertos.includes(TITULO)) return null;
  const quanto = dias < 0 ? `A fila de mixes acabou: o último foi o de ${dataPorExtenso(ultimo)}, e desde então o jogo do dia não abre.`
    : dias === 0 ? 'Hoje é o último dia com mix pronto.'
      : `Só há mixes prontos para mais ${dias} ${dias === 1 ? 'dia' : 'dias'}, até ${dataPorExtenso(ultimo)}.`;
  return { titulo: TITULO, corpo: `${quanto}\n\nPeça ao Claude um lote novo de mixes para aprovar. O passo a passo está em docs/OPERACAO.md, em "Mix de escudos". Feche este aviso quando a fila estiver cheia de novo.` };
}

/** @param {{ ler: (arquivo: string) => string|null, gh: (argumentos: string[]) => string, hoje: string }} apoio */
export function conferir({ ler, gh, hoje }) {
  const indice = ler('dados/mix/indice.json');
  if (!indice) return 'A fila ainda não começou.';
  const { ultimo } = JSON.parse(indice);
  const situacao = `Mixes prontos até ${dataPorExtenso(ultimo)}.`;
  if (!avisoDaFila({ ultimo, hoje, abertos: [] })) return situacao;
  const abertos = JSON.parse(gh(['issue', 'list', '--state', 'open', '--limit', '100', '--json', 'title'])).map((i) => i.title);
  const aviso = avisoDaFila({ ultimo, hoje, abertos });
  if (!aviso) return `${situacao} O aviso já está aberto.`;
  gh(['issue', 'create', '--title', aviso.titulo, '--body', aviso.corpo]);
  return `${situacao} Aviso aberto.`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
  console.log(conferir({
    ler: (arquivo) => (existsSync(join(raiz, arquivo)) ? readFileSync(join(raiz, arquivo), 'utf8') : null),
    gh: (argumentos) => execFileSync('gh', argumentos, { cwd: raiz, encoding: 'utf8' }),
    hoje: hojeEmBrasilia(),
  }));
}
