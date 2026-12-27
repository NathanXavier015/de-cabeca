// Imagem com detalhes do Mix de escudos: o mix, os chutes na ordem, a hora da dica e quem faltou.
import { COR, CORPO, escrever, fonte, tracar } from '../comum/desenho.js';
import { abrirImagens, cabecalho, cartao, CERTO, comporImagem, disco, fecho, LARGURA, MARGEM, painel, subtitulo, UTIL, virada } from '../comum/desenho-detalhes.js';
import { comoFui } from './compartilhar.js';

const LADO_DO_MIX = 430;

/**
 * @param {{ times: Object[], chutes: string[], dica: string|null, dicaApos: number|null }} o  dicaApos: quantos chutes já tinha feito; vazio = não se sabe
 * @returns {{ passos: { tipo: 'certo'|'errado'|'dica', n?: number, id?: string, time?: Object, faltavam?: number }[], faltou: Object[] }}
 */
export function passosDoMix({ times, chutes, dica, dicaApos }) {
  const timeDe = (id) => times.find((t) => t.id === id);
  const passos = chutes.map((id, k) => (timeDe(id) ? { tipo: 'certo', n: k + 1, time: timeDe(id) } : { tipo: 'errado', n: k + 1, id }));
  if (timeDe(dica) && Number.isInteger(dicaApos)) {
    const achados = passos.slice(0, dicaApos).filter((p) => p.tipo === 'certo').length;
    passos.splice(dicaApos, 0, { tipo: 'dica', faltavam: times.length - achados, time: timeDe(dica) });
  }
  return { passos, faltou: times.filter((t) => !chutes.includes(t.id)) };
}

export const frasesDaDica = ({ faltavam, time }) => `Pedi a dica: ${faltavam === 1 ? 'faltava' : 'faltavam'} ${faltavam}. Peça acesa: ${time.pecas || time.nome}`;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ selo: string, resultado: Object, mix: Object, imagem: HTMLImageElement|HTMLCanvasElement, chutes: string[], dica: string|null, dicaApos: number|null,
 *   nome: (id: string) => string, escudo: (time: { id: string, escudo?: string }) => string|null }} o  nome: de quem foi chutado errado
 */
export async function desenhar(canvas, { selo, resultado, mix: { times }, imagem, chutes, dica, dicaApos, nome, escudo }) {
  const { passos, faltou } = passosDoMix({ times, chutes, dica, dicaApos });
  const errado = ({ id }) => ({ id, nome: nome(id) });
  const imagens = await abrirImagens([...times, ...passos.filter((p) => p.tipo === 'errado').map(errado)].map(escudo));
  const linhas = passos.length + faltou.length;
  const alto = linhas <= 9 ? 90 : linhas <= 14 ? 74 : 62;

  await comporImagem(canvas, (ctx) => {
    let y = cabecalho(ctx, 'Mix de escudos', selo);
    cartao(ctx, imagem, (LARGURA - LADO_DO_MIX) / 2, y, LADO_DO_MIX);
    y += LADO_DO_MIX + 84;
    const centro = { alinhar: 'center', largura: UTIL };
    escrever(ctx, resultado.completo ? 'COMPLETEI O MIX!' : `ACHEI ${resultado.achados} DE ${resultado.total}`, LARGURA / 2, y, { ...centro, peso: 800, max: 78 });
    escrever(ctx, `${comoFui(resultado)}${resultado.desistiu ? ', e desisti' : ''}`, LARGURA / 2, y + 48, { ...centro, max: 36, cor: COR.verde });
    y += 104;

    function linha(time, tipo, n) {
      const meio = y + alto / 2;
      const tam = alto * 0.44;
      const x = MARGEM + 82 + alto * 0.88;
      painel(ctx, MARGEM, y, UTIL, alto);
      if (n) escrever(ctx, String(n), MARGEM + 42, meio + tam * 0.34, { peso: 800, max: tam, cor: COR.suave, alinhar: 'center' });
      disco(ctx, imagens.get(escudo(time)), MARGEM + 72 + alto * 0.44, meio, alto * 0.41);
      ctx.font = fonte(700, tam);
      const ocupa = Math.min(500, ctx.measureText(time.nome).width);
      escrever(ctx, time.nome, x, meio + tam * 0.34, { max: tam, largura: 500, cor: tipo === 'errado' ? COR.ruim : COR.texto });
      if (time.pecas) escrever(ctx, time.pecas, x + ocupa + 16, meio + tam * 0.3, { peso: 500, familia: CORPO, max: tam * 0.68, min: 17, cor: COR.suave, largura: LARGURA - MARGEM - 78 - (x + ocupa + 16) });
      if (tipo) tracar(ctx, tipo, LARGURA - MARGEM - 60, meio - 19, 38, tipo === 'certo' ? CERTO : COR.ruim);
      y += alto + 10;
    }
    if (passos.length) {
      subtitulo(ctx, 'Meus chutes', y);
      y += 18;
      for (const p of passos) {
        if (p.tipo === 'dica') {
          virada(ctx, frasesDaDica(p), y);
          y += 68;
        } else linha(p.time ?? errado(p), p.tipo, p.n);
      }
      y += 38;
    }
    if (faltou.length) {
      subtitulo(ctx, faltou.length === 1 ? 'Faltou' : 'Faltaram', y);
      y += 18;
      for (const time of faltou) linha(time, null, null);
      y += 38;
    }
    return fecho(ctx, y - 14);
  });
}
