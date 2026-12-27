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

export const linkDoCodigo = (codigo, endereco = ENDERECO) => `https://${endereco}/mix/${escreverRota({ tela: 'desafio', codigo })}`;
/** O link de continuar uma montagem. Sem texto junto: serve para colar na barra de endereço. */
export const linkDaMontagem = (codigo, endereco = ENDERECO) => `https://${endereco}/mix/criar.html#montagem=${codigo}`;

/** @param {{ n?: number, data?: string, codigo?: string, resultado: Object }} o  com `codigo`, é um mix criado */
export function textoCompartilhar({ n, data, codigo, resultado }, endereco = ENDERECO) {
  const cheias = barra(resultado.achados, resultado.total);
  return [
    codigo ? 'De Cabeça · Mix de um amigo' : `De Cabeça · Mix de escudos nº ${n}`,
    `${resultado.completo ? 'Completei o mix! ' : ''}${'🟩'.repeat(cheias)}${'⬜'.repeat(CASAS - cheias)} ${comoFui(resultado)}`,
    codigo ? linkDoCodigo(codigo, endereco) : `https://${endereco}/mix/${escreverRota({ tela: 'dia', data })}`,
  ].join('\n');
}

/** Mensagem de quem montou o mix para os amigos. */
export const textoDoConvite = (codigo, endereco = ENDERECO) => `De Cabeça · Mix de escudos\nMontei um escudo com partes de vários times. Descubra quais são:\n${linkDoCodigo(codigo, endereco)}`;
