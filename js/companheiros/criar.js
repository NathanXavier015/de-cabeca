// Tela de criar um desafio: carrega os nomes e as carreiras e liga a montagem ao endereço (recarregar não perde o que foi feito).
import { criarBusca } from './busca.js';
import { lerCodigo } from './codigo.js';
import { carregarCarreiras, carregarNomes, carregarTimes } from './dados.js';
import { montarCriacao } from './ui-criar.js';

const MENSAGEM_ERRO_DADOS = 'Não foi possível carregar os jogadores. Confira a conexão e recarregue a página.';

function falhou() {
  const erro = document.getElementById('erro-dados');
  erro.textContent = MENSAGEM_ERRO_DADOS;
  erro.hidden = false;
}

try {
  const [nomes, carreiras] = await Promise.all([carregarNomes(), carregarCarreiras()]);
  montarCriacao(document.getElementById('criar'), {
    busca: criarBusca(nomes),
    carreiras,
    carregarTimes: (ids) => carregarTimes(ids),
    inicial: lerCodigo(location.hash),
    aoMudar: (codigo) => history.replaceState(null, '', codigo ? `#desafio=${codigo}` : location.pathname),
    aoFalhar: falhou,
  });
} catch {
  falhou();
}
