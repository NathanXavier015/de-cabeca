// Análise de uma partida encerrada: o que o jogador lembrou e o que esqueceu.
// Roda no navegador (sem APIs exclusivas do Node).
import { POSICOES } from '../config.js';

const MAX_ESQUECIDOS = 6;

// Maior elemento segundo `melhor(a, b)` (true se a vence b); empate fica com o primeiro.
function maior(lista, melhor) {
  let escolhido = null;
  for (const item of lista) if (escolhido === null || melhor(item, escolhido)) escolhido = item;
  return escolhido;
}

/**
 * @param {object} resultado  Resultado de criarPartida().resultado()
 * @param {object} _clube     Dados do clube (reservado; a análise usa só o resultado)
 */
export function analisar(resultado, _clube) {
  const { acertos, total, tempoMs, temporadas } = resultado;

  const porTemporada = temporadas.map((t) => ({ ano: t.ano, acertos: t.vagas.filter((v) => v.acertou).length, total: t.vagas.length }));
  // Empate: vence a temporada mais recente (a lista está em ordem cronológica, então `>=`).
  const extremo = (melhor) => {
    const t = temporadas.length > 1 ? maior(porTemporada, melhor) : null;
    return t && { ano: t.ano, acertos: t.acertos };
  };
  let maisLembrada = extremo((a, b) => a.acertos >= b.acertos);
  let maisEsquecida = extremo((a, b) => a.acertos <= b.acertos);
  // Melhor e pior iguais (todas empatadas, inclusive 0 em tudo): não há mais lembrada nem mais esquecida.
  if (maisLembrada && maisLembrada.acertos === maisEsquecida.acertos) maisLembrada = maisEsquecida = null;

  const porPosicao = Object.fromEntries(POSICOES.map((p) => [p, { acertos: 0, total: 0 }]));
  const jogadores = new Map(); // id -> { id, anos, min, acertou, minPorAno }
  for (const t of temporadas) {
    for (const v of t.vagas) {
      const pos = (porPosicao[v.pos] ??= { acertos: 0, total: 0 });
      pos.total++;
      if (v.acertou) pos.acertos++;
      let j = jogadores.get(v.id);
      if (!j) jogadores.set(v.id, (j = { id: v.id, anos: [], min: 0, acertou: v.acertou, minPorAno: new Map() }));
      j.anos.push(t.ano);
      j.min += v.min;
      j.minPorAno.set(t.ano, v.min);
    }
  }
  const todos = [...jogadores.values()];

  const maisPresenteDe = (lista) => maior(lista, (a, b) => a.anos.length > b.anos.length || (a.anos.length === b.anos.length && a.min > b.min));
  const presente = maisPresenteDe(todos);
  const maisPresente = presente && { id: presente.id, temporadas: presente.anos.length, min: presente.min, acertou: presente.acertou };
  const esquecidosTodos = todos.filter((j) => !j.acertou);
  const peso = maisPresenteDe(esquecidosTodos);
  const esquecidoDePeso = peso && { id: peso.id, temporadas: peso.anos.length, min: peso.min };
  const esquecidos = [...esquecidosTodos].sort((a, b) => b.min - a.min).slice(0, MAX_ESQUECIDOS)
    .map((j) => ({ id: j.id, min: j.min, anos: j.anos }));

  // Maior sequência de temporadas seguidas; empate: mais minutos na sequência, depois a mais recente.
  const sequencias = [];
  for (const j of todos) {
    let atual = null;
    for (const ano of j.anos) {
      if (atual && ano === atual.ate + 1) { atual.ate = ano; atual.n++; atual.min += j.minPorAno.get(ano); }
      else sequencias.push((atual = { id: j.id, de: ano, ate: ano, n: 1, min: j.minPorAno.get(ano) }));
    }
  }
  const melhorSequencia = maior(sequencias, (a, b) => a.n > b.n || (a.n === b.n && (a.min > b.min || (a.min === b.min && a.ate > b.ate))));
  const maiorSequencia = melhorSequencia && { id: melhorSequencia.id, de: melhorSequencia.de, ate: melhorSequencia.ate, n: melhorSequencia.n };

  const anosDeJogador = todos.flatMap((j) => j.anos.map((ano) => ({ id: j.id, ano, min: j.minPorAno.get(ano) })));
  const maisMinutos = maior(anosDeJogador, (a, b) => a.min > b.min);
  const maisMinutosNumAno = maisMinutos && { id: maisMinutos.id, ano: maisMinutos.ano, min: maisMinutos.min };

  // Reformulação: jogadores que não estavam no time da temporada anterior; empate: a mais recente.
  const reformulacoes = temporadas.slice(1).map((t, i) => {
    const anteriores = new Set(temporadas[i].vagas.map((v) => v.id));
    return { ano: t.ano, novos: t.vagas.filter((v) => !anteriores.has(v.id)).length };
  });
  const maiorReformulacao = maior(reformulacoes, (a, b) => a.novos >= b.novos);

  return {
    acertos, total, percentual: total ? Math.round((100 * acertos) / total) : 0, tempoMs,
    porTemporada, maisLembrada, maisEsquecida, porPosicao, maisPresente, esquecidoDePeso, esquecidos,
    curiosidades: { maiorSequencia, maisMinutosNumAno, maiorReformulacao, soUmaTemporada: todos.filter((j) => j.anos.length === 1).length, elenco: todos.length },
  };
}
