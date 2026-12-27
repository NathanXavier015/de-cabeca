// Imagem com detalhes do Companheiros: quem era, as pistas e, numa tabela, o que cada chute tinha a ver com elas.
import { COR, CORPO, escrever, retangulo, tracar } from '../comum/desenho.js';
import { abrirImagens, AVISO, cabecalho, CERTO, comporImagem, disco, emAteDuasLinhas, fecho, fio, LARGURA, MARGEM, NO_CERTO, nota, painel, retrato, subtitulo, UTIL, virada } from '../comum/desenho-detalhes.js';
import { nomeInteiro } from './pessoa.js';

const MAIS_PASSOS = 24;
const LINHA = 104;
const LINHA_DO_PULO = 58;
const VAO = 10;
const CLUBES = { uma: 'Última chance, com os clubes à mostra', todas: 'Pulou, e os clubes apareceram' };

/**
 * A partida em linhas. O número de cada lance é o da pista que estava aberta na hora ou, com tudo aberto, o do chute.
 * @param {{ lances: (string|null)[], desafio: Object, modo: 'uma'|'todas' }} o
 * @returns {{ tipo: 'chute'|'acerto'|'pulo'|'clubes'|'desistiu'|'antes', n?: number, id?: string, quantos?: number }[]}  antes: quantas linhas ficaram de fora
 */
export function passosDaPartida({ lances, desafio, modo }) {
  const passos = [];
  let chutes = 0;
  let pulos = 0;
  lances.forEach((id, k) => {
    if (modo === 'uma' && k === desafio.pistas.length) passos.push({ tipo: 'clubes' });
    if (id !== null) passos.push({ tipo: id === desafio.resposta.id ? 'acerto' : 'chute', n: modo === 'uma' ? k + 1 : ++chutes, id });
    else if (modo === 'uma') passos.push({ tipo: 'pulo', n: k + 1 });
    else passos.push({ tipo: ++pulos === 1 ? 'clubes' : 'desistiu' });
  });
  const fora = passos.length - MAIS_PASSOS;
  return fora > 0 ? [{ tipo: 'antes', quantos: fora }, ...passos.slice(fora)] : passos;
}

/** @param {{ nome: string, autor: string|null, licenca: string|null }[]} fotos  as que entraram na imagem */
export function textoDosCreditos(fotos) {
  if (!fotos.length) return '';
  const nomes = fotos.filter((f) => !/^(CC0|Public domain)/i.test(f.licenca ?? '')).map(({ nome, autor, licenca }) => `${autor ? autor.slice(0, 60) : `a de ${nome}`}${licenca ? ` (${licenca})` : ''}`);
  return `Fotos do Wikimedia Commons${nomes.length ? `: ${[...new Set(nomes)].join('; ')}` : ''}`;
}

function celula(ctx, marca, imagem, x, y, w, h) {
  if (!marca) { // a pista ainda não estava aberta
    retangulo(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 16);
    ctx.strokeStyle = COR.linha;
    ctx.lineWidth = 3;
    return ctx.stroke();
  }
  painel(ctx, x, y, w, h, 16, { sim: CERTO, talvez: 'rgba(242,201,76,.22)', nao: COR.painel }[marca.v]);
  const [cx, cy] = [x + w / 2, y + h / 2];
  if (marca.v === 'sim') disco(ctx, imagem, cx, cy, 33);
  else tracar(ctx, marca.v === 'talvez' ? 'duvida' : 'errado', cx - 19, cy - 19, 38, marca.v === 'talvez' ? AVISO : COR.ruim, 2.6);
}

function numero(ctx, n, cx, cy) {
  ctx.beginPath();
  ctx.arc(cx, cy, 19, 0, Math.PI * 2);
  ctx.fillStyle = COR.disco;
  ctx.fill();
  escrever(ctx, String(n), cx, cy + 9, { peso: 800, max: 27, min: 18, largura: 32, cor: NO_CERTO, alinhar: 'center' });
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ selo: string, comoFoi: string, desafio: Object, lances: (string|null)[], modo: 'uma'|'todas', marcas: Map<string, Object[]|null>, pessoa: (id: string) => Object,
 *   foto: (p: Object, largura: number) => string|null, escudo: (time: string) => string|null, creditoDe: (id: string) => Promise<{ autor: string|null, licenca: string|null }> }} o
 *   foto e escudo: o endereço da imagem, ou null
 */
export async function desenhar(canvas, { selo, comoFoi, desafio, lances, modo, marcas, pessoa, foto, escudo, creditoDe }) {
  const { resposta, pistas } = desafio;
  const passos = passosDaPartida({ lances, desafio, modo });
  const chutados = passos.filter((p) => p.tipo === 'chute').map((p) => pessoa(p.id));
  // Os tamanhos são os que a página já baixou.
  const enderecos = new Map([...chutados.map((p) => [p.id, foto(p, 120)]), ...pistas.map((p) => [p.id, foto(p, 250)]), [resposta.id, foto(resposta, 330)]]);
  const times = [...pistas.map((p) => p.idTime), ...chutados.flatMap((p) => (marcas.get(p.id) ?? []).map((m) => m.idTime))].filter(Boolean);
  const imagens = await abrirImagens([...enderecos.values(), ...times.map(escudo)]);
  const fotoDe = (id) => imagens.get(enderecos.get(id));
  const escudoDe = (time) => imagens.get(escudo(time));
  const comFoto = [resposta, ...pistas, ...chutados].filter((p) => fotoDe(p.id));
  const creditos = textoDosCreditos(await Promise.all(comFoto.map(async (p) => ({ nome: p.nome, ...await creditoDe(p.id) }))));

  const n = pistas.length;
  const coluna = Math.min(118, (600 - VAO * (n - 1)) / n);
  const x0 = LARGURA - MARGEM - (coluna * n + VAO * (n - 1));
  const colunaDe = (k) => x0 + k * (coluna + VAO);
  const nomeDe = (p) => ({ largura: x0 - MARGEM - 116, max: 36, texto: nomeInteiro(p) });

  await comporImagem(canvas, (ctx) => {
    let y = cabecalho(ctx, 'Companheiros', selo);
    const aoLado = { largura: UTIL - 220 };
    retrato(ctx, fotoDe(resposta.id), MARGEM, y, 190, 28);
    escrever(ctx, 'Era o', MARGEM + 220, y + 44, { max: 38, cor: COR.suave });
    escrever(ctx, nomeInteiro(resposta).toUpperCase(), MARGEM + 220, y + 124, { ...aoLado, peso: 800, max: 92, min: 40 });
    escrever(ctx, comoFoi, MARGEM + 220, y + 176, { ...aoLado, max: 42, cor: COR.verde });
    y += 234;

    subtitulo(ctx, 'As pistas', y + 40);
    ['com o time em que', 'jogaram com ele'].forEach((l, k) => escrever(ctx, l, MARGEM, y + 74 + k * 29, { peso: 500, familia: CORPO, max: 24, cor: COR.suave, largura: x0 - MARGEM - 20 }));
    pistas.forEach((p, k) => {
      const x = colunaDe(k);
      retrato(ctx, fotoDe(p.id), x, y, coluna, 18);
      disco(ctx, escudoDe(p.idTime), x + coluna - 16, y + coluna - 14, 25);
      emAteDuasLinhas(ctx, p.nome, x + coluna / 2, y + coluna + 40, { largura: coluna + 4, max: 27, alinhar: 'center' });
    });
    y += coluna + 88;
    subtitulo(ctx, 'Meus chutes', y - 16);

    for (const passo of passos) {
      fio(ctx, y);
      if (passo.tipo === 'clubes') {
        virada(ctx, CLUBES[modo], y + 12);
        y += 82;
        continue;
      }
      if (passo.tipo !== 'chute' && passo.tipo !== 'acerto') {
        if (passo.n) numero(ctx, passo.n, MARGEM + 42, y + LINHA_DO_PULO / 2);
        const texto = { pulo: 'Pulou', desistiu: 'Desistiu', antes: `Antes destes, mais ${passo.quantos} ${passo.quantos === 1 ? 'lance' : 'lances'}` }[passo.tipo];
        escrever(ctx, texto, MARGEM + 100, y + LINHA_DO_PULO / 2 + 11, { max: 30, cor: COR.suave });
        y += LINHA_DO_PULO;
        continue;
      }
      const p = passo.tipo === 'acerto' ? resposta : pessoa(passo.id);
      const { texto, ...jeito } = nomeDe(p);
      retrato(ctx, fotoDe(p.id), MARGEM, y + 10, 84, 16);
      numero(ctx, passo.n, MARGEM + 4, y + 20);
      emAteDuasLinhas(ctx, texto, MARGEM + 100, y + LINHA / 2, jeito);
      if (passo.tipo === 'acerto') {
        painel(ctx, x0, y + 12, LARGURA - MARGEM - x0, LINHA - 24, 16, COR.verde);
        escrever(ctx, 'É ELE!', (x0 + LARGURA - MARGEM) / 2, y + LINHA / 2 + 17, { peso: 800, max: 48, cor: NO_CERTO, alinhar: 'center' });
      } else {
        const doChute = marcas.get(p.id) ?? [];
        pistas.forEach((_, k) => celula(ctx, doChute[k], doChute[k]?.idTime && escudoDe(doChute[k].idTime), colunaDe(k), y + 12, coluna, LINHA - 24));
      }
      y += LINHA;
    }
    fio(ctx, y);
    if (chutados.length) {
      const duvida = chutados.some((p) => marcas.get(p.id)?.some((m) => m.v === 'talvez'));
      nota(ctx, `O escudo é o do time em que o chute e a pista jogaram juntos.${duvida ? '  ? foram do mesmo time, mas não dá para confirmar.' : ''}`, y + 40);
      y += 48;
    }
    return fecho(ctx, y + 18, creditos);
  });
}
