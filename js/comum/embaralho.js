// Embaralha o desafio do dia para ninguém ver a resposta sem querer ao abrir o arquivo. Não é proteção: quem quiser, desfaz.
// Roda no navegador e no Node.

/** Troca os bytes conforme a posição; aplicar de novo desfaz. */
export const misturar = (bytes) => bytes.map((b, k) => b ^ ((k * 73 + 41) & 255));

export function embaralhar(valor) {
  const bytes = misturar(new TextEncoder().encode(JSON.stringify(valor)));
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}

export function desembaralhar(texto) {
  const bytes = Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(misturar(bytes)));
}
