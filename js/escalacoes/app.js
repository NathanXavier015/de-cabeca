// Escalações: carrega o índice, mostra a data da atualização, monta a escolha a partir do # (link de desafio) e leva à partida.
import { carregarIndice, carregarClube } from './dados.js';
import { lerHash } from './rota.js';
import { montarEscolha, MENSAGEM_ERRO_DADOS } from './ui-escolha.js';
import { montarPartida } from './ui-partida.js';
import { criarPartida } from './partida.js';

const dataBrasileira = (iso) => iso.split('-').reverse().join('/');
const telas = () => ['tela-escolha', 'tela-partida', 'tela-fim'].map((id) => document.getElementById(id));

function mostrar(id) {
  for (const tela of telas()) tela.hidden = tela.id !== id;
  window.scrollTo(0, 0);
}

// Provisório até a Task 14: o fim mostra só o placar.
function terminar(resultado) {
  const fim = document.getElementById('tela-fim');
  fim.replaceChildren();
  const placar = document.createElement('p');
  placar.id = 'placar-final';
  placar.textContent = `${resultado.acertos} / ${resultado.total}`;
  fim.append(placar);
  mostrar('tela-fim');
}

function jogar({ clube, de, ate }) {
  mostrar('tela-partida');
  montarPartida(document.getElementById('tela-partida'), {
    partida: criarPartida({ clube, de, ate }),
    clube,
    aoTerminar: terminar,
  });
}

async function iniciar() {
  let indice;
  try {
    indice = await carregarIndice();
  } catch {
    const erro = document.getElementById('erro-dados');
    erro.textContent = MENSAGEM_ERRO_DADOS;
    erro.hidden = false;
    return;
  }
  document.getElementById('atualizado').textContent = dataBrasileira(indice.atualizado_em);
  montarEscolha(document.getElementById('tela-escolha'), {
    indice,
    inicial: lerHash(location.hash, indice),
    carregarClube: (sigla) => carregarClube(sigla),
    aoJogar: jogar,
  });
}

iniciar();
