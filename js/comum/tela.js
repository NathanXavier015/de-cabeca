// Miudezas de tela que os jogos compartilham.

export const escapar = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Escreve numa região viva. Texto igual ao que já está lá não seria lido de novo, então limpa e preenche no quadro seguinte. */
export function criarRecado(elemento) {
  let ultimo = 0;
  return (texto, tipo = '') => {
    const este = ++ultimo;
    elemento.dataset.tipo = tipo;
    if (elemento.textContent !== texto) {
      elemento.textContent = texto;
      return;
    }
    elemento.textContent = '';
    requestAnimationFrame(() => {
      if (este === ultimo) elemento.textContent = texto;
    });
  };
}

/** Teclado de verdade? No celular, focar o campo abre o teclado por cima das pistas. */
export const temTeclado = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
