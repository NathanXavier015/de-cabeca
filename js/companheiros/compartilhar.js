// Texto de compartilhar: conta como a pessoa foi, sem entregar a resposta.
import { ENDERECO } from '../config.js';
import { escreverRota } from './rota.js';

const CHUTES_DESENHADOS = 10;

function resumoDasPistas({ acertou, pista, ajuda }, total) {
  if (!acertou) return `Não acertei ${'🟥'.repeat(total + 1)}`;
  if (ajuda) return `Acertei com ajuda ${'🟥'.repeat(total)}🟨`;
  return `Acertei na ${pista}ª pista ${'🟥'.repeat(pista - 1)}🟩${'⬜'.repeat(total - pista)}`;
}

function resumoDosChutes({ acertou, ajuda, chutes }) {
  if (!chutes) return 'Não acertei';
  const texto = acertou ? `Acertei no ${chutes}º chute${ajuda ? ', com ajuda' : ''}` : `Não acertei em ${chutes} ${chutes === 1 ? 'chute' : 'chutes'}`;
  if (chutes > CHUTES_DESENHADOS) return texto;
  return `${texto} ${'🟥'.repeat(chutes - (acertou ? 1 : 0))}${acertou ? (ajuda ? '🟨' : '🟩') : ''}`;
}

/**
 * @param {{ n?: number, data?: string, codigo?: string, modo?: 'uma'|'todas', total: number, resultado: Object }} o  com `codigo`, é um desafio criado
 */
export function textoCompartilhar({ n, data, codigo, modo = 'uma', total, resultado }, endereco = ENDERECO) {
  return [
    codigo ? 'De Cabeça · Companheiros, desafio de um amigo' : `De Cabeça · Companheiros nº ${n}`,
    modo === 'todas' ? resumoDosChutes(resultado) : resumoDasPistas(resultado, total),
    `https://${endereco}/companheiros/${escreverRota(codigo ? { tela: 'desafio', codigo } : { tela: 'dia', data })}`,
  ].join('\n');
}
