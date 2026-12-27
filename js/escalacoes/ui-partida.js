// Tela da partida: barra fixa (chute, acertos, relógio, desistir), recado acessível e um cartão por temporada.
import { clubePorSigla, timePorSigla } from '../config.js';
import { formatarTempo } from '../comum/formato.js';

const ORDEM_POSICOES = { GOL: 0, DEF: 1, MEI: 2, ATA: 3 };
const escapar = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const juntarNomes = (nomes) => nomes.join(' e ');

/** Relógio da barra: arredonda para cima, para não mostrar 0:00 com tempo ainda correndo. */
export const textoDoRelogio = (restanteMs) => formatarTempo(Math.ceil(restanteMs / 1000) * 1000);

/** Competições contadas: "Brasileirão 37 · Copa do Brasil 6 de 8". */
export const textoDasCompeticoes = (competicoes = []) =>
  competicoes.map((c) => (c.usados === c.jogos ? `${c.nome} ${c.usados}` : `${c.nome} ${c.usados} de ${c.jogos}`)).join(' · ');

/** Vagas da temporada em ordem de exibição: GOL, DEF, MEI, ATA; dentro do grupo, por minutos. */
export const vagasEmOrdem = (time) =>
  [...time].sort((a, b) => (ORDEM_POSICOES[a.pos] ?? 9) - (ORDEM_POSICOES[b.pos] ?? 9) || b.min - a.min);

/** No time dos campeões, o clube campeão do ano (escudo e nome), numa linha logo abaixo do cabeçalho do cartão; '' nos clubes. */
export function campeaoDoCartao(t) {
  const clube = t.clube ? clubePorSigla(t.clube) : null;
  if (!clube) return '';
  return `<p class="campeao"><img src="../img/escudos/${encodeURIComponent(clube.escudo)}" alt="" width="18" height="18">${escapar(clube.nome)}</p>`;
}

function cartao(t) {
  const aviso = t.avisos?.[0];
  const selo = aviso
    ? `<a class="selo-parcial" href="sobre.html#${encodeURIComponent(aviso.tipo)}">dados parciais</a>` : '';
  const avisos = aviso
    ? `<p class="avisos-temporada">${t.avisos.map((a) => `<small>${escapar(a.texto)}</small>`).join(' ')}</p>` : '';
  const vagas = vagasEmOrdem(t.time).map((v) =>
    `<li class="vaga" data-id="${escapar(v.id)}" data-pos="${escapar(v.pos)}"></li>`).join('');
  return `<article class="temporada" data-ano="${t.ano}" aria-labelledby="ano-${t.ano}">
    <header><h2 class="ano" id="ano-${t.ano}">${t.ano}</h2>${selo}<span class="contagem" aria-label="0 de 11">0/11</span></header>
    ${campeaoDoCartao(t)}
    ${avisos}
    <ol class="vagas">${vagas}</ol>
    <p class="competicoes">${escapar(textoDasCompeticoes(t.competicoes))}</p>
  </article>`;
}

/**
 * Monta a partida dentro de `raiz` (substitui o conteúdo).
 * @param {HTMLElement} raiz
 * @param {{ partida: Object, clube: Object, aoTerminar: (resultado: Object) => void, agendar?: (fn: Function) => any }} opcoes
 * @returns {{ parar: () => void }}
 */
export function montarPartida(raiz, { partida, clube, aoTerminar, agendar = (fn) => setInterval(fn, 250) }) {
  const doc = raiz.ownerDocument;
  const config = timePorSigla(clube.sigla);
  const anos = partida.temporadas.map((t) => t.ano);
  const periodo = anos.length > 1 ? `${anos[0]}–${anos.at(-1)}` : String(anos[0] ?? '');
  const escudo = config ? `<img class="escudo" src="../img/escudos/${config.escudo}" alt="" width="34" height="34">` : '';

  raiz.innerHTML = `
    <h1 class="so-leitor" id="titulo-partida">Partida: ${escapar(clube.nome)}, ${periodo}</h1>
    <div class="barra-chute">
      ${escudo}
      <form id="form-chute" class="form-chute" autocomplete="off">
        <label class="so-leitor" for="chute">Nome do jogador</label>
        <input id="chute" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="send" placeholder="Digite um jogador">
        <button type="submit" class="btn chutar">Chutar</button>
      </form>
      <div class="marcador"><span class="k">acertos</span><span class="v" id="placar">0 / ${partida.total}</span></div>
      <div class="marcador"><span class="k">tempo</span><span class="v" id="relogio" role="timer"></span></div>
      <button type="button" id="desistir" class="btn desistir">Desistir</button>
    </div>
    <p id="recado" class="recado" aria-live="polite"></p>
    <div class="grade-temporadas">${partida.temporadas.map(cartao).join('')}</div>`;
  raiz.setAttribute('aria-labelledby', 'titulo-partida');

  const $ = (seletor) => raiz.querySelector(seletor);
  const campo = $('#chute');
  const placar = $('#placar');
  const relogio = $('#relogio');
  const recado = $('#recado');
  const nome = (id) => clube.jogadores[id]?.nome ?? id;

  let terminou = false;
  let tarefa = null;

  function parar() {
    if (tarefa !== null) clearInterval(tarefa);
    tarefa = null;
  }

  function mostrarRelogio() {
    const restante = partida.restanteMs();
    relogio.textContent = textoDoRelogio(restante);
    relogio.classList.toggle('acabando', restante <= 10000);
  }

  function verificarFim() {
    if (terminou || !partida.encerrada()) return terminou;
    terminou = true;
    parar();
    mostrarRelogio();
    aoTerminar(partida.resultado());
    return true;
  }

  function revelar(ids) {
    for (const velha of raiz.querySelectorAll('.vaga.nova')) velha.classList.remove('nova');
    for (const id of ids) {
      for (const vaga of raiz.querySelectorAll(`.vaga[data-id="${CSS.escape(id)}"]`)) {
        const span = doc.createElement('span');
        span.className = 'nome';
        span.textContent = nome(id);
        const detalhe = clube.jogadores[id]?.detalhe;
        if (detalhe) {
          const small = doc.createElement('small');
          small.className = 'detalhe';
          small.textContent = detalhe;
          span.append(' ', small);
        }
        vaga.replaceChildren(span);
        vaga.classList.add('acertou', 'nova');
      }
    }
    for (const artigo of raiz.querySelectorAll('.temporada')) {
      const x = artigo.querySelectorAll('.vaga.acertou').length;
      const total = artigo.querySelectorAll('.vaga').length;
      const contagem = artigo.querySelector('.contagem');
      contagem.textContent = `${x}/${total}`;
      contagem.setAttribute('aria-label', `${x} de ${total}`);
    }
    placar.textContent = `${partida.acertos()} / ${partida.total}`;
  }

  // Região viva: texto igual ao que já está lá não seria anunciado de novo, então limpa e preenche no quadro seguinte.
  let ultimoAviso = 0;
  function avisar(texto, tipo) {
    const este = ++ultimoAviso;
    recado.dataset.tipo = tipo;
    if (recado.textContent !== texto) {
      recado.textContent = texto;
      return;
    }
    recado.textContent = '';
    doc.defaultView.requestAnimationFrame(() => {
      if (este === ultimoAviso) recado.textContent = texto;
    });
  }

  $('#form-chute').addEventListener('submit', (e) => {
    e.preventDefault();
    if (verificarFim()) return;
    const digitado = campo.value.trim();
    const r = partida.chutar(campo.value);
    if (r.tipo === 'acerto') {
      revelar(r.ids);
      avisar(`✓ ${juntarNomes(r.ids.map(nome))}: ${r.temporadas} ${r.temporadas === 1 ? 'temporada' : 'temporadas'}`, 'acerto');
    } else if (r.tipo === 'ja-foi') {
      avisar(`${juntarNomes(r.ids.map(nome))} já foi.`, 'ja-foi');
    } else if (r.tipo === 'nao-esta') {
      avisar(`“${digitado}” não está em nenhum destes times.`, 'nao-esta');
    } else if (r.tipo === 'ambiguo') {
      avisar('Mais de um jogador com esse nome. Seja mais específico.', 'ambiguo');
    }
    if (r.tipo !== 'ambiguo') campo.value = '';
    campo.focus();
    verificarFim();
  });

  $('#desistir').addEventListener('click', () => {
    if (terminou || !confirm('Desistir e ver o gabarito?')) return;
    partida.desistir();
    verificarFim();
  });

  mostrarRelogio();
  tarefa = agendar(() => {
    mostrarRelogio();
    verificarFim();
  });
  campo.focus();

  return { parar };
}
