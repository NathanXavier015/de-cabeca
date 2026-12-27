// Ícones de linha, numa grade de 24 × 24. Servem na página (na cor do texto em volta) e no canvas.
export const TRACOS = {
  certo: ['M4 12.5l5.2 5.2L20 6.8'],
  errado: ['M6 6l12 12M18 6L6 18'],
  duvida: ['M8.2 8.6a3.9 3.9 0 1 1 5.7 3.5c-1.3.7-1.9 1.4-1.9 2.9', 'M12 19.2v.1'],
  pulo: ['M5 6l6.5 6L5 18M12.5 6l6.5 6-6.5 6'],
  ajuda: ['M5 4.5h14v7c0 4.3-2.9 7-7 8.5-4.1-1.5-7-4.2-7-8.5z'],
  compartilhar: ['M12 15V4M7.8 8L12 3.8 16.2 8M5 12.5V20h14v-7.5'],
  copiar: ['M9 9h11v11H9zM15 9V4H4v11h5'],
  conversa: ['M4 20l1.3-4.3A8.2 8.2 0 1 1 8.4 18.8z', 'M8.7 10.5h6.6M8.7 13.7h4.2'],
  imagem: ['M4 5h16v14H4z', 'M4 16l4.5-4.5 4 4 2.5-2.5 5 5', 'M15.5 9v.1'],
  lista: ['M9.5 6H20M9.5 12H20M9.5 18H20', 'M4 6.2l1 1 1.8-2.2M4 12.2l1 1 1.8-2.2M4.3 16.8l2.2 2.4M6.5 16.8l-2.2 2.4'],
  denovo: ['M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.8v4h-4'],
};

export const icone = (nome) => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${TRACOS[nome].map((d) => `<path d="${d}"/>`).join('')}</svg>`;
