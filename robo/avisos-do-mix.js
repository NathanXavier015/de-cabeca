// Todo dia: lembra o dono do que o Mix de escudos precisa dele. Cada aviso é uma issue no GitHub, no nome dele, que chega por e-mail.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dataPorExtenso, diasEntre, hojeEmBrasilia } from '../js/comum/dias.js';

const MINIMO = 15; // dias prontos depois de hoje
const MESES_DAS_LIGAS = ['01', '08']; // quando já se sabe quem subiu e quem caiu no Brasil e na Europa
const DIA_DAS_LIGAS = 10;

/** @typedef {{ titulo: string, corpo: string }} Aviso  o título não se repete: é por ele que um aviso já dado não volta */

/** @param {string} ultimo  o último dia com mix pronto @returns {Aviso|null} */
export function avisoDaFila(ultimo, hoje) {
  const dias = diasEntre(hoje, ultimo);
  if (dias >= MINIMO) return null;
  const quanto = dias < 0 ? `O último mix pronto foi o de ${dataPorExtenso(ultimo)}, e desde então o jogo do dia não abre.`
    : dias === 0 ? 'Hoje é o último dia com mix pronto.'
      : `Só há mixes prontos para mais ${dias} ${dias === 1 ? 'dia' : 'dias'}, até ${dataPorExtenso(ultimo)}.`;
  return {
    titulo: `Mix de escudos: a fila ${dias < 0 ? 'acabou' : 'acaba'} em ${dataPorExtenso(ultimo)}`,
    corpo: `${quanto}\n\nPeça ao Claude: "monte um grupo novo de mixes para eu aprovar". O passo a passo está em docs/OPERACAO.md, em "Quando o aviso da fila chegar". Feche este aviso quando os novos estiverem no ar.`,
  };
}

/** @returns {Aviso|null} */
export function avisoDasLigas(hoje) {
  const [, mes, dia] = hoje.split('-');
  if (!MESES_DAS_LIGAS.includes(mes) || Number(dia) < DIA_DAS_LIGAS) return null;
  return {
    titulo: `Mix de escudos: atualizar as ligas (${dataPorExtenso(hoje).replace(/^\S+ de /, '')})`,
    corpo: 'Times subiram e caíram desde a última vez, e o filtro por liga da tela de criar ainda mostra as ligas antigas.\n\nPeça ao Claude: "atualize as ligas do Mix de escudos". O passo a passo está em docs/OPERACAO.md, em "A tela de criar". Feche este aviso quando estiver feito.',
  };
}

/** @param {{ ler: (arquivo: string) => string|null, gh: (argumentos: string[]) => string, hoje: string, dono: string }} apoio */
export function conferir({ ler, gh, hoje, dono }) {
  const indice = ler('dados/mix/indice.json');
  const avisos = [indice && avisoDaFila(JSON.parse(indice).ultimo, hoje), avisoDasLigas(hoje)].filter(Boolean);
  if (!avisos.length) return 'Nada a avisar.';
  const dados = JSON.parse(gh(['issue', 'list', '--state', 'all', '--limit', '100', '--json', 'title'])).map((i) => i.title);
  const novos = avisos.filter(({ titulo }) => !dados.includes(titulo));
  for (const { titulo, corpo } of novos) gh(['issue', 'create', '--assignee', dono, '--title', titulo, '--body', corpo]);
  return novos.length ? `Avisos abertos: ${novos.map((a) => a.titulo).join('; ')}.` : 'Os avisos de agora já foram dados.';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
  console.log(conferir({
    ler: (arquivo) => (existsSync(join(raiz, arquivo)) ? readFileSync(join(raiz, arquivo), 'utf8') : null),
    gh: (argumentos) => execFileSync('gh', argumentos, { cwd: raiz, encoding: 'utf8' }),
    hoje: hojeEmBrasilia(),
    dono: process.env.GITHUB_REPOSITORY_OWNER,
  }));
}
