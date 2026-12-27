// Estado de uma partida de Escalações: vagas, chutes e relógio.
// O relógio usa a hora real (agora()), então aba parada ou em segundo plano não dá tempo extra.
// Roda no navegador (sem APIs exclusivas do Node).
import { SEGUNDOS_POR_TEMPORADA } from '../config.js';
import { criarIndiceDeChutes, resolverChute } from '../comum/nomes.js';

export function criarPartida({ clube, de, ate, agora = () => Date.now() }) {
  const temporadas = clube.temporadas.filter((t) => t.ano >= de && t.ano <= ate);
  const total = temporadas.reduce((soma, t) => soma + t.time.length, 0);
  const duracaoMs = temporadas.length * SEGUNDOS_POR_TEMPORADA * 1000;

  const ids = [...new Set(temporadas.flatMap((t) => t.time.map((v) => v.id)))];
  const indice = criarIndiceDeChutes(clube.jogadores, ids);
  const inicio = agora();
  const acertados = new Set();
  const lances = []; // na ordem: { ids } de quem estava, { texto } do que não estava
  let fim = null; // { motivo, tempoMs }

  const decorrido = () => Math.min(Math.max(agora() - inicio, 0), duracaoMs);

  function verificar() {
    if (!fim && agora() - inicio >= duracaoMs) fim = { motivo: 'tempo', tempoMs: duracaoMs };
  }
  function vagasDe(id) {
    return temporadas.filter((t) => t.time.some((v) => v.id === id));
  }

  function acertos() {
    return temporadas.reduce((soma, t) => soma + t.time.filter((v) => acertados.has(v.id)).length, 0);
  }

  function chutar(texto) {
    verificar();
    if (fim) return { tipo: 'encerrada', ids: [], vagas: 0, temporadas: 0 };
    const r = resolverChute(indice, texto);
    if (r.tipo === 'vazio') return { tipo: 'vazio', ids: [], vagas: 0, temporadas: 0 };
    if (r.tipo === 'nenhum') {
      lances.push({ texto: String(texto).replace(/\s+/g, ' ').trim() });
      return { tipo: 'nao-esta', ids: [], vagas: 0, temporadas: 0 };
    }
    if (r.tipo === 'ambiguo') return { tipo: 'ambiguo', ids: r.ids, vagas: 0, temporadas: 0 };
    const novos = r.ids.filter((id) => !acertados.has(id));
    if (novos.length === 0) return { tipo: 'ja-foi', ids: r.ids, vagas: 0, temporadas: 0 };
    lances.push({ ids: novos });
    let vagas = 0;
    const anos = new Set();
    for (const id of novos) {
      acertados.add(id);
      for (const t of vagasDe(id)) { vagas++; anos.add(t.ano); }
    }
    if (acertos() === total) fim = { motivo: 'completo', tempoMs: decorrido() };
    return { tipo: 'acerto', ids: novos, vagas, temporadas: anos.size };
  }

  function restanteMs() {
    verificar();
    if (!fim) return duracaoMs - decorrido();
    return fim.motivo === 'tempo' ? 0 : Math.max(duracaoMs - fim.tempoMs, 0);
  }

  function encerrada() {
    verificar();
    return fim !== null;
  }

  function desistir() {
    verificar();
    if (!fim) fim = { motivo: 'desistiu', tempoMs: decorrido() };
  }

  function acertou(id) {
    return acertados.has(id);
  }

  function resultado() {
    verificar();
    return {
      sigla: clube.sigla,
      nome: clube.nome,
      de,
      ate,
      acertos: acertos(),
      total,
      motivo: fim ? fim.motivo : null,
      tempoMs: fim ? fim.tempoMs : decorrido(),
      lances: [...lances],
      temporadas: temporadas.map((t) => ({
        ano: t.ano,
        vagas: t.time.map((v) => ({ id: v.id, pos: v.pos, min: v.min, acertou: acertados.has(v.id) })),
      })),
    };
  }

  return { temporadas, total, duracaoMs, chutar, restanteMs, encerrada, desistir, acertou, acertos, resultado };
}
