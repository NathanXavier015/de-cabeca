// Tela da partida: pistas, campo de chute, pular e o que já foi tentado.
import { criarRecado, escapar } from '../comum/tela.js';
import { entregaAResposta } from './fotos.js';
import { avaliarLances, fraseDoPalpite } from './palpite.js';
import { nomeEmHtml, nomeInteiro } from './pessoa.js';
import { montarBusca } from '../comum/ui-busca.js';
import { listaDeChutes } from './ui-palpites.js';

const ESPERA_DO_PALPITE_MS = 900; // rede lenta: o recado sai sem o palpite, e as marcas chegam depois
const noPrazo = (promessa) => Promise.race([promessa, new Promise((ok) => setTimeout(ok, ESPERA_DO_PALPITE_MS, null))]);

// O escudo no lugar do nome; quem não reconhece toca nele e lê. Sem imagem, o nome.
function clube(p, k, { escudos, escrito }) {
  if (!escudos.tem(p.idTime)) return `<span class="clube">${escapar(p.time)}</span>`;
  return `<button type="button" class="clube" data-k="${k}" aria-expanded="${escrito}" title="${escapar(p.time)}">${escrito ? `<span>${escapar(p.time)}</span>` : ''}${escudos.imagem(p.idTime, p.time)}</button>`;
}

function linhaDaPista(p, k, { aberta, clubes, nova, escudos, escrito, foto }) {
  if (!aberta) return `<li class="pista fechada"><span class="num">${k + 1}</span><span class="quem">Pista ${k + 1}</span></li>`;
  return `<li class="pista${nova ? ' nova' : ''}"><span class="num">${k + 1}</span>${foto}
    <span class="quem">${nomeEmHtml(p)}</span>
    ${clubes ? clube(p, k, { escudos, escrito }) : ''}</li>`;
}

function textoDoPulo(partida) {
  if (partida.ultimaChance()) return 'Desistir';
  if (partida.modo === 'todas') return 'Ver os clubes';
  return partida.visiveis() < partida.total ? 'Pular e ver a próxima pista' : 'Pular e ver os clubes';
}

/**
 * Monta a partida dentro de `raiz` (substitui o conteúdo).
 * @param {HTMLElement} raiz
 * @param {{ olho: string, desafio: Object, partida: Object, busca: Object, escudos: Object, fotos: Object, avaliar: Function, aoMudar: () => void, aoTerminar: () => void }} o
 *   avaliar: criarAvaliador()
 */
export function montarPartida(raiz, { olho, desafio, partida, busca, escudos, fotos, avaliar, aoMudar, aoTerminar }) {
  raiz.innerHTML = `
    <p class="olho">${escapar(olho)}</p>
    <h1 id="titulo">Quem jogou com todos eles?</h1>
    <p class="intro">${partida.modo === 'todas'
      ? 'Cada um dividiu o time com ele num clube ou seleção diferente. Chute até acertar: o que conta é o número de chutes.'
      : 'Cada um dividiu o time com ele num clube ou seleção diferente. A cada erro, abre mais uma pista.'}</p>
    <ol id="pistas" class="pistas"></ol>
    <p id="dica-escudos" class="nota" hidden>Não reconheceu um escudo? Toque nele para ver o nome.</p>
    <div id="busca"></div>
    <p id="recado" class="recado" aria-live="polite"></p>
    <button type="button" id="pular" class="btn"></button>
    <section id="chutes" class="chutes" aria-label="Seus chutes"></section>`;
  const $ = (seletor) => raiz.querySelector(seletor);
  const avisar = criarRecado($('#recado'));
  const pessoa = (id) => busca.pessoa(id) ?? { id, nome: 'Alguém' };
  const nome = (id) => nomeInteiro(pessoa(id));
  const lista = $('#chutes');
  const marcas = new Map(); // chute -> marcas contra as pistas abertas; null = sem os dados
  const escritos = new Set(); // pistas com o nome do clube à vista

  // Com o misterioso junto na foto, ela só aparece no fim.
  const esconder = (p) => fotos.tem(p) && entregaAResposta(fotos.codigo(p), desafio.resposta, p);
  const foto = (p) => fotos.quadro(p, { largura: 250, amplia: true, esconder: esconder(p) });

  const desenharChutes = () => { lista.innerHTML = listaDeChutes({ lances: partida.lances(), desafio, marcas, pessoa, foto: (p) => fotos.quadro(p, { esconder: esconder(p) }) }); };
  async function conferir() {
    for (const [id, m] of await avaliarLances({ lances: partida.lances(), desafio, modo: partida.modo }, avaliar)) marcas.set(id, m);
    desenharChutes();
  }

  function desenhar(nova = -1) {
    const clubes = partida.clubesVisiveis();
    $('#pistas').innerHTML = desafio.pistas.map((p, k) => linhaDaPista(p, k, { aberta: k < partida.visiveis(), clubes, nova: k === nova, escudos, escrito: escritos.has(k), foto: foto(p) })).join('');
    $('#dica-escudos').hidden = !clubes || !desafio.pistas.some((p) => escudos.tem(p.idTime));
    $('#pular').textContent = textoDoPulo(partida);
    desenharChutes();
  }

  // Depois de um erro ou de um pulo: salva, mostra o que abriu, confere o chute e conta para o leitor de tela.
  async function seguir(antes, chute = null) {
    aoMudar();
    if (partida.encerrada()) return aoTerminar();
    const abriu = partida.visiveis() > antes.visiveis ? partida.visiveis() - 1 : -1;
    desenhar(abriu);
    let comeco = '';
    if (chute) {
      const ate = partida.lances().length;
      avisar('');
      await noPrazo(conferir());
      if (partida.lances().length !== ate) return; // já houve outro lance: vale o recado dele
      comeco = `${fraseDoPalpite(nome(chute), desafio.pistas.map(nomeInteiro), marcas.get(chute) ?? null)} `;
    }
    const chutes = partida.lances().filter(Boolean).length;
    if (abriu >= 0) avisar(`${comeco}Pista ${abriu + 1}: ${nomeInteiro(desafio.pistas[abriu])}.`, 'erro');
    else if (!antes.clubes && partida.clubesVisiveis()) avisar(`${comeco}${partida.modo === 'todas' ? 'Agora com os clubes.' : 'Última chance, agora com os clubes.'}`, 'ajuda');
    else avisar(`${comeco}${chutes} ${chutes === 1 ? 'chute' : 'chutes'} até agora.`, 'erro');
  }
  const retrato = () => ({ visiveis: partida.visiveis(), clubes: partida.clubesVisiveis() });

  const campo = montarBusca($('#busca'), {
    busca,
    fotos,
    rotulo: 'Quem é o jogador misterioso?',
    botao: 'Chutar',
    aoEscolher(id) {
      const antes = retrato();
      const r = partida.chutar(id);
      if (r === 'repetido') avisar(`${nome(id)} você já chutou.`, 'aviso');
      else if (r === 'pista') avisar(`${nome(id)} é uma das pistas.`, 'aviso');
      else seguir(antes, id);
      if (!partida.encerrada()) campo.focar();
    },
    aoFalhar(tipo, texto) {
      avisar(tipo === 'ambiguo' ? 'Mais de um jogador com esse nome. Escolha na lista.' : `Não achei “${texto}”. Confira o nome e escolha na lista.`, 'aviso');
    },
  });
  $('#pistas').addEventListener('click', (e) => {
    const botao = e.target.closest('button.clube');
    if (!botao) return;
    const k = Number(botao.dataset.k);
    if (!escritos.delete(k)) escritos.add(k);
    desenhar();
    $(`button.clube[data-k="${k}"]`).focus({ preventScroll: true });
  });
  $('#pular').addEventListener('click', () => {
    if (partida.ultimaChance() && !confirm('Desistir e ver quem era?')) return;
    const antes = retrato();
    partida.pular();
    seguir(antes);
  });

  desenhar();
  avaliar(null, []); // já baixa a lista de carreiras, para o primeiro chute não esperar
  if (partida.lances().some(Boolean)) conferir();
  campo.focar();
}
