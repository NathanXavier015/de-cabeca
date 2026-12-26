// Mix de escudos: abre o mix do endereço (ou o de hoje), guarda cada lance e avisa quando o dia vira.
import { criarBusca } from '../comum/busca.js';
import { dataPorExtenso, somarDias } from '../comum/dias.js';
import { escreverRota, lerRota } from '../comum/rota.js';
import { escapar } from '../comum/tela.js';
import { montarAnteriores } from '../comum/ui-anteriores.js';
import { acompanharDia } from '../comum/virada.js';
import { carregarDia, carregarEscudosPequenos, carregarIndice, carregarTimes } from './dados.js';
import { assinatura, criarHistoricoDoMix, resumir, situacao } from './historico.js';
import { criarPartida } from './partida.js';
import { montarFim } from './ui-fim.js';
import { abrirImagem } from './ui-mix.js';
import { montarPartida } from './ui-partida.js';

const tela = document.getElementById('tela');
const erro = document.getElementById('erro-dados');
const avisoNovo = document.getElementById('aviso-novo');
const historico = criarHistoricoDoMix();
const dia = acompanharDia({ aviso: avisoNovo, botao: document.getElementById('ir-novo'), abrir });
let vez = 0; // só a última tela pedida aparece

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

function telaDoDia({ mix, imagem, data, primeiro, buscas, pequenos }) {
  const antigo = historico.ler(data);
  const assinado = assinatura(mix.times.map((t) => t.id));
  const comum = { olho: `Jogo 3 · ${dataPorExtenso(data)} · nº ${mix.n}`, mix, imagem, mini: criarMini(mix.tipo, pequenos) };

  function fim(resultado, chutes, focar) {
    const anterior = somarDias(data, -1);
    montarFim(tela, {
      ...comum, resultado, chutes, focar, data, selo: dataPorExtenso(data), resumo: resumir(historico.todos(), dia.hoje()),
      trocado: antigo?.resultado === resultado && antigo.mix !== assinado,
      ligacoes: [
        ...(anterior >= primeiro ? [{ href: escreverRota({ tela: 'dia', data: anterior }), texto: data === dia.hoje() ? 'Jogar o de ontem' : 'Jogar o dia anterior' }] : []),
        { href: '#anteriores', texto: 'Todos os anteriores' },
      ],
    });
  }
  if (antigo?.resultado) return fim(antigo.resultado, antigo.chutes, false);

  const noDia = data === dia.hoje();
  const partida = criarPartida(mix.times.map((t) => t.id), antigo ?? undefined);
  const guardar = () => historico.guardar(data, { mix: assinado, ...partida.estado(), resultado: partida.resultado(), noDia });
  if (partida.encerrada()) { // o gabarito corrigido completou a partida de quem estava no meio
    guardar();
    return fim(partida.resultado(), partida.estado().chutes, false);
  }
  return montarPartida(tela, { ...comum, partida, busca: buscas[mix.tipo], aoMudar: guardar, aoTerminar: () => fim(partida.resultado(), partida.estado().chutes, true) });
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
  try {
    const { indice, buscas, pequenos } = await carregarBase();
    const { primeiro, ultimo } = indice;
    const rota = lerRota(location.hash, { hoje: dia.hoje(), primeiro });
    const data = rota.data ?? dia.hoje();
    const anteriores = rota.tela === 'anteriores';
    const mix = !anteriores && data <= ultimo ? await carregarDia(data) : null;
    const imagem = mix && await abrirImagem(`../img/mix/dias/${mix.imagem}`);
    if (minha !== vez) return;
    erro.hidden = true;
    if (data === dia.hoje() && !anteriores) avisoNovo.hidden = true;
    if (anteriores) {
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
  }
}

erro.addEventListener('click', (e) => { if (e.target.closest('button')) abrir(); });
addEventListener('hashchange', abrir);
abrir();
