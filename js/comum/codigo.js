// O código de um desafio criado: uma lista de números em letras e algarismos, embaralhada e com conferência. Roda no navegador e no Node.
import { misturar } from './embaralho.js';

const LETRAS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** Números de tamanho variável: 7 bits por byte, o oitavo diz se continua. */
export function porNumero(bytes, n) {
  for (; n > 127; n = Math.floor(n / 128)) bytes.push((n % 128) | 128);
  bytes.push(n);
}

/** Os números de volta, ou null se o último ficou pela metade. */
export function lerNumeros(bytes) {
  const numeros = [];
  let [n, peso] = [0, 1];
  for (const b of bytes) {
    n += (b & 127) * peso;
    peso *= 128;
    if (b & 128) continue;
    numeros.push(n);
    [n, peso] = [0, 1];
  }
  return peso === 1 ? numeros : null;
}

function conferencia(bytes) {
  let s = 2166136261;
  for (const b of bytes) s = Math.imul(s ^ b, 16777619);
  s = (s ^ (s >>> 16)) & 0xffff;
  return [s >> 8, s & 255];
}

export function fechar(bytes) {
  let n = 1n; // o 1 da frente guarda os zeros à esquerda
  for (const b of misturar([...bytes, ...conferencia(bytes)])) n = (n << 8n) | BigInt(b);
  let codigo = '';
  for (; n > 0n; n /= 62n) codigo = LETRAS[Number(n % 62n)] + codigo;
  return codigo;
}

/** Os bytes de um código, ou null se ele veio cortado ou com letra errada. */
export function abrir(codigo) {
  if (!/^[0-9A-Za-z]+$/.test(codigo)) return null;
  let n = 0n;
  for (const letra of codigo) n = n * 62n + BigInt(LETRAS.indexOf(letra));
  const bytes = [];
  for (; n > 1n; n >>= 8n) bytes.push(Number(n & 255n));
  if (n !== 1n) return null;
  const conteudo = misturar(bytes.reverse());
  const fim = conteudo.splice(-2);
  return conteudo.length && String(conferencia(conteudo)) === String(fim) ? conteudo : null;
}

/** O código dentro do que a pessoa colou: ele mesmo, o link ou a mensagem inteira. */
export function acharCodigo(texto, maior) {
  const limpo = String(texto ?? '').trim();
  const codigo = /desafio=([0-9A-Za-z]+)/.exec(limpo)?.[1] ?? limpo;
  return /^[0-9A-Za-z]+$/.test(codigo) && codigo.length <= maior ? codigo : null;
}
