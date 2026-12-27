// Fim da partida: quem faltou, de onde veio cada peça, o ingresso para compartilhar e os números da pessoa.
import { icone } from '../comum/icones.js';
import { escapar } from '../comum/tela.js';
import { acoesDoResultado, ingresso, ligarResultado } from '../comum/ui-resultado.js';
import { barra, CASAS, partesDaManchete } from './compartilhar.js';
import { ampliar, montarMix } from './ui-mix.js';
import { criarOrigem } from './ui-origem.js';

const FALTOU_MS = 900;
const FESTA_MS = 120;
const CONVITE = 'Toque em um time ou em uma peça para ver de onde veio.';
const TEXTO_DO_MIX = 'Escudo misturado, com as respostas embaixo';

const linha = (time, k, achou, mini) => `<li><button type="button" data-k="${k}" data-achou="${achou}">${mini(time)}
  <span class="quem"><b>${escapar(time.nome)}</b>${time.pecas ? `<small>${escapar(time.pecas)}</small>` : ''}</span>
  <em>${icone(achou ? 'certo' : 'errado')}<span>${achou ? 'Achou' : 'Faltou'}</span></em></button></li>`;

function ingressoDoMix({ selo, canhoto, resultado }) {
  const [comeco, destaque, dica] = partesDaManchete(resultado);
  const cheias = barra(resultado.achados, resultado.total);
  return ingresso({
    jogo: 'Mix de escudos', selo, canhoto,
    corpo: `<p class="manchete">${comeco} <b>${destaque}</b> ${dica}</p>
      <ol class="casas dez" aria-label="${cheias} de ${CASAS} casas cheias">${Array.from({ length: CASAS }, (_, k) => `<li class="casa" data-tipo="${k < cheias ? 'acerto' : 'vazia'}" style="--k: ${k}" aria-hidden="true"></li>`).join('')}</ol>`,
  });
}

const numeros = ({ sequencia, melhor, completos, semDica, media }) => `
  <h2>Seus números</h2>
  <dl class="numeros">${[['Sequência', sequencia], ['Melhor sequência', melhor], ['Mixes completos', completos], ['Completos sem dica', semDica], ['Média de acerto', `${media}%`]]
    .map(([rotulo, valor]) => `<div><dt>${rotulo}</dt><dd>${valor}</dd></div>`).join('')}</dl>`;

/**
 * Monta o fim dentro de `raiz` (substitui o conteúdo).
 * @param {HTMLElement} raiz
 * @param {{ olho: string, mix: Object, imagem: HTMLImageElement, mini: (time: Object) => string, resultado: Object, lances: { chutes: string[], dica: string|null, dicaApos?: number|null }, nome: (id: string) => string, escudo: (time: Object) => string|null, resumo: Object|null, trocado: boolean,
 *   selo: string, canhoto: [string, string][], texto: () => string, arquivo: string, ligacoes: { href: string, texto: string }[], focar: boolean }} o
 *   lances: o estado da partida; nome: de qualquer time que se pode chutar; escudo: o endereço do maior que houver
 *   resumo null: não conta na sequência; texto: o de compartilhar; arquivo: o nome da imagem; trocado: o gabarito foi corrigido depois; focar: acabou agora, então as peças acendem uma a uma
 */
export function montarFim(raiz, { olho, mix, imagem, mini, resultado, lances: { chutes, dica, dicaApos }, nome, escudo, resumo, trocado, selo, canhoto, texto, arquivo, ligacoes, focar }) {
  const { times, tipo } = mix;
  const achou = (time) => chutes.includes(time.id);
  raiz.innerHTML = `
    <p class="olho">${escapar(olho)}</p>
    <h1 id="titulo" tabindex="-1">${resultado.completo ? `Você achou ${tipo === 'clubes' ? 'todos' : 'todas'}!` : `Você achou ${resultado.achados} de ${resultado.total}`}</h1>
    ${trocado ? '<p class="aviso" id="trocado">Este gabarito foi corrigido depois que você jogou. Seu resultado continua valendo.</p>' : ''}
    <div class="jogo fim">
      <div><div id="mix"></div>
        <div class="legenda-do-mix"><p id="legenda" aria-live="polite"></p><button type="button" id="pular" class="btn" hidden>Pular</button></div></div>
      <ul class="gabarito" aria-label="Gabarito">${times.map((t, i) => linha(t, i + 1, achou(t), mini)).join('')}</ul>
    </div>
    <h2>Mostre para os amigos</h2>
    <div class="resultado${focar ? ' agora' : ''}">
      <div>${ingressoDoMix({ selo, canhoto, resultado })}</div>
      <div class="ao-lado"><p class="muted">O ingresso conta como você foi, sem entregar os times nem quantos são.</p>${acoesDoResultado(trocado ? '' : `Mostra ${tipo === 'clubes' ? 'os times' : 'as seleções'} e os seus chutes`)}</div>
    </div>
    ${resumo ? numeros(resumo) : ''}
    <p class="ligacoes">${ligacoes.map((l) => `<a class="btn" href="${escapar(l.href)}">${escapar(l.texto)}</a>`).join('')}</p>`;
  const $ = (seletor) => raiz.querySelector(seletor);
  const [legenda, pular] = [$('#legenda'), $('#pular')];
  const abrirOrigem = criarOrigem(raiz, { mix, imagem, textoDoMix: TEXTO_DO_MIX });
  let revelando = false;

  function assentar() {
    revelando = false;
    naTela.parar();
    pular.hidden = true;
    legenda.textContent = CONVITE;
  }
  const naTela = montarMix($('#mix'), {
    ...mix, imagem, texto: TEXTO_DO_MIX, acao: 'Ampliar',
    aoTocar(toque) {
      if (revelando) assentar();
      if (toque.k) abrirOrigem(toque.k);
      else ampliar(imagem, TEXTO_DO_MIX, toque);
    },
  });
  $('.gabarito').addEventListener('click', (e) => {
    const botao = e.target.closest('button');
    if (!botao) return;
    if (revelando) assentar();
    abrirOrigem(Number(botao.dataset.k));
  });
  pular.addEventListener('click', assentar);

  // Quem completou vê todos, bem depressa; os outros, só os que faltaram, com o nome.
  async function revelar() {
    revelando = true;
    pular.hidden = resultado.completo;
    for (const [i, time] of times.entries()) {
      if (!resultado.completo && achou(time)) continue;
      legenda.textContent = resultado.completo ? '' : time.nome;
      await naTela.piscar(i + 1, resultado.completo ? FESTA_MS : FALTOU_MS);
      if (!revelando || !raiz.contains(legenda)) return; // pulou, ou já é outra tela
    }
    assentar();
  }

  ligarResultado(raiz, {
    texto, titulo: 'De Cabeça · Mix de escudos',
    desenho: {
      carregar: () => import('./imagem.js'), arquivo: () => arquivo,
      dados: () => ({ selo, canhoto, partes: partesDaManchete(resultado), cheias: barra(resultado.achados, resultado.total), imagem, convite: tipo === 'clubes' ? 'Quais times estão aqui?' : 'Quais seleções estão aqui?' }),
      detalhes: { carregar: () => import('./detalhes.js'), dados: () => ({ selo, resultado, mix, imagem, chutes, dica, dicaApos, nome, escudo }) },
    },
  });
  if (focar) $('#titulo').focus({ preventScroll: true });
  if (focar && !matchMedia('(prefers-reduced-motion: reduce)').matches) revelar();
  else assentar();
}
