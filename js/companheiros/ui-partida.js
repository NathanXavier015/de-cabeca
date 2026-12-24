// Tela da partida: pistas, campo de chute, pular e o que já foi tentado.
import { criarRecado, escapar } from '../comum/tela.js';
import { montarBusca } from './ui-busca.js';

const legenda = (p) => [p.detalhe, p.nasc].filter(Boolean).join(' · ');

function linhaDaPista(p, k, { aberta, clubes, nova }) {
  if (!aberta) return `<li class="pista fechada"><span class="num">${k + 1}</span><span class="quem">Pista ${k + 1}</span></li>`;
  return `<li class="pista${nova ? ' nova' : ''}"><span class="num">${k + 1}</span>
    <span class="quem"><b>${escapar(p.nome)}</b> <small>${escapar(legenda(p))}</small></span>
    ${clubes ? `<span class="clube">${escapar(p.time)}</span>` : ''}</li>`;
}

function textoDoPulo(partida) {
  if (partida.ultimaChance()) return 'Desistir';
  if (partida.modo === 'todas') return 'Ver os clubes';
  return partida.visiveis() < partida.total ? 'Pular e ver a próxima pista' : 'Pular e ver os clubes';
}

/**
 * Monta a partida dentro de `raiz` (substitui o conteúdo).
 * @param {HTMLElement} raiz
 * @param {{ olho: string, desafio: Object, partida: Object, busca: Object, aoMudar: () => void, aoTerminar: () => void }} o
 */
export function montarPartida(raiz, { olho, desafio, partida, busca, aoMudar, aoTerminar }) {
  raiz.innerHTML = `
    <p class="olho">${escapar(olho)}</p>
    <h1 id="titulo">Quem jogou com todos eles?</h1>
    <p class="intro">${partida.modo === 'todas'
      ? 'Cada um dividiu o time com ele num clube ou seleção diferente. Chute até acertar: o que conta é o número de chutes.'
      : 'Cada um dividiu o time com ele num clube ou seleção diferente. A cada erro, abre mais uma pista.'}</p>
    <ol id="pistas" class="pistas"></ol>
    <div id="busca"></div>
    <p id="recado" class="recado" aria-live="polite"></p>
    <button type="button" id="pular" class="btn"></button>
    <p id="chutes" class="chutes"></p>`;
  const $ = (seletor) => raiz.querySelector(seletor);
  const avisar = criarRecado($('#recado'));
  const nome = (id) => busca.pessoa(id)?.nome ?? 'Alguém';

  function desenhar(nova = -1) {
    const clubes = partida.clubesVisiveis();
    $('#pistas').innerHTML = desafio.pistas.map((p, k) => linhaDaPista(p, k, { aberta: k < partida.visiveis(), clubes, nova: k === nova })).join('');
    $('#pistas').classList.toggle('com-clubes', clubes);
    $('#pular').textContent = textoDoPulo(partida);
    const feitos = partida.lances().map((id) => (id === null ? '<li class="pulou">pulou</li>' : `<li>${escapar(nome(id))}</li>`));
    $('#chutes').innerHTML = feitos.length ? `<span class="muted">Até agora:</span> <ul>${feitos.join('')}</ul>` : '';
  }

  // Depois de um erro ou de um pulo: salva, mostra o que abriu e conta para o leitor de tela.
  function seguir(antes, comeco) {
    aoMudar();
    if (partida.encerrada()) return aoTerminar();
    const abriu = partida.visiveis() > antes.visiveis ? partida.visiveis() - 1 : -1;
    desenhar(abriu);
    const chutes = partida.lances().filter(Boolean).length;
    if (abriu >= 0) avisar(`${comeco}Pista ${abriu + 1}: ${desafio.pistas[abriu].nome}.`, 'erro');
    else if (!antes.clubes && partida.clubesVisiveis()) avisar(`${comeco}${partida.modo === 'todas' ? 'Agora com os clubes.' : 'Última chance, agora com os clubes.'}`, 'ajuda');
    else avisar(`${comeco}${chutes} ${chutes === 1 ? 'chute' : 'chutes'} até agora.`, 'erro');
  }
  const retrato = () => ({ visiveis: partida.visiveis(), clubes: partida.clubesVisiveis() });

  const campo = montarBusca($('#busca'), {
    busca,
    rotulo: 'Quem é o jogador misterioso?',
    botao: 'Chutar',
    aoEscolher(id) {
      const antes = retrato();
      const r = partida.chutar(id);
      if (r === 'repetido') avisar(`${nome(id)} você já chutou.`, 'aviso');
      else if (r === 'pista') avisar(`${nome(id)} é uma das pistas.`, 'aviso');
      else seguir(antes, `${nome(id)} não é ele. `);
      if (!partida.encerrada()) campo.focar();
    },
    aoFalhar(tipo, texto) {
      avisar(tipo === 'ambiguo' ? 'Mais de um jogador com esse nome. Escolha na lista.' : `Não achei “${texto}”. Confira o nome e escolha na lista.`, 'aviso');
    },
  });
  $('#pular').addEventListener('click', () => {
    if (partida.ultimaChance() && !confirm('Desistir e ver quem era?')) return;
    const antes = retrato();
    partida.pular();
    seguir(antes, '');
  });

  desenhar();
  campo.focar();
}
