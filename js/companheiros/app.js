// Companheiros: abre o desafio do endereço (ou o de hoje), guarda cada lance e avisa quando o dia vira.
import { criarBusca } from './busca.js';
import { escreverCodigo, lerCodigo } from './codigo.js';
import { textoCompartilhar } from './compartilhar.js';
import { montarDesafio } from './criacao.js';
import { carregarCarreiras, carregarCredito, carregarDia, carregarEscudos, carregarFotos, carregarIndice, carregarNomes, carregarTimes } from './dados.js';
import { dataPorExtenso, hojeEmBrasilia, somarDias } from './dias.js';
import { criarFotos } from './fotos.js';
import { CHAVE_DOS_CRIADOS, comoComecou, criarHistorico, resumir } from './historico.js';
import { criarAvaliador } from './palpite.js';
import { criarPartida } from './partida.js';
import { comApelidos, criarEscudos } from './pessoa.js';
import { escreverRota, lerRota } from './rota.js';
import { montarAnteriores } from './ui-anteriores.js';
import { montarFim } from './ui-fim.js';
import { ligarFotos } from './ui-foto.js';
import { montarPartida } from './ui-partida.js';

const MENSAGEM_ERRO_DADOS = 'Não foi possível carregar o desafio. Confira a conexão e recarregue a página.';
const CONFERIR_O_DIA_MS = 60000;

const tela = document.getElementById('tela');
const erro = document.getElementById('erro-dados');
const avisoNovo = document.getElementById('aviso-novo');
const historico = criarHistorico();
const historicoDosCriados = criarHistorico(undefined, CHAVE_DOS_CRIADOS);
const base = Promise.all([carregarIndice(), carregarNomes(), carregarEscudos(), carregarFotos()]);
const avaliar = criarAvaliador({ carreiras: () => carregarCarreiras(), times: (ids) => carregarTimes(ids) });
base.catch(() => {}); // o erro aparece em abrir()

let hoje = hojeEmBrasilia();
let vez = 0; // só a última tela pedida aparece
let busca = null;
let escudos = null;
let fotos = null;

function telaDoDia({ desafio: deAgora, data, primeiro }) {
  const antigo = historico.ler(data);
  const desafio = comoComecou(deAgora, antigo);
  const ganhou = desafio === deAgora ? null : deAgora.pistas.find((p) => p.idTime === deAgora.acrescentada);
  const olho = `Jogo 2 · ${dataPorExtenso(data)} · nº ${desafio.n}`;
  const trocado = antigo !== null && antigo.resposta !== desafio.resposta.id;
  const terminado = antigo?.resultado ? antigo : null;

  function fim(resultado, lances, focar) {
    const anterior = somarDias(data, -1);
    const resumo = resumir(historico.todos(), hoje);
    montarFim(tela, {
      olho, desafio, resultado, lances, pessoa: busca.pessoa, escudos, fotos, avaliar, modo: 'uma', focar, resumo,
      selo: dataPorExtenso(data),
      canhoto: [['Desafio', `nº ${desafio.n}`], ['Chutes', `${resultado.chutes}`], ...(resumo.sequencia ? [['Sequência', `${resumo.sequencia}`]] : [])],
      arquivo: `de-cabeca-companheiros-${desafio.n}.png`,
      trocado: trocado && terminado !== null, ganhou,
      texto: (sinais) => textoCompartilhar({ n: desafio.n, data, total: desafio.pistas.length, resultado, sinais }),
      ligacoes: [
        ...(anterior >= primeiro ? [{ href: escreverRota({ tela: 'dia', data: anterior }), texto: data === hoje ? 'Jogar o de ontem' : 'Jogar o dia anterior' }] : []),
        { href: '#anteriores', texto: 'Todos os anteriores' },
      ],
    });
  }
  if (terminado) return fim(terminado.resultado, trocado ? [] : terminado.lances, false);

  const noDia = data === hoje;
  const partida = criarPartida(desafio, trocado ? [] : antigo?.lances);
  const guardar = () => historico.guardar(data, { resposta: desafio.resposta.id, lances: partida.lances(), resultado: partida.resultado(), noDia, pistas: desafio.pistas.length });
  montarPartida(tela, { olho, desafio, partida, busca, escudos, fotos, avaliar, aoMudar: guardar, aoTerminar: () => fim(partida.resultado(), partida.lances(), true) });
}

// Desafio que um amigo montou: fica guardado à parte, sem mexer na sequência do diário.
function telaDoCriado(desafio, codigo) {
  const olho = 'Desafio de um amigo';
  const { modo } = desafio;
  const fim = (resultado, focar) => montarFim(tela, {
    olho, desafio, resultado, lances: partida.lances(), pessoa: busca.pessoa, escudos, fotos, avaliar, modo, focar, trocado: false, resumo: null,
    selo: olho, canhoto: [['Pistas', `${desafio.pistas.length}`], ['Chutes', `${resultado.chutes}`]], arquivo: 'de-cabeca-companheiros-desafio.png',
    texto: (sinais) => textoCompartilhar({ codigo, modo, total: desafio.pistas.length, resultado, sinais }),
    ligacoes: [{ href: 'criar.html', texto: 'Criar o meu desafio' }, { href: escreverRota({ tela: 'dia', data: hoje }), texto: 'Jogar o desafio de hoje' }],
  });
  const antigo = historicoDosCriados.ler(codigo);
  const partida = criarPartida(desafio, antigo?.lances, modo);
  if (partida.encerrada()) return fim(partida.resultado(), false);
  montarPartida(tela, {
    olho, desafio, partida, busca, escudos, fotos, avaliar,
    aoMudar: () => historicoDosCriados.guardar(codigo, { resposta: desafio.resposta.id, lances: partida.lances(), resultado: partida.resultado(), noDia: false }),
    aoTerminar: () => fim(partida.resultado(), true),
  });
}

function criadoNaoAbre(titulo, texto) {
  tela.innerHTML = `<p class="olho">Desafio de um amigo</p><h1 id="titulo">${titulo}</h1><p class="intro">${texto}</p>
    <p class="ligacoes"><a class="btn primary" href="${escreverRota({ tela: 'dia', data: hoje })}">Jogar o desafio de hoje</a></p>`;
}

async function abrirCriado(texto, aindaVale) {
  const lido = lerCodigo(texto);
  if (!lido) return criadoNaoAbre('Código incompleto ou errado', 'Confira se o link ou o código veio inteiro e tente de novo aqui embaixo.');
  const times = await carregarTimes(lido.pistas.map((p) => p.time));
  if (!aindaVale()) return;
  try {
    if (!busca.pessoa(lido.resposta)) throw new Error('fora da base');
    telaDoCriado(montarDesafio(lido, times), texto);
  } catch (e) {
    if (e.message !== 'fora da base') throw e;
    criadoNaoAbre('Este desafio não abre mais', 'A base de jogadores mudou depois que ele foi criado, e alguém dele saiu. Peça para o seu amigo criar outro.');
  }
}

function semDesafio() {
  tela.innerHTML = `<p class="olho">Jogo 2 · Companheiros</p><h1 id="titulo">O desafio de hoje ainda não saiu</h1>
    <p class="intro">Volte mais tarde. Enquanto isso, os outros dias continuam abertos.</p>
    <p class="ligacoes"><a class="btn primary" href="#anteriores">Ver os anteriores</a></p>`;
}

async function abrir() {
  const minha = ++vez;
  try {
    const [{ primeiro, ultimo }, nomes, comEscudo, comFoto] = await base;
    busca ??= criarBusca(nomes);
    escudos ??= criarEscudos(comEscudo);
    fotos ??= criarFotos(comFoto);
    const rota = lerRota(location.hash, { hoje, primeiro });
    const desafio = rota.tela === 'dia' && rota.data <= ultimo ? await carregarDia(rota.data) : null;
    if (minha !== vez) return;
    erro.hidden = true;
    if (rota.data === hoje) avisoNovo.hidden = true;
    if (rota.tela === 'desafio') await abrirCriado(rota.codigo, () => minha === vez);
    else if (rota.tela === 'anteriores') montarAnteriores(tela, { hoje, primeiro, ultimo, registros: historico.todos() });
    else if (desafio) telaDoDia({ desafio: comApelidos(desafio, busca.pessoa), data: rota.data, primeiro });
    else semDesafio();
    scrollTo(0, 0);
  } catch {
    if (minha !== vez) return;
    tela.replaceChildren();
    erro.textContent = MENSAGEM_ERRO_DADOS;
    erro.hidden = false;
  }
}

// Meia-noite com a página aberta: a partida segue, e um aviso leva ao desafio novo.
function conferirDia() {
  const agora = hojeEmBrasilia();
  if (agora === hoje) return;
  hoje = agora;
  avisoNovo.hidden = false;
}
setInterval(conferirDia, CONFERIR_O_DIA_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) conferirDia(); });
document.getElementById('ir-novo').addEventListener('click', () => {
  const rota = escreverRota({ tela: 'dia', data: hoje });
  if (location.hash === rota) abrir();
  else location.hash = rota;
});

document.getElementById('abrir-codigo').addEventListener('submit', (e) => {
  e.preventDefault();
  const campo = document.getElementById('codigo-recebido');
  const texto = campo.value.trim();
  if (!texto) return campo.focus();
  const codigo = lerCodigo(texto);
  const recado = document.getElementById('codigo-ruim');
  recado.textContent = codigo ? '' : 'Esse código está incompleto ou errado.';
  if (!codigo) return;
  campo.value = '';
  location.hash = escreverRota({ tela: 'desafio', codigo: escreverCodigo(codigo) });
});

ligarFotos({ carregarCredito: (id) => carregarCredito(id), aoFalhar: (endereco) => fotos?.naoAbriu(endereco) });
addEventListener('hashchange', abrir);
abrir();
