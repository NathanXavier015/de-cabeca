// Lista dos desafios de outros dias, do mais novo ao primeiro, com o que a pessoa fez em cada um.
import { dataPorExtenso, diasEntre, somarDias } from './dias.js';
import { escreverRota } from './rota.js';

/**
 * @param {HTMLElement} raiz
 * @param {{ jogo: string, titulo: string, intro: string, hoje: string, primeiro: string, ultimo: string, registros: Object,
 *   situacao: (registro: Object|undefined) => [string, ''|'meio'|'erro'|'acerto'] }} o
 */
export function montarAnteriores(raiz, { jogo, titulo, intro, hoje, primeiro, ultimo, registros, situacao }) {
  const linhas = [];
  const ontem = somarDias(hoje, -1);
  for (let data = ultimo < ontem ? ultimo : ontem; data >= primeiro; data = somarDias(data, -1)) {
    const [texto, tipo] = situacao(registros[data]);
    linhas.push(`<li><a href="${escreverRota({ tela: 'dia', data })}"><b>Nº ${diasEntre(primeiro, data) + 1}</b><span>${dataPorExtenso(data)}</span><em data-tipo="${tipo}">${texto}</em></a></li>`);
  }
  raiz.innerHTML = `
    <p class="olho">${jogo}</p>
    <h1 id="titulo">${titulo}</h1>
    <p class="intro">${intro}</p>
    <p class="ligacoes"><a class="btn primary" href="${escreverRota({ tela: 'dia', data: hoje })}">Ir para o de hoje</a></p>
    <ol class="dias" reversed>${linhas.join('')}</ol>`;
}
