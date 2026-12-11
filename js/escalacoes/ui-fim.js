// Tela final: placar, destaques, gráficos, esquecidos, curiosidades, recorde, compartilhar e gabarito.
import { formatarTempo, formatarMinutos, formatarAnos } from '../comum/formato.js';
import { textoCompartilhar } from './compartilhar.js';
import { vagasEmOrdem, textoDasCompeticoes } from './ui-partida.js';

const escapar = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Texto que só o leitor de tela ouve: une rótulo, valor e contexto dos cartões numa frase.
const oculto = (s) => `<span class="so-leitor">${s}</span>`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const FORMATOS_IMAGEM = { story: 'Story (1080×1920)', post: 'Post (1080×1350)' };
// O código da imagem (canvas) só é baixado quando o diálogo abre pela primeira vez.
let moduloImagem = null;
const imagem = () => (moduloImagem ??= import('./imagem.js').catch((e) => { moduloImagem = null; throw e; }));

const MOTIVOS = { tempo: 'Acabou o tempo', desistiu: 'Você desistiu', completo: 'Completou tudo!' };
const NOMES_POSICAO = { GOL: 'goleiro', DEF: 'defesa', MEI: 'meio', ATA: 'ataque' };

/** Texto do recorde na tela final, conforme registrar() respondeu. Vazio quando não há armazenamento. */
export function textoDoRecorde({ novo, anterior } = {}) {
  if (novo) return anterior ? `Novo recorde! Antes: ${anterior.acertos}/${anterior.total}.` : 'Primeiro recorde neste período.';
  return anterior ? `Seu recorde: ${anterior.acertos}/${anterior.total} em ${formatarTempo(anterior.tempoMs)}.` : '';
}

function destaque(rotulo, valor, contexto, ruim = false) {
  if (valor == null) return '';
  return `<div class="destaque${ruim ? ' ruim' : ''}"><p class="lbl">${rotulo}${oculto(': ')}</p>`
    + `<p class="big">${escapar(valor)}</p><p class="ctx">${contexto}</p></div>`;
}

function destaques(analise, nome) {
  const totalDo = (ano) => analise.porTemporada.find((t) => t.ano === ano)?.total ?? 11;
  const temporada = (t) => `${oculto(' (')}${t.acertos}/${totalDo(t.ano)}${oculto(')')}`;
  const { maisLembrada: lembrada, maisEsquecida: esquecida, esquecidoDePeso: peso, maisPresente: presente } = analise;
  const marca = presente?.acertou ? '<span title="Você lembrou">✓</span>' : '<span title="Você esqueceu">✗</span>';
  return [
    destaque('Temporada mais lembrada', lembrada?.ano, lembrada && temporada(lembrada)),
    destaque('Mais esquecida', esquecida?.ano, esquecida && temporada(esquecida), true),
    destaque('Esquecido de peso', peso && nome(peso.id), peso && `${oculto(', ')}${plural(peso.temporadas, 'temporada', 'temporadas')}`, true),
    destaque('O mais presente', presente && nome(presente.id),
      presente && `${oculto(', ')}${plural(presente.temporadas, 'temporada', 'temporadas')} ${marca}`, presente && !presente.acertou),
  ].join('');
}

// Com muitas temporadas, o CSS esconde o "20" do ano (.grafico.muitas .seculo).
function grafico(porTemporada) {
  return porTemporada.map((t) => {
    const altura = t.total ? (100 * t.acertos) / t.total : 0;
    const ano = String(t.ano);
    return `<li class="coluna" data-ano="${t.ano}" aria-label="${t.ano}: ${t.acertos} de ${t.total}">`
      + `<span class="trilho" aria-hidden="true"><span class="barra" style="height:${altura.toFixed(1)}%"></span></span>`
      + `<span class="x" aria-hidden="true">${t.acertos}</span>`
      + `<span class="ano" aria-hidden="true"><span class="seculo">${ano.slice(0, 2)}</span>${ano.slice(2)}</span></li>`;
  }).join('');
}

function porPosicao(analise) {
  return Object.entries(analise.porPosicao).filter(([, p]) => p.total > 0).map(([pos, p]) =>
    `<li class="pos"><span class="p">${escapar(pos)}</span>`
    + `<span class="trilho" aria-hidden="true"><span class="enche" style="width:${((100 * p.acertos) / p.total).toFixed(1)}%"></span></span>`
    + `<span class="q">${p.acertos}/${p.total}</span></li>`).join('');
}

// Homônimo no clube: posição e nascimento (ou anos no clube) logo depois do nome.
const detalheHtml = (clube, id) => (clube.jogadores?.[id]?.detalhe ? ` <small class="detalhe">${escapar(clube.jogadores[id].detalhe)}</small>` : '');

function esquecidos(analise, resultado, nome, clube) {
  const posicao = new Map();
  for (const t of resultado.temporadas) for (const v of t.vagas) posicao.set(v.id, v.pos);
  return analise.esquecidos.map((j, i) => {
    const pos = NOMES_POSICAO[posicao.get(j.id)];
    return `<li><span class="i" aria-hidden="true">${i + 1}</span>`
      + `<span class="quem"><b>${escapar(nome(j.id))}</b>${detalheHtml(clube, j.id)}<span class="muted">${pos ? `${pos} · ` : ''}${formatarAnos(j.anos)}</span></span>`
      + `<span class="q">${formatarMinutos(j.min)}</span></li>`;
  }).join('');
}

function curiosidades(analise, nome) {
  const { maiorSequencia: seq, maisMinutosNumAno: mm, maiorReformulacao: ref, soUmaTemporada, elenco } = analise.curiosidades;
  const itens = [];
  if (seq && seq.n > 1) itens.push(['Maior sequência', `${escapar(nome(seq.id))}, ${seq.n} temporadas seguidas (${seq.de}–${seq.ate}).`]);
  if (mm) itens.push(['Mais minutos num só ano', `${escapar(nome(mm.id))}, ${formatarMinutos(mm.min)} em ${mm.ano}.`]);
  if (ref) itens.push(['Maior reformulação', `${ref.ano}, com ${plural(ref.novos, 'cara nova', 'caras novas')}.`]);
  itens.push(['Só uma temporada no time', `${plural(soUmaTemporada, 'jogador', 'jogadores')}.`]);
  itens.push(['Elenco do período', `${plural(elenco, 'jogador diferente', 'jogadores diferentes')}.`]);
  return itens.map(([rotulo, texto]) => `<li><b>${rotulo}:</b> ${texto}</li>`).join('');
}

function gabarito(resultado, clube, nome) {
  return resultado.temporadas.map((t) => {
    const dados = clube.temporadas.find((x) => x.ano === t.ano) ?? {};
    const aviso = dados.avisos?.[0];
    const selo = aviso ? `<a class="selo-parcial" href="sobre.html#${encodeURIComponent(aviso.tipo)}">dados parciais</a>` : '';
    const x = t.vagas.filter((v) => v.acertou).length;
    const vagas = vagasEmOrdem(t.vagas).map((v) =>
      `<li class="vaga ${v.acertou ? 'acertou' : 'errou'}" data-id="${escapar(v.id)}" data-pos="${escapar(v.pos)}">`
      + `<span class="nome">${escapar(nome(v.id))}${detalheHtml(clube, v.id)}</span>${v.acertou ? '' : oculto(' (esqueceu)')}</li>`).join('');
    const competicoes = dados.competicoes ? `<p class="competicoes">${escapar(textoDasCompeticoes(dados.competicoes))}</p>` : '';
    return `<article class="temporada" data-ano="${t.ano}" aria-labelledby="gabarito-${t.ano}">
      <header><h3 class="ano" id="gabarito-${t.ano}">${t.ano}</h3>${selo}<span class="contagem" aria-label="${x} de ${t.vagas.length}">${x}/${t.vagas.length}</span></header>
      <ol class="vagas">${vagas}</ol>${competicoes}</article>`;
  }).join('');
}

// Diálogo "Baixar imagem": prévia no canvas, troca de formato, link de download e Web Share com o arquivo.
function ligarImagem(raiz, dados) {
  const dlg = raiz.querySelector('#dialogo-imagem');
  const canvas = dlg.querySelector('canvas');
  const baixar = dlg.querySelector('#baixar');
  const compartilhar = dlg.querySelector('#compartilhar-imagem');
  const status = dlg.querySelector('.dlg-status');
  let formato = 'story';
  let arquivo = null;
  let url = null;
  let geracao = 0;

  function limpar() {
    arquivo = null;
    if (url) URL.revokeObjectURL(url);
    url = null;
    baixar.removeAttribute('href');
    baixar.removeAttribute('download');
    baixar.setAttribute('aria-disabled', 'true');
    compartilhar.hidden = true;
  }

  async function gerar() {
    const minha = ++geracao;
    limpar();
    status.textContent = 'Gerando imagem…';
    try {
      const m = await imagem();
      await m.desenharResumo(canvas, formato, dados);
      const novo = await m.arquivoDoCanvas(canvas, dados);
      if (minha !== geracao) return;
      arquivo = novo;
      url = URL.createObjectURL(novo);
      baixar.href = url;
      baixar.download = novo.name;
      baixar.removeAttribute('aria-disabled');
      compartilhar.hidden = !navigator.canShare?.({ files: [novo] });
      status.textContent = '';
    } catch {
      if (minha === geracao) status.textContent = 'Não foi possível gerar a imagem. Use "Copiar resultado".';
    }
  }

  raiz.querySelector('#imagem').addEventListener('click', () => {
    if (!dlg.open) dlg.showModal();
    if (!arquivo) gerar();
  });
  dlg.querySelector('.dlg-fechar').addEventListener('click', () => dlg.close());
  for (const b of dlg.querySelectorAll('[data-formato]')) {
    b.addEventListener('click', () => {
      if (b.dataset.formato === formato) return;
      formato = b.dataset.formato;
      for (const outro of dlg.querySelectorAll('[data-formato]')) outro.setAttribute('aria-pressed', String(outro === b));
      canvas.setAttribute('aria-label', `Prévia da imagem do resultado (${formato})`);
      gerar();
    });
  }
  compartilhar.addEventListener('click', async () => {
    if (!arquivo) return;
    try {
      await navigator.share({ files: [arquivo], title: 'De Cabeça · Escalações' });
    } catch (e) {
      if (e?.name !== 'AbortError') status.textContent = 'Não deu para compartilhar. Use "Baixar imagem".';
    }
  });
}

/**
 * Monta a tela final dentro de `raiz` (substitui o conteúdo).
 * @param {HTMLElement} raiz
 * @param {{ resultado: Object, analise: Object, clube: Object, recorde: { novo: boolean, anterior: Object|null },
 *   aoJogarDeNovo: () => void, aoTrocar: () => void }} opcoes
 */
export function montarFim(raiz, { resultado, analise, clube, recorde, aoJogarDeNovo, aoTrocar }) {
  const doc = raiz.ownerDocument;
  const nome = (id) => clube.jogadores?.[id]?.nome ?? id;
  const periodo = resultado.de === resultado.ate ? `${resultado.de}` : `${resultado.de}–${resultado.ate}`;
  const texto = textoCompartilhar(resultado, clube);
  const textoRecorde = textoDoRecorde(recorde);

  raiz.innerHTML = `
    <p class="olho">${escapar(clube.nome)} · ${periodo}</p>
    <h1 class="so-leitor" id="titulo-fim" tabindex="-1">Fim de jogo: ${escapar(clube.nome)}, ${periodo}</h1>
    <div class="placar-fim">
      <p class="grande"><span id="placar-final">${resultado.acertos}<small> / ${resultado.total}</small></span></p>
      <div class="placar-texto">
        <p class="pct"><span id="percentual">${analise.percentual}%</span> de acerto</p>
        <p class="muted"><span id="motivo">${MOTIVOS[resultado.motivo] ?? ''}</span> · <span id="tempo-final">${formatarTempo(resultado.tempoMs)}</span></p>
        <p id="recorde" class="recorde${recorde?.novo ? ' novo' : ''}">${escapar(textoRecorde)}</p>
      </div>
    </div>
    <div class="destaques">${destaques(analise, nome)}</div>
    <div class="duas">
      <div>
        <h2>Acertos por temporada</h2>
        <ol id="grafico-temporadas" class="grafico${analise.porTemporada.length > 10 ? ' muitas' : ''}">${grafico(analise.porTemporada)}</ol>
        <h2>Por posição</h2>
        <ul id="por-posicao" class="posicoes">${porPosicao(analise)}</ul>
      </div>
      <div>
        <h2>Os esquecidos que mais jogaram</h2>
        <p class="muted sub">Minutos somados no período escolhido</p>
        ${analise.esquecidos.length ? `<ol id="esquecidos" class="lista">${esquecidos(analise, resultado, nome, clube)}</ol>`
          : '<ol id="esquecidos" class="lista"></ol><p class="muted">Ninguém: você lembrou de todos.</p>'}
      </div>
    </div>
    <h2>Curiosidades</h2>
    <ul id="curiosidades" class="curiosidades">${curiosidades(analise, nome)}</ul>
    <h2>Compartilhe</h2>
    <div class="share">
      <div id="caixa-texto"><pre id="texto-compartilhar">${escapar(texto)}</pre></div>
      <div class="acoes">
        <button type="button" id="copiar" class="btn primary">Copiar resultado</button>
        <button type="button" id="imagem" class="btn" aria-haspopup="dialog">Baixar imagem</button>
        <button type="button" id="jogar-de-novo" class="btn">Jogar de novo</button>
        <button type="button" id="trocar" class="btn">Trocar time ou período</button>
        <p id="copiado" class="copiado" aria-live="polite"></p>
      </div>
    </div>
    <h2>Gabarito</h2>
    <p class="muted sub">Em vermelho, quem você esqueceu.</p>
    <div id="gabarito" class="grade-temporadas">${gabarito(resultado, clube, nome)}</div>
    <dialog id="dialogo-imagem" class="dlg" aria-labelledby="titulo-imagem">
      <div class="dlg-topo"><h2 id="titulo-imagem">Imagem do resultado</h2>
        <button type="button" class="dlg-fechar" aria-label="Fechar">×</button></div>
      <div class="seg" role="group" aria-label="Formato da imagem">
        ${Object.entries(FORMATOS_IMAGEM).map(([k, rotulo]) => `<button type="button" data-formato="${k}" aria-pressed="${k === 'story'}">${rotulo}</button>`).join('')}
      </div>
      <div class="dlg-previa"><canvas role="img" aria-label="Prévia da imagem do resultado"></canvas></div>
      <p class="dlg-status" role="status" aria-live="polite"></p>
      <button type="button" id="compartilhar-imagem" class="btn primary dlg-principal" hidden>Compartilhar imagem</button>
      <a id="baixar" class="btn dlg-principal" aria-disabled="true">Baixar imagem</a>
    </dialog>`;
  raiz.setAttribute('aria-labelledby', 'titulo-fim');

  const $ = (seletor) => raiz.querySelector(seletor);
  const copiado = $('#copiado');

  // Sem área de transferência (permissão negada, página sem HTTPS): o texto vira uma caixa já selecionada.
  function mostrarParaCopiar() {
    const caixa = doc.createElement('textarea');
    caixa.id = 'texto-compartilhar';
    caixa.className = 'texto-copiar';
    caixa.readOnly = true;
    caixa.rows = texto.split('\n').length;
    caixa.value = texto;
    caixa.setAttribute('aria-label', 'Resultado para copiar');
    $('#caixa-texto').replaceChildren(caixa);
    caixa.focus();
    caixa.select();
    copiado.textContent = 'Não deu para copiar sozinho. O texto está selecionado: copie com Ctrl+C (ou toque e segure).';
  }

  $('#copiar').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(texto);
      copiado.textContent = 'Copiado! É só colar.';
    } catch {
      mostrarParaCopiar();
    }
  });
  ligarImagem(raiz, { resultado, analise, clube });
  $('#jogar-de-novo').addEventListener('click', () => aoJogarDeNovo());
  $('#trocar').addEventListener('click', () => aoTrocar());

  $('#titulo-fim').focus({ preventScroll: true });
}
