// Tela final: ingresso com o placar, recorde, compartilhar, destaques, gráficos, esquecidos, curiosidades e gabarito.
import { timePorSigla } from '../config.js';
import { formatarTempo, formatarMinutos, formatarAnos } from '../comum/formato.js';
import { icone } from '../comum/icones.js';
import { escapar } from '../comum/tela.js';
import { acoesDoResultado, ingresso, ligarResultado } from '../comum/ui-resultado.js';
import { nomeDoArquivo, textoCompartilhar } from './compartilhar.js';
import { vagasEmOrdem, textoDasCompeticoes, campeaoDoCartao } from './ui-partida.js';

// Texto que só o leitor de tela ouve: une rótulo, valor e contexto dos cartões numa frase.
const oculto = (s) => `<span class="so-leitor">${s}</span>`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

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
      <header><h3 class="ano" id="gabarito-${t.ano}">${t.ano}</h3>${selo}<span class="contagem" aria-label="${x} de ${t.vagas.length}">${x}/${t.vagas.length}</span></header>${campeaoDoCartao(dados)}
      <ol class="vagas">${vagas}</ol>${competicoes}</article>`;
  }).join('');
}

// Uma fileira de 11 casas por temporada; com muitas, em duas colunas.
function ingressoDaPartida({ resultado, analise, clube, periodo }) {
  const escudo = timePorSigla(clube.sigla)?.escudo;
  const fileiras = resultado.temporadas.map((t, k) => {
    const acertos = t.vagas.filter((v) => v.acertou).length;
    return `<li aria-label="${t.ano}: ${acertos} de ${t.vagas.length}" style="--k: ${k}"><b aria-hidden="true">${t.ano}</b>`
      + `<span aria-hidden="true">${t.vagas.map((v) => `<i${v.acertou ? ' class="ok"' : ''}></i>`).join('')}</span></li>`;
  }).join('');
  return ingresso({
    jogo: 'Escalações',
    selo: 'Fim de jogo',
    corpo: `<div class="escalado"><div class="placar-ingresso">
        <p class="do-clube">${escudo ? `<img src="../img/escudos/${encodeURIComponent(escudo)}" alt="" width="52" height="52">` : ''}<span><b>${escapar(clube.nome)}</b> ${periodo}</span></p>
        <p class="placar" id="placar-final">${resultado.acertos}<small> / ${resultado.total}</small></p>
      </div>
      <ol class="temporadas${resultado.temporadas.length > 8 ? ' muitas' : ''}" style="--metade: ${Math.ceil(resultado.temporadas.length / 2)}">${fileiras}</ol></div>`,
    canhoto: [['Acerto', `<span id="percentual">${analise.percentual}%</span>`], ['Tempo', `<span id="tempo-final">${formatarTempo(resultado.tempoMs)}</span>`],
      ['Temporadas', `${resultado.temporadas.length}`]],
  });
}

/**
 * Monta a tela final dentro de `raiz` (substitui o conteúdo).
 * @param {HTMLElement} raiz
 * @param {{ resultado: Object, analise: Object, clube: Object, recorde: { novo: boolean, anterior: Object|null },
 *   aoJogarDeNovo: () => void, aoTrocar: () => void }} opcoes
 */
export function montarFim(raiz, { resultado, analise, clube, recorde, aoJogarDeNovo, aoTrocar }) {
  const nome = (id) => clube.jogadores?.[id]?.nome ?? id;
  const periodo = resultado.de === resultado.ate ? `${resultado.de}` : `${resultado.de}–${resultado.ate}`;
  const texto = textoCompartilhar(resultado, clube);
  const textoRecorde = textoDoRecorde(recorde);

  raiz.innerHTML = `
    <h1 class="so-leitor" id="titulo-fim" tabindex="-1">Fim de jogo: ${escapar(clube.nome)}, ${periodo}</h1>
    <div class="resultado agora">
      <div>${ingressoDaPartida({ resultado, analise, clube, periodo })}</div>
      <div class="ao-lado">
        <h2 id="motivo">${MOTIVOS[resultado.motivo] ?? 'Fim de jogo'}</h2>
        <p id="recorde" class="recorde${recorde?.novo ? ' novo' : ''}">${escapar(textoRecorde)}</p>
        ${acoesDoResultado('Mostra os jogadores, a ordem em que você lembrou e o que tentou')}
        <div class="de-novo">
          <button type="button" id="jogar-de-novo" class="btn">${icone('denovo')}Jogar de novo</button>
          <button type="button" id="trocar" class="btn">Trocar time ou período</button>
        </div>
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
    <h2>Gabarito</h2>
    <p class="muted sub">Em vermelho, quem você esqueceu.</p>
    <div id="gabarito" class="grade-temporadas">${gabarito(resultado, clube, nome)}</div>`;
  raiz.setAttribute('aria-labelledby', 'titulo-fim');

  const $ = (seletor) => raiz.querySelector(seletor);
  ligarResultado(raiz, {
    texto: () => texto, titulo: 'De Cabeça · Escalações',
    desenho: { carregar: () => import('./imagem.js'), dados: () => ({ resultado, analise, clube }), arquivo: () => nomeDoArquivo({ sigla: clube.sigla, de: resultado.de, ate: resultado.ate }),
      detalhes: { carregar: () => import('./detalhes.js'), dados: () => ({ resultado, analise, clube }) } },
  });
  $('#jogar-de-novo').addEventListener('click', () => aoJogarDeNovo());
  $('#trocar').addEventListener('click', () => aoTrocar());

  $('#titulo-fim').focus({ preventScroll: true });
}
