// Campo de jogador ou de time com lista de sugestões (padrão "combobox"): setas, Enter, Esc, clique ou toque.
import { escapar, temTeclado } from './tela.js';

const ESPERA_DAS_FOTOS_MS = 250;

/**
 * Monta o campo dentro de `raiz` (substitui o conteúdo).
 * @param {HTMLElement} raiz
 * @param {{ busca: Object, fotos?: Object, rotulo: string, botao: string, exemplo?: string, lista?: string, aoEscolher: (id: string) => void, aoFalhar: (tipo: 'nenhum'|'ambiguo', texto: string) => void }} o
 *   sem `fotos`, a lista traz só os nomes; lista: o que há nela, para o leitor de tela
 */
export function montarBusca(raiz, { busca, fotos = null, rotulo, botao, exemplo = 'Digite um jogador', lista: conteudo = 'Jogadores', aoEscolher, aoFalhar }) {
  raiz.innerHTML = `
    <form class="busca" autocomplete="off">
      <label class="so-leitor" for="jogador">${escapar(rotulo)}</label>
      <div class="busca-campo">
        <input id="jogador" type="text" role="combobox" aria-expanded="false" aria-controls="sugestoes" aria-autocomplete="list"
          autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="${escapar(exemplo)}">
        <ul id="sugestoes" class="sugestoes" role="listbox" aria-label="${escapar(conteudo)}" hidden></ul>
      </div>
      <button type="submit" class="btn primary">${escapar(botao)}</button>
    </form>`;
  const campo = raiz.querySelector('#jogador');
  const lista = raiz.querySelector('#sugestoes');
  let opcoes = [];
  let ativa = -1;
  let espera = null;
  const vistas = new Set(); // fotos que já foram pedidas: voltam na hora

  function marcar(k) {
    ativa = k;
    [...lista.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === k)));
    if (k < 0) campo.removeAttribute('aria-activedescendant');
    else {
      campo.setAttribute('aria-activedescendant', `sugestao-${k}`);
      lista.children[k].scrollIntoView({ block: 'nearest' });
    }
  }
  // Só busca as fotos quando a pessoa para de digitar: cada letra troca a lista inteira.
  function carregarFotos() {
    for (const img of lista.querySelectorAll('img[data-src]')) {
      vistas.add(img.dataset.src);
      img.src = img.dataset.src;
    }
  }
  function mostrar(pessoas) {
    opcoes = pessoas;
    lista.innerHTML = pessoas.map((p, k) => `<li id="sugestao-${k}" role="option" aria-selected="false" data-id="${escapar(p.id)}">${fotos ? fotos.quadro(p, { adiar: true }) : ''}<span>${escapar(p.nome)}</span>${p.detalhe ? ` <small>${escapar(p.detalhe)}</small>` : ''}</li>`).join('');
    for (const img of lista.querySelectorAll('img[data-src]')) if (vistas.has(img.dataset.src)) img.src = img.dataset.src;
    clearTimeout(espera);
    espera = setTimeout(carregarFotos, ESPERA_DAS_FOTOS_MS);
    lista.hidden = pessoas.length === 0;
    campo.setAttribute('aria-expanded', String(pessoas.length > 0));
    marcar(-1);
  }
  function limpar() {
    campo.value = '';
    mostrar([]);
  }
  function focar() {
    if (temTeclado()) campo.focus();
    else campo.blur();
  }
  function escolher(id) {
    limpar();
    aoEscolher(id);
  }

  campo.addEventListener('input', () => mostrar(busca.sugerir(campo.value)));
  campo.addEventListener('focus', () => { if (campo.value) mostrar(busca.sugerir(campo.value)); });
  campo.addEventListener('blur', () => mostrar([]));
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && opcoes.length) {
      e.preventDefault();
      mostrar([]);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      if (!opcoes.length) mostrar(busca.sugerir(campo.value));
      if (opcoes.length) marcar((ativa + (e.key === 'ArrowDown' ? 1 : ativa < 0 ? 0 : -1) + opcoes.length) % opcoes.length);
    }
  });
  // Sem isto, o toque na lista tiraria o foco do campo e ela sumiria antes do clique.
  lista.addEventListener('pointerdown', (e) => e.preventDefault());
  lista.addEventListener('click', (e) => {
    const li = e.target.closest('[role="option"]');
    if (li) escolher(li.dataset.id);
  });
  raiz.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (ativa >= 0) return escolher(opcoes[ativa].id);
    const texto = campo.value.trim();
    const { tipo, id } = busca.resolver(texto);
    if (tipo === 'ok') return escolher(id);
    if (tipo === 'ambiguo') mostrar(busca.sugerir(texto));
    if (tipo !== 'vazio') aoFalhar(tipo, texto);
  });

  return { limpar, focar };
}
