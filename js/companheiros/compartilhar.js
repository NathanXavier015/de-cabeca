// Texto de compartilhar: conta como a pessoa foi, sem entregar a resposta.
import { ENDERECO } from '../config.js';
import { escreverRota } from '../comum/rota.js';

const CHUTES_DESENHADOS = 10;
const QUADRINHOS = { erro: '🟥', pulo: '🟥', quase: '🟧', acerto: '🟩', ajuda: '🟨', vazia: '⬜' };

/** O que cada lance foi: 'quase' (bom palpite), 'erro' ou 'pulo'. @param {Map<string, string>} notas  notaDe() de cada chute */
export function sinaisDosLances(lances, notas, modo) {
  const contam = modo === 'todas' ? lances.filter((id) => id !== null) : lances;
  return contam.map((id) => (id === null ? 'pulo' : notas.get(id) === 'bom' ? 'quase' : 'erro'));
}

/**
 * O resultado em casas, uma por chance (ou por chute, no modo 'todas'). Vazio = chutes demais para desenhar.
 * @returns {('erro'|'quase'|'pulo'|'acerto'|'ajuda'|'vazia')[]}
 */
export function casas({ acertou, pista, ajuda, chutes }, total, modo = 'uma', sinais = []) {
  const todas = modo === 'todas';
  if (todas && chutes > CHUTES_DESENHADOS) return [];
  const perdidas = todas ? chutes - (acertou ? 1 : 0) : acertou ? (ajuda ? total : pista - 1) : total + 1;
  return [
    ...Array.from({ length: perdidas }, (_, k) => sinais[k] ?? 'erro'),
    ...(acertou ? [ajuda ? 'ajuda' : 'acerto'] : []),
    ...(!todas && acertou && !ajuda ? Array(total - pista).fill('vazia') : []),
  ];
}

/** Como a pessoa foi, sem entregar a resposta: o começo e a parte que se destaca. */
export function partesDaManchete({ acertou, pista, ajuda, chutes }, modo = 'uma') {
  if (modo === 'todas') {
    if (acertou) return ['Acertei no', `${chutes}º chute${ajuda ? ', com ajuda' : ''}`];
    return chutes ? ['Não acertei em', `${chutes} ${chutes === 1 ? 'chute' : 'chutes'}`] : ['', 'Não acertei'];
  }
  if (!acertou) return ['', 'Não acertei'];
  return ajuda ? ['Acertei com', 'ajuda'] : ['Acertei na', `${pista}ª pista`];
}
export const manchete = (resultado, modo) => partesDaManchete(resultado, modo).join(' ').trim();

/**
 * @param {{ n?: number, data?: string, codigo?: string, modo?: 'uma'|'todas', total: number, resultado: Object, sinais?: string[] }} o
 *   com `codigo`, é um desafio criado; sinais: sinaisDosLances()
 */
export function textoCompartilhar({ n, data, codigo, modo = 'uma', total, resultado, sinais }, endereco = ENDERECO) {
  return [
    codigo ? 'De Cabeça · Companheiros, desafio de um amigo' : `De Cabeça · Companheiros nº ${n}`,
    `${manchete(resultado, modo)} ${casas(resultado, total, modo, sinais).map((c) => QUADRINHOS[c]).join('')}`.trim(),
    codigo ? linkDoCodigo(codigo, endereco) : `https://${endereco}/companheiros/${escreverRota({ tela: 'dia', data })}`,
  ].join('\n');
}

export const linkDoCodigo = (codigo, endereco = ENDERECO) => `https://${endereco}/companheiros/${escreverRota({ tela: 'desafio', codigo })}`;

/** Mensagem de quem criou o desafio para os amigos. */
export const textoDoConvite = (codigo, endereco = ENDERECO) => `De Cabeça · Companheiros\nEscolhi um jogador. Descubra quem é pelos companheiros dele:\n${linkDoCodigo(codigo, endereco)}`;
