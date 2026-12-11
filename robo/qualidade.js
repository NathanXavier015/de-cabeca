import {
  LIGAS, ANO_CONFIAVEL_MINIMO, MIN_JOGOS_ESTADUAL, JOGOS_BRASILEIRAO, EXCECOES_BRASILEIRAO,
} from '../js/config.js';

// Avisos sobre dados parciais de uma temporada, na ordem: estadual, Brasileirão, descartados.
export function avisosDaTemporada(clube, ano, competicoes) {
  const avisos = [];
  if (clube.estadual) {
    const nome = LIGAS[clube.estadual].nome;
    const estadual = competicoes.find((x) => x.liga === clube.estadual);
    if (!estadual) {
      avisos.push({ tipo: 'sem-estadual', texto: `Sem o ${nome}: a fonte não tem os jogos do estadual deste ano.` });
    } else if (estadual.jogos < MIN_JOGOS_ESTADUAL) {
      avisos.push({ tipo: 'estadual-incompleto', texto: `${nome}: só ${estadual.jogos} jogos na fonte.` });
    }
  }
  const liga = competicoes.find((x) => x.liga === 'bra.1') ?? competicoes.find((x) => x.liga === 'bra.2');
  const esperado = EXCECOES_BRASILEIRAO[`${clube.sigla}-${ano}`] ?? JOGOS_BRASILEIRAO;
  const jogosLiga = liga?.jogos ?? 0;
  if (!liga) {
    avisos.push({ tipo: 'brasileirao-incompleto', texto: 'Sem o campeonato nacional (Série A ou B) na fonte.' });
  } else if (jogosLiga < esperado) {
    const nome = LIGAS[liga.liga].nome;
    avisos.push({ tipo: 'brasileirao-incompleto', texto: `${nome}: só ${jogosLiga} de ${esperado} jogos na fonte.` });
  }
  const descartados = competicoes.reduce((s, x) => s + (x.jogos - x.usados), 0);
  if (descartados > 0) {
    avisos.push({
      tipo: 'jogos-descartados',
      texto: descartados === 1
        ? '1 jogo sem escalação confiável ficou fora da conta.'
        : `${descartados} jogos sem escalação confiável ficaram fora da conta.`,
    });
  }
  return avisos;
}

// Primeiro ano confiável: >= mínimo e, se o clube tem estadual, com o estadual na fonte.
export function anoConfiavel(clube, temporadas) {
  const candidatos = temporadas.filter((t) => t.ano >= ANO_CONFIAVEL_MINIMO).sort((a, b) => a.ano - b.ano);
  if (clube.estadual) {
    const com = candidatos.find((t) => t.competicoes.some((x) => x.liga === clube.estadual));
    if (com) return com.ano;
  }
  if (candidatos.length) return candidatos[0].ano;
  return Math.max(...temporadas.map((t) => t.ano));
}
