// Montagem de um desafio: o misterioso, o modo e uma pista por time, escolhida no elenco de cada temporada.
import { compartilhar, copiar, temFolha } from '../comum/compartilhar.js';
import { formatarTemporadas } from '../comum/formato.js';
import { criarRecado, escapar } from '../comum/tela.js';
import { escreverCodigo, MAXIMO_DE_PISTAS, MINIMO_DE_PISTAS } from './codigo.js';
import { textoDoConvite } from './compartilhar.js';
import { companheirosNoTime, marcarRepetidos, NIVEIS, outrasRespostas } from './criacao.js';
import { linkDaWikipedia, nomeComLink, nomeEmHtml, nomeInteiro } from './pessoa.js';
import { montarBusca } from '../comum/ui-busca.js';

const TODAS = '';
const OUTROS_ESCUDOS = 4; // quantos cabem ao lado da estrela no celular
const emLista = (nomes) => (nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0]);

function jogos({ n, exato }) {
  if (n === null) return '';
  const quantos = Math.round(n);
  return quantos ? `${exato ? '' : '~'}${quantos} ${quantos === 1 ? 'jogo' : 'jogos'}` : 'menos de 1 jogo';
}

/** Times do misterioso em ordem de carreira, com a seleção no fim, cada um com os companheiros dele. */
function prepararTimes(misterioso, arquivos) {
  const times = [...arquivos].map(([id, t]) => {
    const companheiros = companheirosNoTime(misterioso, { id, ...t });
    const temporadas = [...new Set(companheiros.flatMap((c) => c.temporadas))].sort((a, b) => a - b);
    const filtros = t.selecao
      ? [...new Set(companheiros.flatMap((c) => c.torneios))].sort((a, b) => Number(a.slice(-4)) - Number(b.slice(-4))).map((nome) => ({ valor: nome, nome }))
      : temporadas.map((ano) => ({ valor: String(ano), nome: formatarTemporadas([ano], t.calendario) }));
    return { id, nome: t.nome, selecao: t.selecao, inicio: temporadas[0] ?? 9999, periodo: formatarTemporadas(temporadas, t.calendario), filtros, companheiros };
  }).filter((t) => t.companheiros.length).sort((a, b) => a.selecao - b.selecao || a.inicio - b.inicio);
  marcarRepetidos(times);
  return times;
}

/**
 * Monta a criação dentro de `raiz`.
 * @param {HTMLElement} raiz
 * @param {{ busca: Object, carreiras: Object, escudos: Object, fotos: Object, carregarTimes: (ids: string[]) => Promise<Map>, inicial: Object|null,
 *   aoMudar: (montagem: Object|null) => void, aoFalhar: () => void }} o  montagem e inicial = { modo, resposta, pistas: { id, time }[] }
 */
export function montarCriacao(raiz, { busca, carreiras, escudos, fotos, carregarTimes, inicial, aoMudar, aoFalhar }) {
  raiz.innerHTML = `
    <h2>1. O jogador misterioso</h2>
    <div id="escolha"></div>
    <p id="recado" class="recado" aria-live="polite"></p>
    <div id="montagem" hidden>
      <h2>2. Como vão jogar</h2>
      <fieldset class="modos"><legend class="so-leitor">Como vão jogar</legend>
        <label><input type="radio" name="modo" value="uma" checked><span><b>Uma pista por vez</b> Cada erro abre a próxima. Com todas abertas, há uma última chance vendo os clubes.</span></label>
        <label><input type="radio" name="modo" value="todas"><span><b>Todas de uma vez</b> Dá para chutar até acertar, e o resultado conta quantos chutes foram.</span></label>
      </fieldset>
      <h2>3. As pistas</h2>
      <p class="nota">De ${MINIMO_DE_PISTAS} a ${MAXIMO_DE_PISTAS}, uma por time. Abra um time, escolha a temporada e toque em quem vai ser a pista. O <a href="sobre.html#niveis">nível</a> junta a fama do jogador e os jogos ao lado do misterioso. O W abre a página dele na Wikipédia.</p>
      <ul id="times" class="times"></ul>
      <h2 id="titulo-pistas" tabindex="-1"></h2>
      <ol id="pistas" class="pistas"></ol>
      <p id="outras" class="aviso" role="status" hidden></p>
      <h2>4. Mande para os amigos</h2>
      <p id="faltam" class="nota"></p>
      <div id="mandar" class="mandar" hidden>
        <p>Código: <code id="codigo"></code></p>
        <div id="caixa-link"></div>
        <div class="ligacoes"><button type="button" id="copiar-link" class="btn primary"></button><button type="button" id="copiar-codigo" class="btn">Copiar código</button><a id="testar" class="btn" target="_blank">Testar</a></div>
        <p id="copiado" class="copiado" aria-live="polite"></p>
      </div>
    </div>`;
  const $ = (seletor) => raiz.querySelector(seletor);
  const avisar = criarRecado($('#recado'));

  let misterioso = null; // Pessoa
  let arquivos = new Map();
  let times = [];
  let pistas = []; // { id, time, nome, detalhe?, n, exato }
  let aberto = null; // time com o elenco à vista
  let filtro = TODAS;
  let pedido = 0;
  const modo = () => $('input[name="modo"]:checked').value;
  const timeDe = (id) => times.find((t) => t.id === id);

  // ---- 1. O misterioso ----
  function pedirMisterioso() {
    const campo = montarBusca($('#escolha'), {
      busca, fotos, rotulo: 'Jogador misterioso', botao: 'Escolher', aoEscolher: escolherMisterioso,
      aoFalhar: (tipo, texto) => avisar(tipo === 'ambiguo' ? 'Mais de um jogador com esse nome. Escolha na lista.' : `Não achei “${texto}”. Confira o nome e escolha na lista.`, 'aviso'),
    });
    campo.focar();
  }
  async function escolherMisterioso(id, escolhidas = []) {
    const este = ++pedido;
    const pessoa = busca.pessoa(id);
    avisar('Carregando os times…');
    let novos;
    try {
      novos = await carregarTimes(carreiras[id] ?? []);
    } catch {
      if (este === pedido) { avisar(''); aoFalhar(); }
      return;
    }
    if (este !== pedido) return;
    const possiveis = prepararTimes(id, novos);
    if (possiveis.length < MINIMO_DE_PISTAS) {
      return avisar(`${pessoa.nome} não serve: na nossa base, ele só tem companheiros em ${possiveis.length === 1 ? '1 time' : `${possiveis.length} times`}, e são precisos ${MINIMO_DE_PISTAS}.`, 'aviso');
    }
    [misterioso, arquivos, times, aberto] = [pessoa, novos, possiveis, null];
    pistas = escolhidas.flatMap(({ id: quem, time }) => {
      const c = timeDe(time)?.companheiros.find((x) => x.id === quem);
      return c ? [{ ...c, time }] : [];
    });
    avisar('');
    $('#escolha').innerHTML = `<div class="pista escolhido"><span class="num">?</span>${fotos.quadro(pessoa, { largura: 250, amplia: true })}<span class="quem">${nomeComLink(pessoa)}</span><button type="button" id="trocar" class="btn">Trocar</button></div>`;
    $('#trocar').addEventListener('click', () => {
      pedido++;
      $('#montagem').hidden = true;
      aoMudar(null);
      pedirMisterioso();
    });
    $('#montagem').hidden = false;
    desenhar();
  }

  // ---- 3. Times, elencos e pistas ----
  // Estrela: jogou com o misterioso em outros times também. Os escudos ao lado são os outros.
  function estrela(c) {
    if (!c.tambem.length) return '';
    const cabem = c.tambem.length > OUTROS_ESCUDOS ? OUTROS_ESCUDOS - 1 : OUTROS_ESCUDOS;
    const resto = c.tambem.length - cabem;
    const nomes = emLista(c.tambem.map((id) => timeDe(id).nome));
    return `<span class="tambem" title="Também em ${escapar(nomes)}"><span class="so-leitor">Também jogou com ele em ${escapar(nomes)}</span><span class="estrela" aria-hidden="true">★</span>${c.tambem.slice(0, cabem).map((id) => escudos.imagem(id, '')).join('')}${resto > 0 ? `<i aria-hidden="true">+${resto}</i>` : ''}</span>`;
  }
  function elenco(t) {
    const servem = t.companheiros.filter((c) => filtro === TODAS || (t.selecao ? c.torneios.includes(filtro) : c.temporadas.includes(Number(filtro))));
    const chip = ({ valor, nome }) => `<button type="button" class="chip" data-filtro="${escapar(valor)}" aria-pressed="${valor === filtro}">${escapar(nome)}</button>`;
    return `<div class="elenco">
      <div class="chips" role="group" aria-label="${t.selecao ? 'Competição' : 'Temporada'}">${[{ valor: TODAS, nome: t.selecao ? 'Todos' : 'Todas' }, ...t.filtros].map(chip).join('')}</div>
      ${servem.some((c) => c.tambem.length) ? '<p class="legenda-estrela"><span class="estrela" aria-hidden="true">★</span> Jogou com ele em mais de um time. Os escudos ao lado são os outros.</p>' : ''}
      <ul>${servem.map((c) => {
    const usado = pistas.find((p) => p.id === c.id);
    return `<li>${fotos.quadro(c, { amplia: true, longa: true })}<button type="button" data-id="${escapar(c.id)}"${usado ? ' disabled' : ''}><span class="quem">${nomeEmHtml(c)}${estrela(c)}</span>
        <span class="juntos">${usado ? `já é pista (${escapar(timeDe(usado.time).nome)})` : jogos(c)}</span>${c.nivel ? `<span class="nivel" data-nivel="${c.nivel}">${NIVEIS[c.nivel]}</span>` : ''}</button>${linkDaWikipedia(c)}</li>`;
  }).join('')}</ul></div>`;
  }
  function desenharTimes() {
    $('#times').innerHTML = times.map((t) => {
      const pista = pistas.find((p) => p.time === t.id);
      const cheio = pistas.length >= MAXIMO_DE_PISTAS;
      const ligado = t.id === aberto;
      return `<li data-time="${escapar(t.id)}"><button type="button" class="time" aria-expanded="${ligado}"${pista || cheio ? ' disabled' : ''}>${escudos.imagem(t.id, '')}<b>${escapar(t.nome)}</b>
        <span>${escapar(t.periodo)}</span><em>${pista ? `Pista: ${escapar(nomeInteiro(pista))}` : `${t.companheiros.length} ${t.companheiros.length === 1 ? 'companheiro' : 'companheiros'}`}</em></button>${ligado ? elenco(t) : ''}</li>`;
    }).join('');
  }
  function desenharPistas() {
    $('#titulo-pistas').textContent = pistas.length ? `${pistas.length} de ${MAXIMO_DE_PISTAS} pistas` : 'Nenhuma pista ainda';
    $('#pistas').innerHTML = pistas.map((p, k) => `<li class="pista" data-id="${escapar(p.id)}"><span class="num">${k + 1}</span><span class="cracha">${fotos.quadro(p, { largura: 250, amplia: true })}${escudos.imagem(p.time, '')}</span>
      <span class="quem">${nomeComLink(p)}</span><span class="onde">${escapar(timeDe(p.time).nome)}${jogos(p) ? ` · ${jogos(p)}` : ''}</span>
      <span class="mexer"><button type="button" data-acao="subir" aria-label="Mostrar ${escapar(p.nome)} antes"${k ? '' : ' disabled'}>↑</button><button type="button" data-acao="descer" aria-label="Mostrar ${escapar(p.nome)} depois"${k < pistas.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-acao="tirar" aria-label="Tirar ${escapar(p.nome)}">×</button></span></li>`).join('');
  }
  function desenharEnvio() {
    const falta = MINIMO_DE_PISTAS - pistas.length;
    const codigo = falta > 0 ? null : escreverCodigo({ modo: modo(), resposta: misterioso.id, pistas });
    const outras = codigo ? outrasRespostas({ resposta: misterioso.id, pistas }, arquivos).map(nomeInteiro) : [];
    $('#outras').hidden = outras.length === 0;
    $('#outras').textContent = outras.length
      ? `Cuidado: ${emLista(outras.length > 4 ? [...outras.slice(0, 3), `mais ${outras.length - 3}`] : outras)} também ${outras.length === 1 ? 'jogou' : 'jogaram'} com todos eles, nesses mesmos times. Só ${misterioso.nome} vale como resposta.` : '';
    $('#faltam').textContent = falta > 0 ? `${falta === 1 ? 'Falta 1 pista' : `Faltam ${falta} pistas`} para o link ficar pronto.` : '';
    $('#mandar').hidden = !codigo;
    aoMudar({ modo: modo(), resposta: misterioso.id, pistas: pistas.map(({ id, time }) => ({ id, time })) });
    if (!codigo) return;
    $('#codigo').textContent = codigo;
    $('#testar').href = `./#desafio=${codigo}`;
    $('#caixa-link').replaceChildren();
    $('#copiado').textContent = '';
    // Botões novos a cada código: os antigos levavam o texto de antes.
    for (const [id, texto, rotulo] of [['copiar-link', textoDoConvite(codigo), 'link'], ['copiar-codigo', codigo, 'código']]) {
      const botao = $(`#${id}`).cloneNode();
      $(`#${id}`).replaceWith(botao);
      const folha = id === 'copiar-link' && temFolha();
      botao.textContent = folha ? 'Compartilhar' : `Copiar ${rotulo}`;
      botao.addEventListener('click', () => (folha ? compartilhar : copiar)({ texto, caixa: $('#caixa-link'), avisar: criarRecado($('#copiado')) }));
    }
  }
  function desenhar() {
    desenharTimes();
    desenharPistas();
    desenharEnvio();
  }

  $('#times').addEventListener('click', (e) => {
    const botao = e.target.closest('button');
    if (!botao || botao.classList.contains('foto')) return;
    const time = botao.closest('[data-time]').dataset.time;
    const refocar = (seletor) => raiz.querySelector(`[data-time="${CSS.escape(time)}"] ${seletor}`)?.focus({ preventScroll: true });
    if (botao.classList.contains('time')) {
      [aberto, filtro] = [aberto === time ? null : time, TODAS];
      desenharTimes();
      refocar('.time');
      raiz.querySelector(`[data-time="${CSS.escape(time)}"]`).scrollIntoView({ block: 'nearest' });
    } else if (botao.classList.contains('chip')) {
      filtro = botao.dataset.filtro;
      desenharTimes();
      refocar('.chip[aria-pressed="true"]');
    } else {
      const c = timeDe(time).companheiros.find((x) => x.id === botao.dataset.id);
      const depois = pistas.findIndex((p) => (p.n ?? 0) > (c.n ?? 0)); // da menos para a mais reveladora
      pistas.splice(depois < 0 ? pistas.length : depois, 0, { ...c, time });
      aberto = null;
      desenhar();
      $('#titulo-pistas').focus({ preventScroll: true });
      raiz.querySelector(`[data-time="${CSS.escape(time)}"]`).scrollIntoView({ block: 'nearest' });
    }
  });
  $('#pistas').addEventListener('click', (e) => {
    const botao = e.target.closest('button');
    if (!botao || botao.classList.contains('foto')) return;
    const { id } = botao.closest('[data-id]').dataset;
    const k = pistas.findIndex((p) => p.id === id);
    const [pista] = pistas.splice(k, 1);
    const { acao } = botao.dataset;
    if (acao !== 'tirar') pistas.splice(k + (acao === 'subir' ? -1 : 1), 0, pista);
    desenhar();
    const mesmo = raiz.querySelector(`#pistas [data-id="${CSS.escape(id)}"] [data-acao="${acao}"]:not(:disabled)`);
    (mesmo ?? $('#titulo-pistas')).focus({ preventScroll: true });
  });
  raiz.addEventListener('change', (e) => { if (e.target.name === 'modo') desenharEnvio(); });

  pedirMisterioso();
  if (inicial && busca.pessoa(inicial.resposta)) {
    $(`input[name="modo"][value="${inicial.modo === 'todas' ? 'todas' : 'uma'}"]`).checked = true;
    escolherMisterioso(inicial.resposta, inicial.pistas);
  }
}
