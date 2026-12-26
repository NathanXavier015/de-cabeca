// O código de um desafio criado: o desafio inteiro, só com identificadores, em letras e números. Roda no navegador e no Node.
// Quem abre o link busca nomes, clubes e jogos na base: ninguém consegue escrever texto próprio no site por aqui.
import { misturar } from '../comum/embaralho.js';

export const MINIMO_DE_PISTAS = 3;
export const MAXIMO_DE_PISTAS = 5;

const VERSAO = 1;
const MODOS = ['uma', 'todas'];
const LETRAS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const MAIOR_CODIGO = 100;

const numero = (id) => Number(id.slice(1));

// Números de tamanho variável: 7 bits por byte, o oitavo diz se continua.
function porNumero(bytes, n) {
  for (; n > 127; n = Math.floor(n / 128)) bytes.push((n % 128) | 128);
  bytes.push(n);
}

function conferencia(bytes) {
  let s = 2166136261;
  for (const b of bytes) s = Math.imul(s ^ b, 16777619);
  s = (s ^ (s >>> 16)) & 0xffff;
  return [s >> 8, s & 255];
}

/** @param {{ modo: 'uma'|'todas', resposta: string, pistas: { id: string, time: string }[] }} desafio  ids no formato Q123 */
export function escreverCodigo({ modo, resposta, pistas }) {
  const bytes = [(VERSAO << 4) | (MODOS.indexOf(modo) << 3) | pistas.length];
  for (const id of [resposta, ...pistas.flatMap((p) => [p.id, p.time])]) porNumero(bytes, numero(id));
  let n = 1n; // o 1 da frente guarda os zeros à esquerda
  for (const b of misturar([...bytes, ...conferencia(bytes)])) n = (n << 8n) | BigInt(b);
  let codigo = '';
  for (; n > 0n; n /= 62n) codigo = LETRAS[Number(n % 62n)] + codigo;
  return codigo;
}

function abrirBytes(codigo) {
  let n = 0n;
  for (const letra of codigo) n = n * 62n + BigInt(LETRAS.indexOf(letra));
  const bytes = [];
  for (; n > 1n; n >>= 8n) bytes.unshift(Number(n & 255n));
  if (n !== 1n) return null;
  const conteudo = misturar(bytes);
  const fim = conteudo.splice(-2);
  return conteudo.length && String(conferencia(conteudo)) === String(fim) ? conteudo : null;
}

/** Aceita o código, o link ou a mensagem inteira. Código cortado, digitado errado ou impossível → null. */
export function lerCodigo(texto) {
  const limpo = String(texto ?? '').trim();
  const codigo = /desafio=([0-9A-Za-z]+)/.exec(limpo)?.[1] ?? limpo;
  if (!/^[0-9A-Za-z]+$/.test(codigo) || codigo.length > MAIOR_CODIGO) return null;
  const bytes = abrirBytes(codigo);
  if (!bytes || bytes[0] >> 4 !== VERSAO) return null;
  const ids = [];
  let [n, peso] = [0, 1];
  for (const b of bytes.slice(1)) {
    n += (b & 127) * peso;
    peso *= 128;
    if (b & 128) continue;
    ids.push(`Q${n}`);
    [n, peso] = [0, 1];
  }
  const quantas = bytes[0] & 7;
  const [resposta, ...resto] = ids;
  const pistas = Array.from({ length: quantas }, (_, k) => ({ id: resto[2 * k], time: resto[2 * k + 1] }));
  const inteiro = quantas >= MINIMO_DE_PISTAS && quantas <= MAXIMO_DE_PISTAS && resto.length === 2 * quantas;
  if (!inteiro || new Set(pistas.map((p) => p.time)).size < quantas || new Set([resposta, ...pistas.map((p) => p.id)]).size < quantas + 1) return null;
  return { modo: MODOS[(bytes[0] >> 3) & 1], resposta, pistas };
}
