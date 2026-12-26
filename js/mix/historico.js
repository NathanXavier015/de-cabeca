// O que a pessoa já jogou no Mix de escudos, guardado no navegador (js/comum/historico.js).
import { dataValida, somarDias } from '../comum/dias.js';
import { criarHistorico, objeto } from '../comum/historico.js';

export const CHAVE = 'decabeca:mix';
export const CHAVE_DOS_CRIADOS = 'decabeca:mix:criados';

const resultadoValido = (r) => objeto(r) && ['achados', 'total', 'erros'].every((c) => Number.isInteger(r[c]));
const registroValido = (r) => objeto(r) && typeof r.mix === 'string'
  && Array.isArray(r.chutes) && r.chutes.every((id) => typeof id === 'string')
  && (r.dica === null || typeof r.dica === 'string')
  && (r.resultado === null || resultadoValido(r.resultado));

/** Registros por data ou, nos criados, por código: { mix: assinatura(), chutes: Q[], dica: Q|null, desistiu, resultado: Resultado|null, noDia } */
export const criarHistoricoDoMix = (armazenamento, chave = CHAVE) => criarHistorico(armazenamento, chave, registroValido);

/** Os times de um mix num texto só: se mudar, o gabarito foi corrigido. */
export const assinatura = (times) => [...times].sort().join('+');

/** Como a pessoa foi num dia, para a lista de anteriores. */
export function situacao(registro) {
  if (!registro) return ['Não jogou', ''];
  const { resultado } = registro;
  if (!resultado) return ['Começou', 'meio'];
  return resultado.completo ? ['Completou', 'acerto'] : [`Achou ${resultado.achados} de ${resultado.total}`, 'erro'];
}

/**
 * A sequência conta o mix do dia jogado até o fim no próprio dia, com pelo menos um chute; não precisa completar.
 * @returns {{ sequencia: number, melhor: number, completos: number, semDica: number, media: number }}  semDica: completos sem dica; media: % de times achados por mix
 */
export function resumir(registros, hoje) {
  const conta = (data) => Boolean(registros[data]?.noDia && registros[data].resultado && registros[data].chutes.length);
  const tamanho = (data) => { let n = 0; for (let d = data; conta(d); d = somarDias(d, -1)) n++; return n; };
  const jogados = Object.entries(registros).filter(([data, r]) => r.resultado && dataValida(data));
  const completos = jogados.filter(([, r]) => r.resultado.completo);
  const partes = jogados.reduce((soma, [, { resultado: r }]) => soma + r.achados / r.total, 0);
  return {
    sequencia: tamanho(registros[hoje]?.resultado ? hoje : somarDias(hoje, -1)),
    melhor: Math.max(0, ...jogados.map(([data]) => tamanho(data))),
    completos: completos.length,
    semDica: completos.filter(([, r]) => !r.resultado.dica).length,
    media: jogados.length ? Math.round((partes / jogados.length) * 100) : 0,
  };
}
