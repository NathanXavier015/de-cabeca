// Escalações: carrega o índice, mostra a data da atualização e monta a escolha a partir do # (link de desafio).
import { carregarIndice, carregarClube } from './dados.js';
import { lerHash } from './rota.js';
import { montarEscolha, MENSAGEM_ERRO_DADOS } from './ui-escolha.js';

const dataBrasileira = (iso) => iso.split('-').reverse().join('/');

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
    aoJogar: () => {}, // a partida chega na Task 13
  });
}

iniciar();
