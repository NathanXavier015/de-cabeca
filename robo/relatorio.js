// Relatório de conferência: imprime em Markdown o time de cada temporada,
// marcando com ⚠ os nomes que o dono precisa conferir.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CLUBES } from '../js/config.js';

const ANO_LIMITE_NOME = 2016;
const palavras = (nome) => nome.trim().split(/\s+/).length;
const num = (n) => n.toLocaleString('pt-BR');

/**
 * @param {import('./publicar.js').ClubeDados[]} clubes
 * @returns {string} Markdown
 */
export function relatorio(clubes) {
  const linhas = [];
  for (const clube of clubes) {
    linhas.push(`## ${clube.nome} (${clube.sigla}) · ano confiável ${clube.ano_confiavel}`, '');
    if (clube.nota) linhas.push(clube.nota, '');
    const conferir = new Map(); // id -> nome (ordem de aparição)
    for (const t of clube.temporadas) {
      const parcial = t.avisos.length ? ' · dados parciais' : '';
      linhas.push(`### ${t.ano}${parcial}`, '');
      linhas.push(`Competições: ${t.competicoes.map((c) => `${c.nome} ${c.usados}/${c.jogos}`).join(' · ')}`, '');
      if (t.avisos.length) linhas.push(`Avisos: ${t.avisos.map((a) => a.texto).join(' · ')}`, '');
      const nomeDe = (v) => clube.jogadores[v.id]?.nome ?? `(id ${v.id})`;
      linhas.push(t.time.map((v) => `${v.pos} ${nomeDe(v)} (${num(v.min)} min)`).join(' · '), '');
      if (t.ano < ANO_LIMITE_NOME) {
        for (const v of t.time) {
          const nome = clube.jogadores[v.id]?.nome;
          if (nome && palavras(nome) >= 3) conferir.set(v.id, nome);
        }
      }
    }
    for (const [id, nome] of conferir) linhas.push(`⚠ ${nome} (id ${id})`, '');
  }
  return linhas.join('\n').replace(/\n+$/, '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const pasta = new URL('../dados/clubes/', import.meta.url);
  const clubes = CLUBES
    .map((c) => new URL(`${c.sigla}.json`, pasta))
    .filter((u) => existsSync(u))
    .map((u) => JSON.parse(readFileSync(u, 'utf8')));
  process.stdout.write(relatorio(clubes));
}
