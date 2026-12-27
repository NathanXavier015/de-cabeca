// Imagem com detalhes do Escalações: os times com a ordem em que cada um foi lembrado, os esquecidos e o que não estava.
import { clubePorSigla, timePorSigla } from '../config.js';
import { COR, escrever, tracar } from '../comum/desenho.js';
import { abrirImagens, cabecalho, CERTO, comporImagem, disco, etiquetas, fecho, LARGURA, MARGEM, NO_CERTO, nota, painel, subtitulo, UTIL } from '../comum/desenho-detalhes.js';
import { formatarTempo } from '../comum/formato.js';
import { normalizar } from '../comum/nomes.js';
import { vagasEmOrdem } from './ui-partida.js';

const MAIS_TENTATIVAS = 30;
const MAIOR_NOME = 30;
const VAO = 16;
const MOTIVOS = { tempo: 'Até o tempo acabar', desistiu: 'Até desistir', completo: 'Time completo!' };

/** Em que lugar cada jogador foi lembrado (dois de um chute só dividem o lugar). @param {({ ids: string[] }|{ texto: string })[]} lances @returns {Map<string, number>} */
export const ordemDosAcertos = (lances) => new Map(lances.filter((l) => l.ids).flatMap(({ ids }, k) => ids.map((id) => [id, k + 1])));

/** O que a pessoa digitou e não estava em nenhum time. @returns {{ nomes: string[], mais: number }}  mais: quantos ficaram de fora */
export function tentativas(lances) {
  const porNome = new Map();
  for (const { texto } of lances) {
    if (texto && !porNome.has(normalizar(texto))) porNome.set(normalizar(texto), texto);
  }
  const arrumar = (t) => (t === t.toLowerCase() ? t.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()) : t).slice(0, MAIOR_NOME);
  const nomes = [...porNome.values()].map(arrumar);
  return { nomes: nomes.slice(0, MAIS_TENTATIVAS), mais: Math.max(0, nomes.length - MAIS_TENTATIVAS) };
}

export const colunasDe = (temporadas) => (temporadas > 9 ? 4 : temporadas === 2 || temporadas === 4 ? 2 : Math.min(3, temporadas));

const enderecoDoEscudo = (arquivo) => (arquivo ? `../img/escudos/${encodeURIComponent(arquivo)}` : null);

/** @param {HTMLCanvasElement} canvas  @param {{ resultado: Object, analise: Object, clube: Object }} o */
export async function desenhar(canvas, { resultado, analise, clube }) {
  const { temporadas, lances, de, ate } = resultado;
  const ordem = ordemDosAcertos(lances);
  const { nomes, mais } = tentativas(lances);
  const nome = (id) => clube.jogadores?.[id]?.nome ?? id;
  const campeaoDe = (ano) => clubePorSigla(clube.temporadas.find((t) => t.ano === ano)?.clube); // só no time dos campeões
  const doTime = enderecoDoEscudo(timePorSigla(clube.sigla)?.escudo);
  const imagens = await abrirImagens([doTime, ...temporadas.map((t) => enderecoDoEscudo(campeaoDe(t.ano)?.escudo))]);

  const colunas = colunasDe(temporadas.length);
  const largura = (UTIL - VAO * (colunas - 1)) / colunas;
  const e = colunas === 4 ? 0.8 : colunas === 3 ? 1 : 1.15; // tudo no cartão acompanha
  const comCampeao = temporadas.some((t) => campeaoDe(t.ano));
  const topo = (comCampeao ? 118 : 84) * e;
  const altura = topo + (11 * 41 + 14) * e;

  function cartaoDaTemporada(ctx, t, x, y) {
    const campeao = campeaoDe(t.ano);
    painel(ctx, x, y, largura, altura, 20);
    escrever(ctx, String(t.ano), x + 18 * e, y + 54 * e, { peso: 800, max: 50 * e });
    escrever(ctx, `${t.vagas.filter((v) => v.acertou).length}/${t.vagas.length}`, x + largura - 18 * e, y + 52 * e, { max: 36 * e, cor: COR.verde, alinhar: 'right' });
    if (campeao) {
      disco(ctx, imagens.get(enderecoDoEscudo(campeao.escudo)), x + 33 * e, y + 86 * e, 17 * e);
      escrever(ctx, campeao.nome, x + 60 * e, y + 96 * e, { max: 28 * e, min: 15, cor: COR.suave, largura: largura - 74 * e });
    }
    vagasEmOrdem(t.vagas).forEach((v, k) => {
      const base = y + topo + (k * 41 + 29) * e;
      if (v.acertou) {
        painel(ctx, x + 14 * e, base - 27 * e, 42 * e, 33 * e, 9 * e, CERTO);
        escrever(ctx, String(ordem.get(v.id) ?? '✓'), x + 35 * e, base - 1.5 * e, { peso: 800, max: 26 * e, min: 12, largura: 38 * e, cor: NO_CERTO, alinhar: 'center' });
      } else tracar(ctx, 'errado', x + 23 * e, base - 22 * e, 24 * e, COR.ruim, 3.2);
      escrever(ctx, nome(v.id), x + 66 * e, base, { max: 32 * e, min: 15, largura: largura - 80 * e, cor: v.acertou ? COR.texto : COR.ruim });
    });
  }

  await comporImagem(canvas, (ctx) => {
    let y = cabecalho(ctx, 'Escalações', MOTIVOS[resultado.motivo] ?? 'Fim de jogo');
    disco(ctx, imagens.get(doTime), MARGEM + 84, y + 84, 84);
    const aoLado = { largura: UTIL - 200 };
    escrever(ctx, `${clube.nome} ${de === ate ? de : `${de}–${ate}`}`.toUpperCase(), MARGEM + 200, y + 72, { ...aoLado, peso: 800, max: 70, min: 36 });
    escrever(ctx, `${resultado.acertos} de ${resultado.total} · ${analise.percentual}% · ${formatarTempo(resultado.tempoMs)}`, MARGEM + 200, y + 130, { ...aoLado, max: 44, cor: COR.verde });
    y += 200;
    temporadas.forEach((t, k) => cartaoDaTemporada(ctx, t, MARGEM + (k % colunas) * (largura + VAO), y + Math.floor(k / colunas) * (altura + VAO)));
    y += Math.ceil(temporadas.length / colunas) * (altura + VAO);
    const frases = [ordem.size && 'O número é a ordem em que lembrei de cada um.', resultado.acertos < resultado.total && 'Em vermelho, quem esqueci.'].filter(Boolean);
    if (frases.length) nota(ctx, frases.join('  '), y + 26);
    y += 46;
    if (nomes.length) {
      subtitulo(ctx, 'Tentei, mas não estava', y + 38);
      y = etiquetas(ctx, [...nomes, ...(mais ? [`e mais ${mais}`] : [])], y + 58, COR.ruim);
    }
    return fecho(ctx, y + 24);
  });
}
