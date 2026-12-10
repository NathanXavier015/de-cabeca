// Escalações: carrega o índice, mostra a data da atualização, monta a escolha a partir do # (link de desafio),
// leva à partida e, no fim, à tela final com análise e recorde pessoal.
import { carregarIndice, carregarClube } from './dados.js';
import { lerHash } from './rota.js';
import { montarEscolha, MENSAGEM_ERRO_DADOS } from './ui-escolha.js';
import { montarPartida } from './ui-partida.js';
import { montarFim } from './ui-fim.js';
import { criarPartida } from './partida.js';
import { analisar } from './analise.js';
import { criarRecordes } from '../comum/armazenamento.js';

const dataBrasileira = (iso) => iso.split('-').reverse().join('/');
const telas = () => ['tela-escolha', 'tela-partida', 'tela-fim'].map((id) => document.getElementById(id));

function mostrar(id) {
  for (const tela of telas()) tela.hidden = tela.id !== id;
  window.scrollTo(0, 0);
}

const recordes = criarRecordes();
let escolha = null; // o que montarEscolha devolveu

function terminar({ clube, de, ate }, resultado) {
  const analise = analisar(resultado, clube);
  const recorde = recordes.registrar(resultado);
  mostrar('tela-fim');
  montarFim(document.getElementById('tela-fim'), {
    resultado,
    analise,
    clube,
    recorde,
    aoJogarDeNovo: () => jogar({ clube, de, ate }),
    aoTrocar: () => {
      escolha?.atualizar();
      mostrar('tela-escolha');
    },
  });
}

function jogar({ clube, de, ate }) {
  mostrar('tela-partida');
  montarPartida(document.getElementById('tela-partida'), {
    partida: criarPartida({ clube, de, ate }),
    clube,
    aoTerminar: (resultado) => terminar({ clube, de, ate }, resultado),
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
  escolha = montarEscolha(document.getElementById('tela-escolha'), {
    indice,
    recordes,
    inicial: lerHash(location.hash, indice),
    carregarClube: (sigla) => carregarClube(sigla),
    aoJogar: jogar,
  });
}

iniciar();
