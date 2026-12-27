// Resumo do fim de jogo, igual nos dois jogos: o ingresso com o resultado e os botões de compartilhar.
import { compartilhar, copiar, enderecoDoWhatsapp, temFolha } from './compartilhar.js';
import { icone } from './icones.js';
import { criarRecado, escapar } from './tela.js';
import { htmlDaImagem, ligarImagem } from './ui-imagem.js';

/**
 * @param {{ jogo: string, selo: string, corpo: string, canhoto: [string, string][] }} o  corpo e os valores do canhoto já em HTML
 */
export const ingresso = ({ jogo, selo, corpo, canhoto }) => `
  <article class="ingresso" aria-label="Resumo do resultado">
    <div class="ingresso-corpo">
      <p class="ingresso-topo"><span>De Cabeça <b>${escapar(jogo)}</b></span><span>${escapar(selo)}</span></p>
      ${corpo}
    </div>
    <dl class="canhoto">${canhoto.map(([rotulo, valor]) => `<div><dt>${escapar(rotulo)}</dt><dd>${valor}</dd></div>`).join('')}</dl>
  </article>`;

/**
 * Os botões. O principal é o que funciona melhor no aparelho: a folha do celular ou copiar.
 * @param {string} [mostra]  o que a imagem com detalhes entrega; vazio = a partida não tem detalhes
 */
export function acoesDoResultado(mostra = '') {
  const folha = temFolha();
  const botaoCopiar = `<button type="button" id="copiar" class="${folha ? 'acao' : 'btn primary principal'}">${icone('copiar')}<span>${folha ? 'Copiar' : 'Copiar resultado'}</span></button>`;
  return `
    ${folha ? `<button type="button" id="compartilhar" class="btn primary principal">${icone('compartilhar')}<span>Compartilhar</span></button>` : botaoCopiar}
    <div class="acoes-menores">
      <a id="whatsapp" class="acao" target="_blank" rel="noopener">${icone('conversa')}<span>WhatsApp</span></a>
      ${folha ? botaoCopiar : ''}
      <button type="button" id="imagem" class="acao" aria-haspopup="dialog">${icone('imagem')}<span>Imagem</span></button>
    </div>
    ${mostra ? `<button type="button" id="detalhes" class="acao larga" aria-haspopup="dialog">${icone('lista')}<span>Com detalhes <small>${escapar(mostra)}</small></span></button>` : ''}
    <div id="caixa-texto"></div>
    <p id="copiado" class="copiado" aria-live="polite"></p>
    ${htmlDaImagem()}`;
}

/**
 * @param {HTMLElement} raiz  onde estão os botões de acoesDoResultado()
 * @param {{ texto: () => string, titulo: string, desenho: Object }} o  desenho: ver ligarImagem()
 * @returns {{ atualizar: () => void }}  chamar quando o texto mudar
 */
export function ligarResultado(raiz, { texto, titulo, desenho }) {
  const $ = (seletor) => raiz.querySelector(seletor);
  const [whatsapp, caixa] = [$('#whatsapp'), $('#caixa-texto')]; // guardados: `raiz` pode já mostrar outra tela em atualizar()
  const avisar = criarRecado($('#copiado'));
  const mandar = () => ({ texto: texto(), caixa, avisar });
  $('#copiar').addEventListener('click', () => copiar(mandar()));
  $('#compartilhar')?.addEventListener('click', () => compartilhar(mandar()));
  const imagem = ligarImagem(raiz, { texto, titulo, ...desenho });
  const atualizar = () => {
    whatsapp.href = enderecoDoWhatsapp(texto());
    imagem.refazer();
  };
  atualizar();
  return { atualizar };
}
