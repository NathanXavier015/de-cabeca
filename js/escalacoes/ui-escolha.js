// Tela de escolha: time (13 clubes e os campeões brasileiros, com escudo) e período (de/até), com resumo, aviso de lacunas, recorde pessoal e link de desafio no #.
import { TIMES, SEGUNDOS_POR_TEMPORADA, timePorSigla } from '../config.js';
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
    ${TIMES.map((c) => botaoClube(c, Boolean(indice.clubes?.[c.sigla]))).join('\n    ')}
  </div>
  <div id="periodo" hidden>
    <h2>Escolha o período</h2>
    <div class="periodo">
      <label>De <select id="de"></select></label>
      <label>até <select id="ate"></select></label>
      <div class="chips" id="atalhos" role="group" aria-label="Atalhos de período"></div>
    </div>
    <p id="aviso-periodo" class="aviso" role="note" hidden></p>
    <p id="nota-clube" class="nota-clube" hidden></p>
  </div>
  <div class="comecar">
    <div id="resumo-bloco" class="resumo" hidden>
      <p id="resumo-escolha" class="so-leitor" aria-live="polite"></p>
      <div class="stat" aria-hidden="true"><span class="n" id="r-temporadas"></span><span class="muted" id="r-temporadas-rotulo">temporadas</span></div>
      <div class="stat" aria-hidden="true"><span class="n" id="r-nomes"></span><span class="muted">nomes</span></div>
      <div class="stat" aria-hidden="true"><span class="n" id="r-tempo"></span><span class="muted">no relógio (${SEGUNDOS_POR_TEMPORADA} s por temporada)</span></div>
    </div>
    <button type="button" id="jogar" class="btn primary" disabled>Começar</button>
    <p id="recorde-escolha" class="recorde-escolha" hidden></p>
  </div>
  <p class="regra"><b>Como o time é escolhido:</b> o goleiro e os 10 jogadores de linha com mais minutos em jogos oficiais
    pelo clube no ano (Brasileirão ou Série B, Copa do Brasil, estadual e competições continentais). Fonte: ESPN.
    <a href="sobre.html">Sobre os dados</a></p>`;

/** Texto do aviso de lacunas, ou null quando o período não pega temporada parcial antes de ano_confiavel. */
export function textoDoAviso(clube, anoConfiavel, anosEscolhidos) {
  if (!anosEscolhidos.length || anosEscolhidos[0] >= anoConfiavel) return null;
  const comAviso = new Set(clube.temporadas.filter((t) => t.avisos?.length).map((t) => t.ano));
  const parciais = anosEscolhidos.filter((a) => a < anoConfiavel && comAviso.has(a)).length;
  if (!parciais) return null;
  const m = anosEscolhidos.length;
  const quantas = m === 1 ? 'A temporada escolhida tem'
    : `Das ${m} temporadas escolhidas, ${parciais} ${parciais === 1 ? 'tem' : 'têm'}`;
  return `Antes de ${anoConfiavel}, os dados ${timePorSigla(clube.sigla)?.de ?? 'do'} ${clube.nome} têm lacunas. ${quantas} dados parciais: `
    + `${parciais === 1 ? 'nela' : 'nelas'}, o time pode não ser exatamente o dos 11 que mais jogaram.`;
}

/** Jogadores diferentes (por id) nos times das temporadas escolhidas. */
export function contarNomes(clube, anosEscolhidos) {
  const anos = new Set(anosEscolhidos);
  return new Set(clube.temporadas.filter((t) => anos.has(t.ano)).flatMap((t) => t.time.map((v) => v.id))).size;
}

/** Atalhos de período: desde ano_confiavel, tudo e os últimos 5 anos (anos em ordem crescente). */
export function atalhosDoPeriodo(anos, anoConfiavel) {
  const primeiro = anos[0];
  const ultimo = anos.at(-1);
  const confiavel = anos.find((a) => a >= anoConfiavel) ?? ultimo;
  const cinco = anos.find((a) => a >= ultimo - 4) ?? ultimo;
  return [
    { rotulo: `Mais confiável · ${confiavel}–${ultimo}`, de: confiavel, ate: ultimo },
    { rotulo: `Tudo · ${primeiro}–${ultimo}`, de: primeiro, ate: ultimo },
    { rotulo: 'Últimos 5 anos', de: cinco, ate: ultimo },
  ];
}

/**
 * Monta a escolha dentro de `raiz` (acrescenta ao que já houver, como o título da tela).
 * @param {HTMLElement} raiz
 * @param {{ indice: Object, inicial: { clube: string|null, de: number|null, ate: number|null },
 *   carregarClube: (sigla: string) => Promise<Object>, aoJogar: (escolha: { clube: Object, de: number, ate: number }) => void,
 *   recordes?: { ler: (sigla: string, de: number, ate: number) => Object|null } }} opcoes
 * @returns {{ atualizar: () => void, aplicar: (desafio: { clube: string|null, de: number|null, ate: number|null }) => void }}
 *   atualizar(): redesenha o resumo e o recorde (ex.: ao voltar do fim de jogo); aplicar(): escolhe clube e período vindos do #
 */
export function montarEscolha(raiz, { indice, inicial, carregarClube, aoJogar, recordes = null }) {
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
    const tempo = formatarTempo(m * SEGUNDOS_POR_TEMPORADA * 1000);
    jogar.disabled = m === 0;
    const rotulo = m === 1 ? 'temporada' : 'temporadas';
    $('#resumo-escolha').textContent = `${m} ${rotulo} · ${tempo}`;
    $('#r-temporadas').textContent = String(m);
    $('#r-temporadas-rotulo').textContent = rotulo;
    $('#r-nomes').textContent = String(contarNomes(clube, escolhidos));
    $('#r-tempo').textContent = tempo;
    for (const chip of raiz.querySelectorAll('#atalhos .chip')) {
      chip.setAttribute('aria-pressed', String(Number(chip.dataset.de) === de && Number(chip.dataset.ate) === ate));
    }
    const texto = textoDoAviso(clube, anoConfiavel, escolhidos);
    aviso.hidden = !texto;
    aviso.replaceChildren();
    if (texto) {
      const link = doc.createElement('a');
      link.href = 'sobre.html#lacunas';
      link.textContent = 'Entenda';
      aviso.append(`${texto} `, link);
    }
    const recorde = recordes?.ler(clube.sigla, de, ate) ?? null;
    const campoRecorde = $('#recorde-escolha');
    campoRecorde.textContent = recorde ? `Seu recorde: ${recorde.acertos}/${recorde.total} em ${formatarTempo(recorde.tempoMs)}` : '';
    campoRecorde.hidden = !recorde;
    if (gravar) history.replaceState(null, '', escreverHash({ clube: clube.sigla, de, ate }));
  }

  // Valor fora das opções vira o ano existente mais próximo (o primeiro, em caso de empate).
  function preencher(campo, anos, pedido) {
    const valor = anos.reduce((melhor, a) => (Math.abs(a - pedido) < Math.abs(melhor - pedido) ? a : melhor), anos[0]);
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
    $('#atalhos').innerHTML = atalhosDoPeriodo(anos, atual.anoConfiavel).map((a) =>
      `<button type="button" class="chip" data-de="${a.de}" data-ate="${a.ate}" aria-pressed="false">${a.rotulo}</button>`).join('');
    nota.textContent = clube.nota ?? '';
    nota.hidden = !clube.nota;
    for (const b of raiz.querySelectorAll('button.clube')) b.setAttribute('aria-pressed', String(b.dataset.sigla === sigla));
    $('#periodo').hidden = false;
    $('#resumo-bloco').hidden = false;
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
  $('#atalhos').addEventListener('click', (e) => {
    const chip = e.target.closest('button.chip');
    if (!chip || !atual) return;
    campoDe.value = chip.dataset.de;
    campoAte.value = chip.dataset.ate;
    atualizar();
  });
  jogar.addEventListener('click', () => {
    if (atual) aoJogar({ clube: atual.clube, de: Number(campoDe.value), ate: Number(campoAte.value) });
  });

  if (inicial?.clube && indice.clubes?.[inicial.clube]) escolher(inicial.clube, { de: inicial.de, ate: inicial.ate });

  return {
    atualizar: () => { if (atual) atualizar(false); },
    // Aplica um desafio vindo do # (ex.: link colado com a página já aberta); clube desconhecido é ignorado.
    aplicar: ({ clube, de, ate }) => {
      if (clube && indice.clubes?.[clube]) escolher(clube, { de, ate });
    },
  };
}
