// O código de um desafio criado: o desafio inteiro, só com identificadores, em letras e números. Roda no navegador e no Node.
// Quem abre o link busca nomes, clubes e jogos na base: ninguém consegue escrever texto próprio no site por aqui.
import { abrir, acharCodigo, fechar, lerNumeros, porNumero } from '../comum/codigo.js';

export const MINIMO_DE_PISTAS = 3;
export const MAXIMO_DE_PISTAS = 5;

const VERSAO = 1;
const MODOS = ['uma', 'todas'];
const MAIOR_CODIGO = 100;

const numero = (id) => Number(id.slice(1));

/** @param {{ modo: 'uma'|'todas', resposta: string, pistas: { id: string, time: string }[] }} desafio  ids no formato Q123 */
export function escreverCodigo({ modo, resposta, pistas }) {
  const bytes = [(VERSAO << 4) | (MODOS.indexOf(modo) << 3) | pistas.length];
  for (const id of [resposta, ...pistas.flatMap((p) => [p.id, p.time])]) porNumero(bytes, numero(id));
  return fechar(bytes);
}

/** Aceita o código, o link ou a mensagem inteira. Código cortado, digitado errado ou impossível → null. */
export function lerCodigo(texto) {
  const codigo = acharCodigo(texto, MAIOR_CODIGO);
  const bytes = codigo && abrir(codigo);
  const numeros = bytes && bytes[0] >> 4 === VERSAO ? lerNumeros(bytes.slice(1)) : null;
  if (!numeros) return null;
  const quantas = bytes[0] & 7;
  const [resposta, ...resto] = numeros.map((n) => `Q${n}`);
  const pistas = Array.from({ length: quantas }, (_, k) => ({ id: resto[2 * k], time: resto[2 * k + 1] }));
  const inteiro = quantas >= MINIMO_DE_PISTAS && quantas <= MAXIMO_DE_PISTAS && resto.length === 2 * quantas;
  if (!inteiro || new Set(pistas.map((p) => p.time)).size < quantas || new Set([resposta, ...pistas.map((p) => p.id)]).size < quantas + 1) return null;
  return { modo: MODOS[(bytes[0] >> 3) & 1], resposta, pistas };
}
