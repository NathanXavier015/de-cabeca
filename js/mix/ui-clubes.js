// Escolher um clube: o campo de busca, os filtros por liga e pelo que há no escudo e, embaixo, os que passam neles (sem filtro, os mais conhecidos). Serve para a base e para as peças.
import { criarRecado, escapar } from '../comum/tela.js';
import { montarBusca } from '../comum/ui-busca.js';

const FILTROS = { liga: ['Liga', 'Qualquer liga'], elemento: ['No escudo', 'Qualquer coisa'] };

/**
 * @param {HTMLElement} raiz  substitui o conteúdo
 * @param {{ busca: Object, filtros: Object|null, filtro: import('./filtros.js').Filtro, oferecidos: string[], nome: (escudo: string) => string, mini: (escudo: string) => string, rotulo: string, botao: string,
 *   aoEscolher: (escudo: string, avisar: (texto: string, tipo?: string) => void) => void }} o  filtro: a escolha da pessoa, mudada aqui; oferecidos: escudos; mini: o endereço da imagem pequena
 */
export function montarClubes(raiz, { busca, filtros, filtro, oferecidos, nome, mini, rotulo, botao, aoEscolher }) {
  raiz.innerHTML = `<div class="campo-do-clube"></div>
    ${filtros ? `<div class="filtros">${Object.entries(FILTROS).map(([qual, [titulo]]) => `<label for="filtro-${qual}">${titulo}</label><select id="filtro-${qual}" data-filtro="${qual}"></select>`).join('')}</div>
    <div class="achados"><span class="nota" role="status"></span><button type="button" class="btn limpar-filtros">Limpar filtros</button></div>` : ''}
    <p class="recado" aria-live="polite"></p><ul class="clubes"></ul>`;
  const lista = raiz.querySelector('.clubes');
  const campos = raiz.querySelectorAll('[data-filtro]');
  const avisar = criarRecado(raiz.querySelector('.recado'));
  const escolher = (escudo) => { avisar(''); aoEscolher(escudo, avisar); };
  const campo = montarBusca(raiz.querySelector('.campo-do-clube'), {
    busca, rotulo, botao, exemplo: 'Digite um clube', lista: 'Clubes', aoEscolher: escolher,
    aoFalhar: (tipo, texto) => avisar(tipo === 'ambiguo' ? 'Mais de um clube com esse nome. Escolha na lista.' : `Não achei “${texto}”. Só dá para usar os clubes da lista.`, 'aviso'),
  });
  function mostrar() {
    const achados = filtros?.achar(filtro) ?? null;
    for (const select of campos) {
      const qual = select.dataset.filtro;
      const opcao = (nomeDela) => {
        const n = filtros.contar(qual, nomeDela, filtro);
        return `<option value="${escapar(nomeDela)}"${n ? '' : ' disabled'}>${escapar(nomeDela)} (${n})</option>`;
      };
      select.innerHTML = `<option value="">${FILTROS[qual][1]}</option>${filtros.grupos(qual).map(([grupo, nomes]) => `<optgroup label="${escapar(grupo)}">${nomes.map(opcao).join('')}</optgroup>`).join('')}`;
      select.value = filtro[qual];
    }
    if (filtros) {
      raiz.querySelector('.achados span').textContent = achados ? `${achados.length} ${achados.length === 1 ? 'escudo' : 'escudos'}` : '';
      raiz.querySelector('.limpar-filtros').hidden = !achados;
    }
    lista.setAttribute('aria-label', achados ? 'Clubes encontrados' : 'Clubes conhecidos');
    lista.innerHTML = (achados ?? oferecidos).map((e) => `<li><button type="button" data-escudo="${escapar(e)}"><img class="escudo" src="${escapar(mini(e))}" alt="" loading="lazy" decoding="async">${escapar(nome(e))}</button></li>`).join('');
  }
  raiz.querySelector('.filtros')?.addEventListener('change', (e) => {
    filtro[e.target.dataset.filtro] = e.target.value;
    mostrar();
  });
  raiz.querySelector('.limpar-filtros')?.addEventListener('click', () => {
    Object.assign(filtro, { liga: '', elemento: '' });
    mostrar();
    campos[0].focus(); // o botão some
  });
  lista.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) escolher(b.dataset.escudo);
  });
  mostrar();
  campo.focar();
}

/** Baixa um escudo com o recado de quem espera. @returns {Promise<boolean>} abriu? */
export async function abrirComRecado(acervo, escudo, avisar) {
  const demora = setTimeout(() => avisar('Abrindo o escudo…'), 300);
  try {
    await acervo.abrir([escudo]);
    return true;
  } catch {
    avisar('Não foi possível abrir este escudo. Confira a conexão e tente de novo.', 'aviso');
    return false;
  } finally {
    clearTimeout(demora);
  }
}
