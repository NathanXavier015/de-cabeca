// Texto de compartilhar: conta como a pessoa foi, sem entregar os times nem quantos são.
import { ENDERECO } from '../config.js';
import { escreverRota } from '../comum/rota.js';

export const CASAS = 10;

/** Quantas das 10 casas acender. Cheia, só para quem achou todos; vazia, só para quem não achou nenhum. */
export function barra(achados, total) {
  if (!achados) return 0;
  return achados === total ? CASAS : Math.min(CASAS - 1, Math.max(1, Math.round((achados / total) * CASAS)));
}

export const comoFui = ({ erros, dica }) => `${erros ? `${erros} ${erros === 1 ? 'erro' : 'erros'}` : 'nenhum erro'}, ${dica ? 'com' : 'sem'} dica`;

/** As três partes da frase do ingresso: o começo, o destaque e a dica. */
export function partesDaManchete(resultado) {
  const [erros, dica] = comoFui(resultado).split(', ');
  return [resultado.completo ? 'Completei o mix com' : 'Joguei o mix e tive', erros, dica];
}

export function textoCompartilhar({ n, data, resultado }, endereco = ENDERECO) {
  const cheias = barra(resultado.achados, resultado.total);
  return [
    `De Cabeça · Mix de escudos nº ${n}`,
    `${resultado.completo ? 'Completei o mix! ' : ''}${'🟩'.repeat(cheias)}${'⬜'.repeat(CASAS - cheias)} ${comoFui(resultado)}`,
    `https://${endereco}/mix/${escreverRota({ tela: 'dia', data })}`,
  ].join('\n');
}
