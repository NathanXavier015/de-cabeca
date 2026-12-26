// Tela de criar um desafio: carrega os nomes e as carreiras e guarda a montagem na aba, para recarregar não perder o que foi feito.
// Ela não vai para o endereço: quem copiasse a barra em vez do link entregaria a resposta.
import { criarBusca } from '../comum/busca.js';
import { carregarCarreiras, carregarCredito, carregarEscudos, carregarFotos, carregarNomes, carregarTimes } from './dados.js';
import { criarFotos } from './fotos.js';
import { criarEscudos } from './pessoa.js';
import { montarCriacao } from './ui-criar.js';
import { ligarFotos } from './ui-foto.js';

const CHAVE = 'decabeca:companheiros:montagem';
const MENSAGEM_ERRO_DADOS = 'Não foi possível carregar os jogadores. Confira a conexão e recarregue a página.';

function lerMontagem() {
  try {
    const m = JSON.parse(sessionStorage.getItem(CHAVE));
    return typeof m?.resposta === 'string' && Array.isArray(m.pistas) ? m : null;
  } catch {
    return null;
  }
}
function guardarMontagem(montagem) {
  try {
    if (montagem) sessionStorage.setItem(CHAVE, JSON.stringify(montagem));
    else sessionStorage.removeItem(CHAVE);
  } catch { /* sem armazenamento, só se perde ao recarregar */ }
}

function falhou() {
  const erro = document.getElementById('erro-dados');
  erro.textContent = MENSAGEM_ERRO_DADOS;
  erro.hidden = false;
}

try {
  const [nomes, carreiras, comEscudo, comFoto] = await Promise.all([carregarNomes(), carregarCarreiras(), carregarEscudos(), carregarFotos()]);
  const fotos = criarFotos(comFoto);
  ligarFotos({ carregarCredito: (id) => carregarCredito(id), aoFalhar: fotos.naoAbriu });
  montarCriacao(document.getElementById('criar'), {
    busca: criarBusca(nomes),
    carreiras,
    escudos: criarEscudos(comEscudo),
    fotos,
    carregarTimes: (ids) => carregarTimes(ids),
    inicial: lerMontagem(),
    aoMudar: guardarMontagem,
    aoFalhar: falhou,
  });
} catch {
  falhou();
}
