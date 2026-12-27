// Mix de escudos: abre o mix do endereço (ou o de hoje), guarda cada lance e avisa quando o dia vira.
import { criarBusca } from '../comum/busca.js';
import { dataPorExtenso, somarDias } from '../comum/dias.js';
import { escreverRota, lerRota } from '../comum/rota.js';
import { escapar } from '../comum/tela.js';
import { montarAnteriores } from '../comum/ui-anteriores.js';
import { acompanharDia } from '../comum/virada.js';
import { textoCompartilhar } from './compartilhar.js';
import { carregarDia, carregarEscudosPequenos, carregarIndice, carregarTimes } from './dados.js';
import { assinatura, CHAVE_DOS_CRIADOS, criarHistoricoDoMix, resumir, situacao } from './historico.js';
import { criarPartida } from './partida.js';
import { montarFim } from './ui-fim.js';
import { abrirImagem } from './ui-mix.js';
import { montarPartida } from './ui-partida.js';

const tela = document.getElementById('tela');
const erro = document.getElementById('erro-dados');
const avisoNovo = document.getElementById('aviso-novo');
const historico = criarHistoricoDoMix();
const historicoDosCriados = criarHistoricoDoMix(undefined, CHAVE_DOS_CRIADOS);
const abrirMontagem = () => Promise.all([import('./criado.js'), import('./codigo.js')]); // só quem abre um link precisa
const dia = acompanharDia({ aviso: avisoNovo, botao: document.getElementById('ir-novo'), abrir });
let vez = 0; // só a última tela pedida aparece
const DEMORA_MS = 300; // até avisar que está abrindo

let base = null;
/** O que vale para todos os dias. Se falhar, a próxima tentativa pede de novo. */
function carregarBase() {
  base ??= Promise.all([carregarIndice(), carregarTimes(), carregarEscudosPequenos()])
    .then(([indice, times, pequenos]) => ({
      indice,
      buscas: Object.fromEntries(Object.entries(times).map(([tipo, lista]) => [tipo, criarBusca(lista.map(([id, nome, apelidos]) => [id, nome, null, apelidos, null]))])),
      pequenos: new Set(pequenos),
    }))
    .catch((e) => { base = null; throw e; });
  return base;
}

/** O escudo pequeno de um time que a pessoa já achou. Seleção usa o da federação: o do site é a bandeira. */
const criarMini = (tipo, pequenos) => ({ id, escudo }) => `<img class="escudo" src="${tipo === 'clubes' && pequenos.has(id) ? `../img/times/${escapar(id)}.png` : `../img/mix/escudos/${escapar(escudo)}`}" alt="" decoding="async">`;

/** O maior escudo que houver, para a imagem com detalhes. Quem foi chutado errado só tem o pequeno. */
const criarEscudo = (pequenos) => ({ id, escudo }) => (escudo ? `../img/mix/escudos/${escudo}` : pequenos.has(id) ? `../img/times/${id}.png` : null);
const nomeNa = (busca) => (id) => busca.pessoa(id)?.nome ?? 'Outro time';

function telaDoDia({ mix, imagem, data, primeiro, buscas, pequenos }) {
  const antigo = historico.ler(data);
  const assinado = assinatura(mix.times.map((t) => t.id));
  const comum = { olho: `Jogo 3 · ${dataPorExtenso(data)} · nº ${mix.n}`, mix, imagem, mini: criarMini(mix.tipo, pequenos), escudo: criarEscudo(pequenos), nome: nomeNa(buscas[mix.tipo]) };

  function fim(resultado, lances, focar) {
    const anterior = somarDias(data, -1);
    const resumo = resumir(historico.todos(), dia.hoje());
    montarFim(tela, {
      ...comum, resultado, lances, focar, resumo, selo: dataPorExtenso(data), arquivo: `de-cabeca-mix-${mix.n}.png`,
      canhoto: [['Mix', `nº ${mix.n}`], ['Dica', resultado.dica ? 'Sim' : 'Não'], ...(resumo.sequencia ? [['Sequência', `${resumo.sequencia}`]] : [])],
      texto: () => textoCompartilhar({ n: mix.n, data, resultado }),
      trocado: antigo?.resultado === resultado && antigo.mix !== assinado,
      ligacoes: [
        ...(anterior >= primeiro ? [{ href: escreverRota({ tela: 'dia', data: anterior }), texto: data === dia.hoje() ? 'Jogar o de ontem' : 'Jogar o dia anterior' }] : []),
        { href: '#anteriores', texto: 'Todos os anteriores' },
      ],
    });
  }
  if (antigo?.resultado) return fim(antigo.resultado, antigo, false);

  const noDia = data === dia.hoje();
  const partida = criarPartida(mix.times.map((t) => t.id), antigo ?? undefined);
  const guardar = () => historico.guardar(data, { mix: assinado, ...partida.estado(), resultado: partida.resultado(), noDia });
  if (partida.encerrada()) { // o gabarito corrigido completou a partida de quem estava no meio
    guardar();
    return fim(partida.resultado(), partida.estado(), false);
  }
  return montarPartida(tela, { ...comum, partida, busca: buscas[mix.tipo], aoMudar: guardar, aoTerminar: () => fim(partida.resultado(), partida.estado(), true) });
}

/** O mix que um amigo montou: guardado à parte, sem mexer na sequência do diário. */
function telaDoCriado({ mix, imagem, codigo, busca, pequenos }) {
  const olho = 'Mix de um amigo';
  const comum = { olho, mix, imagem, mini: criarMini('clubes', pequenos), escudo: criarEscudo(pequenos), nome: nomeNa(busca) };
  const partida = criarPartida(mix.times.map((t) => t.id), historicoDosCriados.ler(codigo) ?? undefined);
  const fim = (focar) => montarFim(tela, {
    ...comum, resultado: partida.resultado(), lances: partida.estado(), focar, resumo: null, trocado: false, selo: olho, arquivo: 'de-cabeca-mix-de-um-amigo.png',
    canhoto: [['Mix', 'De um amigo'], ['Dica', partida.dica() ? 'Sim' : 'Não']],
    texto: () => textoCompartilhar({ codigo, resultado: partida.resultado() }),
    ligacoes: [{ href: 'criar.html', texto: 'Criar o meu mix' }, { href: escreverRota({ tela: 'dia', data: dia.hoje() }), texto: 'Jogar o mix de hoje' }],
  });
  if (partida.encerrada()) return fim(false);
  const guardar = () => historicoDosCriados.guardar(codigo, { mix: assinatura(mix.times.map((t) => t.id)), ...partida.estado(), resultado: partida.resultado() });
  return montarPartida(tela, { ...comum, partida, busca, aoMudar: guardar, aoTerminar: () => fim(true) });
}

const NAO_ABRE = {
  codigo: ['Código incompleto ou errado', 'Confira se o link ou o código veio inteiro e tente de novo aqui embaixo.'],
  fora: ['Este mix não abre mais', 'Um dos times dele saiu da nossa lista. Peça para o seu amigo montar outro.'],
};
function criadoNaoAbre(falha) {
  const [titulo, texto] = NAO_ABRE[falha];
  tela.innerHTML = `<p class="olho">Mix de um amigo</p><h1 id="titulo">${titulo}</h1><p class="intro">${texto}</p>
    <p class="ligacoes"><a class="btn primary" href="${escreverRota({ tela: 'dia', data: dia.hoje() })}">Jogar o mix de hoje</a></p>`;
}

/** A fila acabou: oferece o mais novo que a pessoa não terminou. */
function semMix({ primeiro, ultimo }) {
  const registros = historico.todos();
  let data = ultimo;
  while (data > primeiro && registros[data]?.resultado) data = somarDias(data, -1);
  const jogouTodos = Boolean(registros[data]?.resultado);
  tela.innerHTML = `<p class="olho">Jogo 3 · Mix de escudos</p><h1 id="titulo">Hoje não há mix novo</h1>
    <p class="intro">${jogouTodos ? 'Você já jogou todos. Volte outro dia.' : 'Enquanto isso, os outros dias continuam abertos.'}</p>
    <p class="ligacoes">${jogouTodos ? '' : `<a class="btn primary" href="${escreverRota({ tela: 'dia', data })}">Jogar o de ${dataPorExtenso(data)}</a>`}
      <a class="btn" href="#anteriores">Ver os anteriores</a></p>`;
}

async function abrir() {
  const minha = ++vez;
  const avisar = () => {
    erro.hidden = true;
    tela.innerHTML = '<p class="intro" role="status">Abrindo o mix…</p>';
  };
  const demora = setTimeout(avisar, DEMORA_MS);
  if (location.hash.startsWith('#desafio=')) avisar(); // este sempre demora: é montado no aparelho
  try {
    const { indice, buscas, pequenos } = await carregarBase();
    const { primeiro, ultimo } = indice;
    const rota = lerRota(location.hash, { hoje: dia.hoje(), primeiro });
    const { data } = rota;
    const mix = data && data <= ultimo ? await carregarDia(data) : null;
    const imagem = mix && await abrirImagem(`../img/mix/dias/${mix.imagem}`);
    const criado = rota.tela === 'desafio' ? await abrirMontagem().then(([m]) => m.abrirCriado(rota.codigo, (id) => buscas.clubes.pessoa(id)?.nome ?? null)) : null;
    if (minha !== vez) return;
    erro.hidden = true;
    if (data === dia.hoje()) avisoNovo.hidden = true;
    if (criado?.falha) criadoNaoAbre(criado.falha);
    else if (criado) telaDoCriado({ ...criado, codigo: rota.codigo, busca: buscas.clubes, pequenos });
    else if (rota.tela === 'anteriores') {
      montarAnteriores(tela, {
        jogo: 'Mix de escudos', titulo: 'Mixes anteriores', intro: 'Todos os dias continuam abertos. Eles não mexem na sua sequência, que só conta o mix do dia.',
        hoje: dia.hoje(), primeiro, ultimo, registros: historico.todos(), situacao,
      });
    } else if (mix) telaDoDia({ mix, imagem, data, primeiro, buscas, pequenos });
    else semMix(indice);
    scrollTo(0, 0);
  } catch {
    if (minha !== vez) return;
    tela.replaceChildren();
    erro.innerHTML = 'Não foi possível carregar o mix. Confira a conexão. <button type="button" class="btn">Tentar de novo</button>';
    erro.hidden = false;
  } finally {
    clearTimeout(demora);
  }
}

document.getElementById('abrir-codigo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const campo = document.getElementById('codigo-recebido');
  if (!campo.value.trim()) return campo.focus();
  const [, { acharCodigo, lerCodigo }] = await abrirMontagem();
  const codigo = lerCodigo(campo.value) && acharCodigo(campo.value);
  document.getElementById('codigo-ruim').textContent = codigo ? '' : 'Esse código está incompleto ou errado.';
  if (!codigo) return undefined;
  campo.value = '';
  location.hash = escreverRota({ tela: 'desafio', codigo });
  return undefined;
});
erro.addEventListener('click', (e) => { if (e.target.closest('button')) abrir(); });
addEventListener('hashchange', abrir);
abrir();
