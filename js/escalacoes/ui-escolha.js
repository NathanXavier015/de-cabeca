// Tela de escolha: clube (13 botões com escudo) e período (de/até), com resumo, aviso de lacunas e link de desafio no #.
import { CLUBES, SEGUNDOS_POR_TEMPORADA } from '../config.js';
import { formatarTempo } from '../comum/formato.js';
import { lerHash, escreverHash } from './rota.js';

export const MENSAGEM_ERRO_DADOS = 'Não foi possível carregar os dados. Tente recarregar a página.';

const escapar = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function botaoClube(clube, disponivel) {
  const extra = disponivel ? '' : ' disabled title="Em breve"';
  return `<button type="button" class="clube" data-sigla="${clube.sigla}" aria-pressed="false"${extra}>`
    + `<img class="escudo" src="../img/escudos/${clube.escudo}" alt="" width="26" height="26">`
    + `<span class="clube-texto"><span class="clube-nome">${escapar(clube.nome)}</span>${disponivel ? '' : '<small>em breve</small>'}</span></button>`;
}

const MARCACAO = (indice) => `
  <h2>Escolha o time</h2>
  <div class="clubes" role="group" aria-label="Clubes">
    ${CLUBES.map((c) => botaoClube(c, Boolean(indice.clubes?.[c.sigla]))).join('\n    ')}
  </div>
  <div id="periodo" hidden>
    <h2>Escolha o período</h2>
    <div class="periodo">
      <label>De <select id="de"></select></label>
      <label>até <select id="ate"></select></label>
    </div>
    <p id="aviso-periodo" class="aviso" role="note" hidden></p>
    <p id="nota-clube" class="nota-clube" hidden></p>
  </div>
  <div class="comecar">
    <div id="resumo-bloco" hidden>
      <p id="resumo-escolha" class="resumo-escolha"></p>
      <p class="resumo-detalhe muted">no relógio, ${SEGUNDOS_POR_TEMPORADA} s por temporada</p>
    </div>
    <button type="button" id="jogar" class="btn primary" disabled>Começar</button>
  </div>
  <p class="regra"><b>Como o time é escolhido:</b> o goleiro e os 10 jogadores de linha com mais minutos em jogos oficiais
    pelo clube no ano (Brasileirão ou Série B, Copa do Brasil, estadual e competições continentais). Fonte: ESPN.
    <a href="sobre.html">Sobre os dados</a></p>`;

/** Texto do aviso de lacunas, ou null quando o período não pega temporada parcial antes de ano_confiavel. */
function textoDoAviso(clube, anoConfiavel, anosEscolhidos) {
  if (anosEscolhidos[0] >= anoConfiavel) return null;
  const comAviso = new Set(clube.temporadas.filter((t) => t.avisos?.length).map((t) => t.ano));
  const parciais = anosEscolhidos.filter((a) => a < anoConfiavel && comAviso.has(a)).length;
  if (!parciais) return null;
  return `Antes de ${anoConfiavel}, os dados do ${clube.nome} têm lacunas. Das ${anosEscolhidos.length} temporadas escolhidas, `
    + `${parciais} ${parciais === 1 ? 'tem' : 'têm'} dados parciais: nelas, o time pode não ser exatamente o dos 11 que mais jogaram.`;
}

/**
 * Monta a escolha dentro de `raiz` (acrescenta ao que já houver, como o título da tela).
 * @param {HTMLElement} raiz
 * @param {{ indice: Object, inicial: { clube: string|null, de: number|null, ate: number|null },
 *   carregarClube: (sigla: string) => Promise<Object>, aoJogar: (escolha: { clube: Object, de: number, ate: number }) => void }} opcoes
 */
export function montarEscolha(raiz, { indice, inicial, carregarClube, aoJogar }) {
  const doc = raiz.ownerDocument;
  raiz.insertAdjacentHTML('beforeend', MARCACAO(indice));
  const $ = (seletor) => raiz.querySelector(seletor);
  const erro = doc.getElementById('erro-dados');
  const campoDe = $('#de');
  const campoAte = $('#ate');
  const aviso = $('#aviso-periodo');
  const nota = $('#nota-clube');
  const jogar = $('#jogar');

  // Escolha atual: só existe depois que o clube carregou.
  let atual = null;
  let pedido = 0;

  // `gravar`: o # só muda por ação do jogador; o link que abriu a página fica como veio.
  function atualizar(gravar = true) {
    const { clube, anos, anoConfiavel } = atual;
    const de = Number(campoDe.value);
    const ate = Number(campoAte.value);
    const escolhidos = anos.filter((a) => a >= de && a <= ate);
    const m = escolhidos.length;
    $('#resumo-escolha').textContent = `${m} ${m === 1 ? 'temporada' : 'temporadas'} · ${formatarTempo(m * SEGUNDOS_POR_TEMPORADA * 1000)}`;
    const texto = textoDoAviso(clube, anoConfiavel, escolhidos);
    aviso.hidden = !texto;
    aviso.replaceChildren();
    if (texto) {
      const link = doc.createElement('a');
      link.href = 'sobre.html#lacunas';
      link.textContent = 'Entenda';
      aviso.append(`${texto} `, link);
    }
    if (gravar) history.replaceState(null, '', escreverHash({ clube: clube.sigla, de, ate }));
  }

  function preencher(campo, anos, valor) {
    campo.replaceChildren(...anos.map((a) => new Option(String(a), String(a), false, a === valor)));
    campo.value = String(valor);
  }

  async function escolher(sigla, periodo = null) {
    const meu = ++pedido;
    jogar.disabled = true;
    let clube;
    try {
      clube = await carregarClube(sigla);
    } catch {
      if (meu !== pedido) return;
      atual = null;
      for (const b of raiz.querySelectorAll('button.clube')) b.setAttribute('aria-pressed', 'false');
      $('#periodo').hidden = true;
      $('#resumo-bloco').hidden = true;
      erro.textContent = MENSAGEM_ERRO_DADOS;
      erro.hidden = false;
      return;
    }
    if (meu !== pedido) return;
    erro.hidden = true;
    const anos = [...indice.clubes[sigla].anos].sort((a, b) => a - b);
    const { de, ate } = periodo ?? lerHash(`#clube=${sigla}`, indice);
    atual = { clube, anos, anoConfiavel: clube.ano_confiavel ?? indice.clubes[sigla].ano_confiavel };
    preencher(campoDe, anos, de);
    preencher(campoAte, anos, ate);
    nota.textContent = clube.nota ?? '';
    nota.hidden = !clube.nota;
    for (const b of raiz.querySelectorAll('button.clube')) b.setAttribute('aria-pressed', String(b.dataset.sigla === sigla));
    $('#periodo').hidden = false;
    $('#resumo-bloco').hidden = false;
    jogar.disabled = false;
    atualizar(!periodo);
  }

  raiz.querySelector('.clubes').addEventListener('click', (e) => {
    const botao = e.target.closest('button.clube');
    if (botao && !botao.disabled) escolher(botao.dataset.sigla);
  });
  campoDe.addEventListener('change', () => {
    if (Number(campoDe.value) > Number(campoAte.value)) campoAte.value = campoDe.value;
    atualizar();
  });
  campoAte.addEventListener('change', () => {
    if (Number(campoAte.value) < Number(campoDe.value)) campoDe.value = campoAte.value;
    atualizar();
  });
  jogar.addEventListener('click', () => {
    if (atual) aoJogar({ clube: atual.clube, de: Number(campoDe.value), ate: Number(campoAte.value) });
  });

  if (inicial?.clube && indice.clubes?.[inicial.clube]) escolher(inicial.clube, { de: inicial.de, ate: inicial.ate });
}
