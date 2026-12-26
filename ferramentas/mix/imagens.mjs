// Oficina do Mix de escudos: lê e grava imagens pelo Chromium do Playwright. O resto da oficina trabalha só com os pontos.
import { readFile, writeFile } from 'node:fs/promises';
import { carregarPlaywright } from '../playwright.mjs';

const TIPO = { png: 'image/png', webp: 'image/webp' };
const tipoDe = (caminho) => TIPO[caminho.split('.').at(-1)];

/** @returns {Promise<{ ler: (caminho: string) => Promise<Object>, gravar: (caminho: string, imagem: Object) => Promise<void>, pagina: Object, fechar: () => Promise<void> }>} */
export async function abrirImagens() {
  const { chromium } = await carregarPlaywright();
  const browser = await chromium.launch();
  const pagina = await browser.newPage();
  const lidas = new Map();

  async function ler(caminho) {
    const { l, a, pontos } = await pagina.evaluate(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const tela = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
      const ctx = tela.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, tela.width, tela.height);
      const texto = await new Promise((pronto) => {
        const leitor = new FileReader();
        leitor.onload = () => pronto(leitor.result);
        leitor.readAsDataURL(new Blob([data]));
      });
      return { l: tela.width, a: tela.height, pontos: texto.slice(texto.indexOf(',') + 1) };
    }, `data:${tipoDe(caminho)};base64,${(await readFile(caminho)).toString('base64')}`);
    return { l, a, dados: new Uint8ClampedArray(Buffer.from(pontos, 'base64')) };
  }

  async function endereco({ l, a, dados }, tipo = 'image/png') {
    return pagina.evaluate(async ({ l: largura, a: altura, pontos, tipo }) => {
      const bytes = new Uint8ClampedArray(await (await fetch(`data:application/octet-stream;base64,${pontos}`)).arrayBuffer());
      const tela = document.createElement('canvas');
      Object.assign(tela, { width: largura, height: altura });
      tela.getContext('2d').putImageData(new ImageData(bytes, largura, altura), 0, 0);
      return tela.toDataURL(tipo, 1);
    }, { l, a, pontos: Buffer.from(dados.buffer, dados.byteOffset, dados.byteLength).toString('base64'), tipo });
  }

  return {
    pagina,
    ler: (caminho) => {
      if (!lidas.has(caminho)) lidas.set(caminho, ler(caminho));
      return lidas.get(caminho);
    },
    /** O endereço data: da imagem, para usar em uma página da oficina. */
    endereco,
    gravar: async (caminho, imagem) => writeFile(caminho, Buffer.from((await endereco(imagem, tipoDe(caminho))).split(',')[1], 'base64')),
    fechar: () => browser.close(),
  };
}
