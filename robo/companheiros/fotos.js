// Qual foto do Wikimedia Commons serve para cada jogador, e o código curto com que ela vai para o site.
import { createHash } from 'node:crypto';

const TIPOS = new Set(['image/jpeg', 'image/png', 'image/webp']);
// Estátua, túmulo, assinatura, figurinha, cartaz, time posado: não ajudam a reconhecer ninguém.
const NAO_E_RETRATO = /statue|est[aá]tua|\bbusto?\b|monumento?\b|grave|\btomb|t[uú]mulo|cemetery|cemit[eé]rio|signature|assinatura|autogra(ph|m)|\bstamps?\b|\blogo\b|mural|graffit|line-?ups?\b|panini|sticker|figurin|\bcard\b|poster|plaque|walk of|trophy tour/i;
const PROPORCAO_MAXIMA = 1.45; // mais larga que isto, costuma ser o time inteiro
const LARGURA_MINIMA = 100;
const NOME_MAXIMO = 150; // acima disto, o Commons muda o nome da miniatura
const LARGURA_QUE_BASTA = 500; // a maior miniatura que o site pede (js/companheiros/fotos.js)

const serveNoSite = (f) => TIPOS.has(f.tipo) && Buffer.byteLength(f.arquivo) <= NOME_MAXIMO;
const mostraORosto = (f) => !NAO_E_RETRATO.test(f.arquivo) && f.largura >= LARGURA_MINIMA && f.largura / f.altura <= PROPORCAO_MAXIMA;

/** A melhor das fotos que o Wikidata indica: em pé e, depois, a mais alta. null = nenhuma serve. */
export function escolherFoto(candidatas) {
  const emPe = (f) => Number(f.altura >= f.largura);
  return candidatas.filter((f) => serveNoSite(f) && mostraORosto(f))
    .sort((a, b) => emPe(b) - emPe(a) || b.altura - a.altura || (a.arquivo < b.arquivo ? -1 : 1))[0] ?? null;
}

/** A foto escolhida à mão só precisa abrir no navegador. */
export const fotoEscolhidaAMao = (f) => (f && serveNoSite(f) ? f : null);

/** "Zico 2012.jpg" → "97Zico_2012.jpg": os dois primeiros sinais dizem a pasta no Commons. "|300" = largura, quando é pequena. */
export function codigoDaFoto({ arquivo, largura }) {
  const nome = (arquivo[0].toUpperCase() + arquivo.slice(1)).replace(/ /g, '_');
  return `${createHash('md5').update(nome).digest('hex').slice(0, 2)}${nome}${largura < LARGURA_QUE_BASTA ? `|${largura}` : ''}`;
}

/** dados/carreiras/fotos.csv: `trocar;Q1;Arquivo.jpg;motivo` e `sem;Q1;;motivo`. */
export function lerAjustesDeFotos(texto) {
  const [trocar, sem] = [new Map(), new Set()];
  texto.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((bruta, k) => {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#') || linha.startsWith('acao;')) return;
    const [acao, jogador, arquivo = ''] = linha.split(';').map((p) => p.trim());
    if (!/^Q\d+$/.test(jogador ?? '') || !(acao === 'sem' || (acao === 'trocar' && arquivo))) throw new Error(`fotos.csv, linha ${k + 1} inválida: ${linha}`);
    if (acao === 'sem') sem.add(jogador);
    else trocar.set(jogador, arquivo.replace(/_/g, ' '));
  });
  return { trocar, sem };
}
