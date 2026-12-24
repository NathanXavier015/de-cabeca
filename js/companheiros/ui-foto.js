// Foto ampliada, com o crédito que a licença pede. Uma janela só para a página inteira.
import { escapar } from '../comum/tela.js';
import { enderecoDaFoto, licencaDaFoto, paginaDaFoto } from './fotos.js';

const link = (href, texto) => `<a href="${escapar(href)}" target="_blank" rel="noopener">${escapar(texto)}</a>`;

function textoDoCredito(codigo, { autor, licenca }) {
  const commons = link(paginaDaFoto(codigo), 'Wikimedia Commons');
  const l = licencaDaFoto(licenca);
  if (!autor && !l) return `Autor e licença na página da foto: ${commons}`;
  return [autor ? `Foto: ${escapar(autor)}` : 'Autor na página da foto', l && (l.href ? link(l.href, l.nome) : escapar(l.nome)), commons].filter(Boolean).join(' · ');
}

/**
 * Todo `button.foto` da página abre a foto grande; foto que não carrega vira silhueta.
 * @param {{ carregarCredito: (id: string) => Promise<{ autor: string|null, licenca: string|null }>, aoFalhar: (endereco: string) => void }} o
 */
export function ligarFotos({ carregarCredito, aoFalhar }) {
  const janela = document.createElement('dialog');
  janela.className = 'foto-grande';
  janela.setAttribute('aria-labelledby', 'foto-nome');
  document.body.append(janela);

  document.addEventListener('error', (e) => {
    const quadro = e.target.tagName === 'IMG' && e.target.closest('.foto');
    if (!quadro) return;
    aoFalhar(e.target.src);
    const silhueta = document.createElement('span');
    silhueta.className = 'foto';
    silhueta.setAttribute('aria-hidden', 'true');
    quadro.replaceWith(silhueta);
  }, true);

  document.addEventListener('click', async (e) => {
    const quadro = e.target.closest?.('button.foto');
    if (!quadro) return;
    const { foto, id, nome } = quadro.dataset;
    janela.innerHTML = `
      <form method="dialog"><button class="fechar" aria-label="Fechar">×</button></form>
      <img src="${escapar(enderecoDaFoto(foto, 500))}" alt="Foto de ${escapar(nome)}">
      <p id="foto-nome">${escapar(nome)}</p>
      <p class="credito"></p>`;
    janela.showModal();
    const credito = janela.querySelector('.credito');
    credito.innerHTML = textoDoCredito(foto, await carregarCredito(id));
  });
  // O clique no fundo escuro chega como clique na própria janela.
  janela.addEventListener('click', (e) => { if (e.target === janela) janela.close(); });
}
