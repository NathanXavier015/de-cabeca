// Janela "Imagem do resultado": prévia no canvas, troca de formato, baixar e compartilhar o arquivo.
// Serve também à imagem com detalhes, que tem um tamanho só, mostra a resposta e avisa disso.
import { comSpoiler } from './compartilhar.js';

const DETALHES = 'detalhes';
const FORMATOS = { story: 'Story (1080×1920)', post: 'Post (1080×1350)' };

export const htmlDaImagem = () => `
  <dialog id="dialogo-imagem" class="dlg" aria-labelledby="titulo-imagem">
    <div class="dlg-topo"><h2 id="titulo-imagem">Imagem do resultado</h2>
      <button type="button" class="dlg-fechar" aria-label="Fechar">×</button></div>
    <div class="seg" role="group" aria-label="Formato da imagem">
      ${Object.entries(FORMATOS).map(([k, rotulo]) => `<button type="button" data-formato="${k}" aria-pressed="${k === 'story'}">${rotulo}</button>`).join('')}
    </div>
    <p class="dlg-aviso" hidden>Tem spoiler: quem ainda vai jogar não deve ver.</p>
    <div class="dlg-previa"><canvas role="img" aria-label="Prévia da imagem do resultado"></canvas></div>
    <p class="dlg-status" role="status" aria-live="polite"></p>
    <button type="button" id="compartilhar-imagem" class="btn primary dlg-principal" hidden>Compartilhar imagem</button>
    <a id="baixar" class="btn dlg-principal" aria-disabled="true">Baixar imagem</a>
  </dialog>`;

/**
 * Liga os botões #imagem e #detalhes à janela. O código do desenho só é baixado quando ela abre pela primeira vez.
 * @param {HTMLElement} raiz
 * @param {{ texto: () => string, titulo: string, carregar: () => Promise<{ desenhar: Function }>, dados: () => Object, arquivo: () => string,
 *   detalhes?: { carregar: () => Promise<{ desenhar: Function }>, dados: () => Object|Promise<Object> }|null }} o
 *   carregar: módulo com desenhar(canvas, formato, dados) ou, nos detalhes, desenhar(canvas, dados); arquivo: nome do PNG
 * @returns {{ refazer: () => void }}  chamar quando os dados mudarem
 */
export function ligarImagem(raiz, { texto, titulo, carregar, dados, arquivo: nomeDoArquivo, detalhes = null }) {
  const dlg = raiz.querySelector('#dialogo-imagem');
  const canvas = dlg.querySelector('canvas');
  const baixar = dlg.querySelector('#baixar');
  const compartilhar = dlg.querySelector('#compartilhar-imagem');
  const status = dlg.querySelector('.dlg-status');
  let formato = 'story';
  let semDetalhes = formato; // o último dos dois que têm troca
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
      // Fora da tela: uma imagem que demorou não pode cair em cima da que a pessoa abriu depois.
      const pronta = document.createElement('canvas');
      if (formato === DETALHES) await (await detalhes.carregar()).desenhar(pronta, await detalhes.dados());
      else {
        const qual = formato;
        await (await carregar()).desenhar(pronta, qual, dados());
      }
      const blob = await new Promise((ok, falha) => pronta.toBlob((b) => (b ? ok(b) : falha(new Error('canvas vazio'))), 'image/png'));
      if (minha !== geracao) return;
      Object.assign(canvas, { width: pronta.width, height: pronta.height });
      canvas.getContext('2d').drawImage(pronta, 0, 0);
      const nome = nomeDoArquivo();
      arquivo = new File([blob], formato === DETALHES ? nome.replace(/\.png$/, '-detalhes.png') : nome, { type: 'image/png' });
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

  function abrir(qual) {
    if (qual !== formato) {
      formato = qual;
      limpar();
      canvas.width = 0; // a prévia da outra não fica à mostra
    }
    const comDetalhes = formato === DETALHES;
    dlg.querySelector('h2').textContent = comDetalhes ? 'Resultado com detalhes' : 'Imagem do resultado';
    dlg.querySelector('.seg').hidden = comDetalhes;
    dlg.querySelector('.dlg-aviso').hidden = !comDetalhes;
    if (!dlg.open) dlg.showModal();
    if (!arquivo) gerar();
  }
  raiz.querySelector('#imagem').addEventListener('click', () => abrir(semDetalhes));
  raiz.querySelector('#detalhes')?.addEventListener('click', () => abrir(DETALHES));
  dlg.querySelector('.dlg-fechar').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // no fundo escuro
  for (const b of dlg.querySelectorAll('[data-formato]')) {
    b.addEventListener('click', () => {
      if (b.dataset.formato === formato) return;
      formato = semDetalhes = b.dataset.formato;
      for (const outro of dlg.querySelectorAll('[data-formato]')) outro.setAttribute('aria-pressed', String(outro === b));
      canvas.setAttribute('aria-label', `Prévia da imagem do resultado (${formato})`);
      gerar();
    });
  }
  compartilhar.addEventListener('click', async () => {
    if (!arquivo) return;
    try {
      await navigator.share({ files: [arquivo], text: formato === DETALHES ? comSpoiler(texto()) : texto(), title: titulo });
    } catch (e) {
      if (e?.name !== 'AbortError') status.textContent = 'Não deu para compartilhar. Use "Baixar imagem".';
    }
  });
  return { refazer: () => { if (dlg.open) gerar(); else limpar(); } };
}
