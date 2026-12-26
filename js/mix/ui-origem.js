// De onde veio cada peça: o escudo original com a parte usada acesa e, embaixo, o mix com as mesmas peças.
import { escapar } from '../comum/tela.js';
import { decodificar } from './grade.js';
import { abrirImagem, montarQuadro } from './ui-mix.js';

/**
 * @param {HTMLElement} raiz  recebe a janela
 * @param {{ mix: Object, imagem: HTMLImageElement, textoDoMix: string }} o  mix: carregarDia()
 * @returns {(k: number) => void}  abre no time k (como na grade)
 */
export function criarOrigem(raiz, { mix, imagem, textoDoMix }) {
  const janela = document.createElement('dialog');
  janela.id = 'origem';
  janela.className = 'dlg origem';
  janela.setAttribute('aria-labelledby', 'origem-nome');
  janela.innerHTML = `
    <div class="dlg-topo"><div><p class="olho"></p><h2 id="origem-nome"></h2></div>
      <button type="button" class="dlg-fechar" aria-label="Fechar">×</button></div>
    <div class="origens">
      <figure><figcaption>No escudo original</figcaption><div class="claro"><div class="original"></div></div></figure>
      <span class="seta" aria-hidden="true">→</span>
      <figure><figcaption>No mix</figcaption><div class="claro"><div class="no-mix"></div></div></figure>
    </div>
    <div class="linha"><button type="button" class="btn" data-passo="-1"><span aria-hidden="true">←</span> Anterior</button>
      <button type="button" class="btn" id="inteiro"></button>
      <button type="button" class="btn" data-passo="1">Próximo <span aria-hidden="true">→</span></button></div>`;
  raiz.append(janela);
  const $ = (seletor) => janela.querySelector(seletor);
  const noMix = montarQuadro($('.no-mix'), { ...mix, imagem, texto: textoDoMix });
  const escudos = new Map(); // arquivo -> Promise da imagem
  let atual = 1;
  let original = null;
  let soAParte = true;

  function desenharOriginal() {
    original?.acender(soAParte ? [1] : null);
    $('#inteiro').textContent = soAParte ? 'Escudo inteiro' : 'Só a parte usada';
    $('#inteiro').disabled = !original;
  }
  async function mostrar(k) {
    atual = k;
    original = null;
    soAParte = true;
    const { nome, pecas, escudo, origem } = mix.times[k - 1];
    $('.olho').textContent = pecas;
    $('.olho').hidden = !pecas; // o mix criado não tem descrição
    $('#origem-nome').textContent = nome;
    noMix.acender([k]);
    $('.original').replaceChildren();
    desenharOriginal();
    if (!escudos.has(escudo)) escudos.set(escudo, abrirImagem(`../img/mix/escudos/${escudo}`));
    try {
      const aberto = await escudos.get(escudo);
      if (atual !== k) return;
      original = montarQuadro($('.original'), { imagem: aberto, valores: decodificar(origem), l: origem.l, a: origem.a, texto: `Escudo: ${nome}` });
      desenharOriginal();
    } catch {
      escudos.delete(escudo); // na próxima, tenta de novo
      if (atual === k) $('.original').innerHTML = `<p class="nota">Não foi possível abrir o escudo original. <span class="so-leitor">${escapar(nome)}</span></p>`;
    }
  }

  $('#inteiro').addEventListener('click', () => { soAParte = !soAParte; desenharOriginal(); });
  for (const b of janela.querySelectorAll('[data-passo]')) {
    b.addEventListener('click', () => mostrar(((atual - 1 + Number(b.dataset.passo) + mix.times.length) % mix.times.length) + 1));
  }
  $('.dlg-fechar').addEventListener('click', () => janela.close());
  janela.addEventListener('click', (e) => { if (e.target === janela) janela.close(); }); // no fundo escuro
  return (k) => {
    janela.showModal();
    mostrar(k);
  };
}
