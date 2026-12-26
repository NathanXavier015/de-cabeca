// Meia-noite com a página aberta: a partida segue, e um aviso leva ao desafio novo.
import { hojeEmBrasilia } from './dias.js';
import { escreverRota } from './rota.js';

const CONFERIR_MS = 60000;

/**
 * @param {{ aviso: HTMLElement, botao: HTMLElement, abrir: () => void }} o  botao: o de ir para o desafio de hoje; abrir: mostra o que está no endereço
 * @returns {{ hoje: () => string }}  o dia que a página considera hoje
 */
export function acompanharDia({ aviso, botao, abrir }) {
  let hoje = hojeEmBrasilia();
  function conferir() {
    const agora = hojeEmBrasilia();
    if (agora === hoje) return;
    hoje = agora;
    aviso.hidden = false;
  }
  setInterval(conferir, CONFERIR_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(); });
  botao.addEventListener('click', () => {
    const rota = escreverRota({ tela: 'dia', data: hoje });
    if (location.hash === rota) abrir();
    else location.hash = rota;
  });
  return { hoje: () => hoje };
}
