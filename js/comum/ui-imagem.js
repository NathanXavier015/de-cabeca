// Janela "Imagem do resultado": prévia no canvas, troca de formato, baixar e compartilhar o arquivo.
const FORMATOS = { story: 'Story (1080×1920)', post: 'Post (1080×1350)' };

export const htmlDaImagem = () => `
  <dialog id="dialogo-imagem" class="dlg" aria-labelledby="titulo-imagem">
    <div class="dlg-topo"><h2 id="titulo-imagem">Imagem do resultado</h2>
      <button type="button" class="dlg-fechar" aria-label="Fechar">×</button></div>
    <div class="seg" role="group" aria-label="Formato da imagem">
      ${Object.entries(FORMATOS).map(([k, rotulo]) => `<button type="button" data-formato="${k}" aria-pressed="${k === 'story'}">${rotulo}</button>`).join('')}
    </div>
    <div class="dlg-previa"><canvas role="img" aria-label="Prévia da imagem do resultado"></canvas></div>
    <p class="dlg-status" role="status" aria-live="polite"></p>
    <button type="button" id="compartilhar-imagem" class="btn primary dlg-principal" hidden>Compartilhar imagem</button>
    <a id="baixar" class="btn dlg-principal" aria-disabled="true">Baixar imagem</a>
  </dialog>`;

/**
 * Liga o botão #imagem à janela. O código do desenho só é baixado quando ela abre pela primeira vez.
 * @param {HTMLElement} raiz
 * @param {{ texto: () => string, titulo: string, carregar: () => Promise<{ desenhar: Function }>, dados: () => Object, arquivo: () => string }} o
 *   carregar: módulo com desenhar(canvas, formato, dados); arquivo: nome do PNG
 * @returns {{ refazer: () => void }}  chamar quando os dados mudarem
 */
export function ligarImagem(raiz, { texto, titulo, carregar, dados, arquivo: nomeDoArquivo }) {
  const dlg = raiz.querySelector('#dialogo-imagem');
  const canvas = dlg.querySelector('canvas');
  const baixar = dlg.querySelector('#baixar');
  const compartilhar = dlg.querySelector('#compartilhar-imagem');
  const status = dlg.querySelector('.dlg-status');
  let formato = 'story';
  let arquivo = null;
  let url = null;
  let geracao = 0;

  function limpar() {
    arquivo = null;
    if (url) URL.revokeObjectURL(url);
    url = null;
    baixar.removeAttribute('href');
    baixar.removeAttribute('download');
    baixar.setAttribute('aria-disabled', 'true');
    compartilhar.hidden = true;
  }

  async function gerar() {
    const minha = ++geracao;
    limpar();
    status.textContent = 'Gerando imagem…';
    try {
      const { desenhar } = await carregar();
      await desenhar(canvas, formato, dados());
      const blob = await new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error('canvas vazio'))), 'image/png'));
      if (minha !== geracao) return;
      arquivo = new File([blob], nomeDoArquivo(), { type: 'image/png' });
      url = URL.createObjectURL(arquivo);
      baixar.href = url;
      baixar.download = arquivo.name;
      baixar.removeAttribute('aria-disabled');
      compartilhar.hidden = !navigator.canShare?.({ files: [arquivo] });
      status.textContent = '';
    } catch {
      if (minha === geracao) status.textContent = 'Não foi possível gerar a imagem. Use "Copiar".';
    }
  }

  raiz.querySelector('#imagem').addEventListener('click', () => {
    if (!dlg.open) dlg.showModal();
    if (!arquivo) gerar();
  });
  dlg.querySelector('.dlg-fechar').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // no fundo escuro
  for (const b of dlg.querySelectorAll('[data-formato]')) {
    b.addEventListener('click', () => {
      if (b.dataset.formato === formato) return;
      formato = b.dataset.formato;
      for (const outro of dlg.querySelectorAll('[data-formato]')) outro.setAttribute('aria-pressed', String(outro === b));
      canvas.setAttribute('aria-label', `Prévia da imagem do resultado (${formato})`);
      gerar();
    });
  }
  compartilhar.addEventListener('click', async () => {
    if (!arquivo) return;
    try {
      await navigator.share({ files: [arquivo], text: texto(), title: titulo });
    } catch (e) {
      if (e?.name !== 'AbortError') status.textContent = 'Não deu para compartilhar. Use "Baixar imagem".';
    }
  });
  return { refazer: () => { if (dlg.open) gerar(); else limpar(); } };
}
