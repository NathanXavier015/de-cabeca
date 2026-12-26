// Tela da partida: o mix, o campo de chute, os achados e a dica única.
import { criarRecado, escapar } from '../comum/tela.js';
import { montarBusca } from '../comum/ui-busca.js';
import { MAX_ERROS } from './partida.js';
import { ampliar, montarMix } from './ui-mix.js';

const PALAVRAS = {
  clubes: {
    titulo: 'Quais times estão aqui?', cada: 'um', muitos: 'vários', quantos: 'quantos', osQue: 'os que', rotulo: 'Que time está neste escudo?', exemplo: 'Digite um time', lista: 'Times', um: 'time', varios: 'times',
    doMesmo: 'do mesmo time', ambiguo: 'Mais de um time com esse nome. Escolha na lista.', desistir: 'Desistir e ver os times?',
  },
  selecoes: {
    titulo: 'Quais seleções estão aqui?', cada: 'uma', muitos: 'várias', quantos: 'quantas', osQue: 'as que', rotulo: 'Que seleção está neste escudo?', exemplo: 'Digite uma seleção', lista: 'Seleções', um: 'seleção', varios: 'seleções',
    doMesmo: 'da mesma seleção', ambiguo: 'Mais de uma seleção com esse nome. Escolha na lista.', desistir: 'Desistir e ver as seleções?',
  },
};
export const TEXTO_DO_MIX = 'Escudo misturado';

/**
 * Monta a partida dentro de `raiz` (substitui o conteúdo).
 * @param {HTMLElement} raiz
 * @param {{ olho: string, mix: Object, imagem: HTMLImageElement, partida: Object, busca: Object, mini: (time: Object) => string, aoMudar: () => void, aoTerminar: () => void }} o
 *   mix: carregarDia(); mini: o escudo pequeno de um time, em HTML
 */
export function montarPartida(raiz, { olho, mix, imagem, partida, busca, mini, aoMudar, aoTerminar }) {
  const p = PALAVRAS[mix.tipo];
  raiz.innerHTML = `
    <p class="olho" id="olho"></p>
    <h1 id="titulo"></h1>
    <p class="intro" id="intro"></p>
    <div class="jogo">
      <div id="mix"></div>
      <div class="controles">
        <div id="jogando">
          <div class="linha"><p class="vidas" id="vidas"></p><button type="button" id="dica" class="btn"></button></div>
          <div id="busca"></div>
        </div>
        <div id="escolhendo" hidden>
          <p class="faixa">Escolha uma que você não reconhece. Tudo o que for ${p.doMesmo} acende, e você fica sabendo ${p.quantos} faltam.</p>
          <div class="linha"><button type="button" id="acender" class="btn primary">Acender</button><button type="button" id="guardar" class="btn">Guardar para depois</button></div>
        </div>
        <p id="recado" class="recado" aria-live="polite"></p>
        <div id="feitos">
          <ul class="achados" id="achados" aria-label="O que você já achou"></ul>
          <p class="nota" id="errados"></p>
          <button type="button" id="desistir" class="btn">Desistir</button>
        </div>
      </div>
    </div>`;
  const $ = (seletor) => raiz.querySelector(seletor);
  const avisar = criarRecado($('#recado'));
  const nome = (id) => busca.pessoa(id)?.nome ?? 'Este time';
  const ids = mix.times.map((t) => t.id);
  const valor = (id) => ids.indexOf(id) + 1; // na grade
  const daDica = () => partida.dica() && !partida.achados().includes(partida.dica());
  let mostrandoDica = Boolean(daDica());
  let escolhendo = false;

  const naTela = montarMix($('#mix'), { ...mix, imagem, texto: TEXTO_DO_MIX, acao: 'Ampliar', aoTocar: (toque) => ampliar(imagem, TEXTO_DO_MIX, toque) });

  function titulo() {
    if (escolhendo) return 'Toque em uma peça';
    const n = partida.faltam();
    if (n === null) return p.titulo;
    return n === 1 ? `Falta 1 ${p.um}` : `Faltam ${n} ${p.varios}`;
  }
  function desenhar() {
    $('#olho').textContent = escolhendo ? 'Sua única dica' : olho;
    $('#titulo').textContent = titulo();
    $('#intro').hidden = escolhendo;
    $('#intro').textContent = `${partida.dica() ? `As casas vazias são ${p.osQue} faltam.` : `Este escudo mistura partes de ${p.muitos}, e ninguém sabe ${p.quantos}.`} Digite ${p.cada} de cada vez: no ${MAX_ERROS}º erro, acaba.`;
    for (const [id, some] of [['jogando', escolhendo], ['feitos', escolhendo], ['escolhendo', !escolhendo]]) $(`#${id}`).hidden = some;
    const erros = partida.erros();
    $('#vidas').innerHTML = `<span aria-hidden="true">Erros</span> ${Array.from({ length: MAX_ERROS }, (_, k) => `<i${k < erros ? ' class="foi"' : ''}></i>`).join('')}<span class="so-leitor">${erros} de ${MAX_ERROS} erros</span>`;
    const dica = $('#dica');
    dica.textContent = !partida.dica() ? 'Usar a dica' : mostrandoDica ? 'Ver o mix inteiro' : 'Ver a dica';
    dica.hidden = Boolean(partida.dica()) && !daDica(); // achou o time da dica: não sobra o que mostrar
    $('#achados').innerHTML = partida.achados().map((id) => `<li><button type="button" class="achado" data-id="${escapar(id)}">${mini(mix.times[valor(id) - 1])}<span>${escapar(nome(id))}</span></button></li>`).join('')
      + '<li class="vago"><span aria-hidden="true">?</span></li>'.repeat(partida.faltam() ?? 0);
    const errados = partida.estado().chutes.filter((id) => !ids.includes(id)).map(nome);
    $('#errados').textContent = errados.length ? `Não ${errados.length > 1 ? 'estão' : 'está'} aqui: ${errados.join(', ')}.` : '';
    if (!escolhendo) naTela.acender(mostrandoDica ? [valor(partida.dica())] : null);
  }
  function mudou() {
    aoMudar();
    if (partida.encerrada()) {
      naTela.parar();
      aoTerminar();
      return;
    }
    desenhar();
  }

  const campo = montarBusca($('#busca'), {
    busca, rotulo: p.rotulo, botao: 'Chutar', exemplo: p.exemplo, lista: p.lista,
    aoEscolher(id) {
      const r = partida.chutar(id);
      if (r === 'repetido') return avisar(`${nome(id)} você já chutou.`, 'aviso');
      if (r === 'certo' && id === partida.dica()) mostrandoDica = false;
      mudou();
      if (partida.encerrada()) return undefined;
      campo.focar();
      if (r === 'errado') return avisar(`${nome(id)} não está aqui. ${partida.erros()}º erro de ${MAX_ERROS}.`, 'erro');
      naTela.piscar(valor(id));
      $('#mix').scrollIntoView({ block: 'nearest' });
      return avisar('Boa! E ainda tem mais.', 'acerto');
    },
    aoFalhar: (tipo, texto) => avisar(tipo === 'ambiguo' ? p.ambiguo : `Não achei “${texto}”. Confira o nome e escolha na lista.`, 'aviso'),
  });

  $('#achados').addEventListener('click', (e) => {
    const botao = e.target.closest('.achado');
    if (botao) naTela.piscar(valor(botao.dataset.id));
  });
  $('#desistir').addEventListener('click', () => {
    if (!confirm(p.desistir)) return;
    partida.desistir();
    mudou();
  });

  // A dica: primeiro a pessoa aponta a peça, e só "Acender" gasta.
  function voltar() {
    escolhendo = false;
    naTela.pararDeEscolher();
    desenhar();
    $('#dica').focus({ preventScroll: true });
  }
  function acender(k) {
    const id = ids[k - 1];
    if (partida.usarDica(id) === 'achado') return avisar(`Essa peça você já achou: ${nome(id)}. Escolha outra.`, 'aviso');
    mostrandoDica = true;
    voltar();
    aoMudar();
    return avisar(`As peças acesas são ${p.doMesmo}.`, 'ajuda');
  }
  $('#dica').addEventListener('click', () => {
    if (partida.dica()) {
      mostrandoDica = !mostrandoDica;
      return desenhar();
    }
    escolhendo = true;
    avisar('');
    desenhar();
    $('#acender').disabled = true;
    naTela.escolher({
      aoMarcar(marcado, onde) {
        $('#acender').disabled = marcado === null;
        if (marcado === null) avisar('Toque em cima do escudo.', 'aviso');
        else avisar(onde ? `Peça ${onde}. Enter acende.` : '');
      },
      aoConfirmar: acender,
    });
    return $('#mix').scrollIntoView({ block: 'nearest' });
  });
  $('#acender').addEventListener('click', () => acender(naTela.marcado()));
  $('#guardar').addEventListener('click', voltar);
  raiz.querySelector('.jogo').addEventListener('keydown', (e) => { if (e.key === 'Escape' && escolhendo) voltar(); });

  desenhar();
  campo.focar();
}
