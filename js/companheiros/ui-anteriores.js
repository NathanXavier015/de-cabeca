// Lista dos desafios de outros dias, do mais novo ao primeiro, com o que a pessoa fez em cada um.
import { dataPorExtenso, numeroDoDia, somarDias } from './dias.js';
import { escreverRota } from './rota.js';

function situacao(registro) {
  if (!registro) return ['Não jogou', ''];
  const { resultado } = registro;
  if (!resultado) return ['Começou', 'meio'];
  if (!resultado.acertou) return ['Não acertou', 'erro'];
  return [resultado.ajuda ? 'Acertou com ajuda' : `Acertou na ${resultado.pista}ª pista`, 'acerto'];
}

/** @param {{ hoje: string, primeiro: string, ultimo: string, registros: Object }} o */
export function montarAnteriores(raiz, { hoje, primeiro, ultimo, registros }) {
  const linhas = [];
  const ontem = somarDias(hoje, -1);
  for (let data = ultimo < ontem ? ultimo : ontem; data >= primeiro; data = somarDias(data, -1)) {
    const [texto, tipo] = situacao(registros[data]);
    linhas.push(`<li><a href="${escreverRota({ tela: 'dia', data })}"><b>Nº ${numeroDoDia(data)}</b><span>${dataPorExtenso(data)}</span><em data-tipo="${tipo}">${texto}</em></a></li>`);
  }
  raiz.innerHTML = `
    <p class="olho">Companheiros</p>
    <h1 id="titulo">Desafios anteriores</h1>
    <p class="intro">Todos os dias continuam abertos. Eles não mexem na sua sequência, que só conta o desafio do dia.</p>
    <p class="ligacoes"><a class="btn primary" href="${escreverRota({ tela: 'dia', data: hoje })}">Ir para o de hoje</a></p>
    <ol class="dias" reversed>${linhas.join('')}</ol>`;
}
