// Link de desafio: o # da página guarda clube e período (#clube=CAM&de=2017&ate=2026).

const VAZIO = { clube: null, de: null, ate: null };

// Ano do # como número inteiro, ou null se faltar ou não for número.
function ano(texto) {
  return texto && /^\d+$/.test(texto.trim()) ? Number(texto) : null;
}

const limitar = (n, min, max) => Math.min(Math.max(n, min), max);

/**
 * Lê o desafio do #. Parâmetros ruins viram valores válidos: sigla em qualquer caixa, anos fora da faixa
 * presos ao primeiro/último ano, anos sem dados encaixados no ano existente mais próximo (de: para cima, ate: para baixo), anos invertidos trocados, ano faltando vira ano_confiavel (de) ou o último (ate).
 * @param {string} hash
 * @param {{ clubes: { [sigla: string]: { anos: number[], ano_confiavel: number } } }} indice
 * @returns {{ clube: string|null, de: number|null, ate: number|null }}
 */
export function lerHash(hash, indice) {
  const params = new URLSearchParams(String(hash ?? '').replace(/^#/, ''));
  const pedido = (params.get('clube') ?? '').trim().toUpperCase();
  const clube = Object.keys(indice?.clubes ?? {}).find((s) => s.toUpperCase() === pedido);
  if (!pedido || !clube) return { ...VAZIO };
  const anos = [...indice.clubes[clube].anos].sort((a, b) => a - b);
  if (!anos.length) return { ...VAZIO };
  const primeiro = anos[0];
  const ultimo = anos.at(-1);
  // O índice pode ter lacunas (ex.: 2010–11 sem dados): o ano pedido vai para um ano que existe.
  let de = anos.find((a) => a >= limitar(ano(params.get('de')) ?? indice.clubes[clube].ano_confiavel ?? primeiro, primeiro, ultimo)) ?? ultimo;
  let ate = anos.findLast((a) => a <= limitar(ano(params.get('ate')) ?? ultimo, primeiro, ultimo)) ?? primeiro;
  if (de > ate) [de, ate] = [ate, de];
  return { clube, de, ate };
}

/** @returns {string} '#clube=CAM&de=2016&ate=2018' */
export function escreverHash({ clube, de, ate }) {
  return `#clube=${clube}&de=${de}&ate=${ate}`;
}
