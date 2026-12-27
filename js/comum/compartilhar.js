// Mandar um texto adiante: a folha "Compartilhar" do celular, o WhatsApp ou a área de transferência.

/** Celular com a folha de compartilhar do sistema? No computador ela atrapalha mais do que ajuda. */
export const temFolha = () => matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function';

export const enderecoDoWhatsapp = (texto) => `https://wa.me/?text=${encodeURIComponent(texto)}`;

/** O texto que acompanha a imagem com detalhes: o aviso vem logo depois do nome do jogo. */
export const comSpoiler = (texto) => texto.replace('\n', '\nTem spoiler: a imagem mostra a resposta.\n');

/** Copia; se o navegador não deixar, mostra em `caixa` o texto já selecionado. */
export async function copiar({ texto, caixa, avisar }) {
  try {
    await navigator.clipboard.writeText(texto);
    caixa.replaceChildren();
    avisar('Copiado! É só colar.');
  } catch {
    const area = document.createElement('textarea');
    area.className = 'texto-copiar';
    area.readOnly = true;
    area.rows = texto.split('\n').length + 1;
    area.value = texto;
    area.setAttribute('aria-label', 'Texto para copiar');
    caixa.replaceChildren(area);
    area.focus();
    area.select();
    avisar('Selecionado: copie o texto.');
  }
}

/** Abre a folha do sistema; se ela falhar, copia. */
export async function compartilhar(o) {
  try {
    await navigator.share({ text: o.texto });
  } catch (e) {
    if (e?.name !== 'AbortError') await copiar(o); // AbortError: a pessoa fechou
  }
}
