// Escolher um clube: o campo de busca e, embaixo, os mais conhecidos à mostra. Serve para a base e para as peças.
import { criarRecado, escapar } from '../comum/tela.js';
import { montarBusca } from '../comum/ui-busca.js';

/**
 * @param {HTMLElement} raiz  substitui o conteúdo
 * @param {{ busca: Object, oferecidos: string[], nome: (escudo: string) => string, mini: (escudo: string) => string, rotulo: string, botao: string,
 *   aoEscolher: (escudo: string, avisar: (texto: string, tipo?: string) => void) => void }} o  oferecidos: escudos; mini: o endereço da imagem pequena
 */
export function montarClubes(raiz, { busca, oferecidos, nome, mini, rotulo, botao, aoEscolher }) {
  raiz.innerHTML = `<div class="campo-do-clube"></div><p class="recado" aria-live="polite"></p>
    <ul class="clubes" aria-label="Clubes conhecidos">${oferecidos.map((e) => `<li><button type="button" data-escudo="${escapar(e)}"><img class="escudo" src="${escapar(mini(e))}" alt="" decoding="async">${escapar(nome(e))}</button></li>`).join('')}</ul>`;
  const avisar = criarRecado(raiz.querySelector('.recado'));
  const escolher = (escudo) => { avisar(''); aoEscolher(escudo, avisar); };
  const campo = montarBusca(raiz.querySelector('.campo-do-clube'), {
    busca, rotulo, botao, exemplo: 'Digite um clube', lista: 'Clubes', aoEscolher: escolher,
    aoFalhar: (tipo, texto) => avisar(tipo === 'ambiguo' ? 'Mais de um clube com esse nome. Escolha na lista.' : `Não achei “${texto}”. Só dá para usar os clubes da lista.`, 'aviso'),
  });
  raiz.querySelector('.clubes').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) escolher(b.dataset.escudo);
  });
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
