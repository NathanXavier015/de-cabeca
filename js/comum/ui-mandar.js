// O fim das telas de criar: o código do desafio, o convite e o botão de testar. Estilo: .mandar, em diario.css.
import { compartilhar, copiar, temFolha } from './compartilhar.js';
import { criarRecado } from './tela.js';

/**
 * @param {HTMLElement} raiz  recebe o bloco, escondido até haver um código
 * @returns {(pronto: { codigo: string, convite: string }|null) => void}  null esconde
 */
export function montarMandar(raiz) {
  raiz.innerHTML = `<div id="mandar" class="mandar" hidden>
    <p>Código: <code id="codigo"></code></p>
    <div id="caixa-link"></div>
    <div class="ligacoes"><button type="button" id="copiar-link" class="btn primary"></button><button type="button" id="copiar-codigo" class="btn">Copiar código</button><a id="testar" class="btn" target="_blank">Testar</a></div>
    <p id="copiado" class="copiado" aria-live="polite"></p>
  </div>`;
  const $ = (seletor) => raiz.querySelector(seletor);
  const avisar = criarRecado($('#copiado'));
  let pronto = null;
  const folha = temFolha();
  $('#copiar-link').textContent = folha ? 'Compartilhar' : 'Copiar link';
  const mandar = (como, texto) => como({ texto, caixa: $('#caixa-link'), avisar });
  $('#copiar-link').addEventListener('click', () => mandar(folha ? compartilhar : copiar, pronto.convite));
  $('#copiar-codigo').addEventListener('click', () => mandar(copiar, pronto.codigo));
  return (novo) => {
    $('#mandar').hidden = !novo;
    if (!novo || novo.codigo === pronto?.codigo) return;
    pronto = novo;
    $('#codigo').textContent = novo.codigo;
    $('#testar').href = `./#desafio=${novo.codigo}`;
    $('#caixa-link').replaceChildren();
    $('#copiado').textContent = '';
  };
}
