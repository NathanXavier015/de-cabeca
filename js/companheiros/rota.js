// O # do endereço: #dia=2027-01-05, #anteriores ou #desafio=CODIGO.
import { dataValida } from './dias.js';

/** Dia que não existe, que ainda não chegou ou de antes do primeiro vira o de hoje. */
export function lerRota(hash, { hoje, primeiro }) {
  const texto = String(hash ?? '').replace(/^#/, '');
  if (texto === 'anteriores') return { tela: 'anteriores' };
  const [, chave, valor] = /^(dia|desafio)=(.+)$/.exec(texto) ?? [];
  if (chave === 'desafio') return { tela: 'desafio', codigo: valor };
  return { tela: 'dia', data: dataValida(valor) && valor >= primeiro && valor <= hoje ? valor : hoje };
}

export function escreverRota({ tela, data, codigo }) {
  if (tela === 'anteriores') return '#anteriores';
  return tela === 'desafio' ? `#desafio=${codigo}` : `#dia=${data}`;
}
