// A ficha lateral do jogador na Wikipédia: clubes, anos e jogos. É a fonte principal das passagens, porque o Wikidata tem
// buracos (em 2026, Bruno Henrique aparecia sem o Flamengo, e Pedro, sem datas).
import { copiar } from './dump.js';

const FICHAS = {
  en: { nome: /\{\{\s*infobox (?:football|soccer)[^|}\n]*/i, campos: [['years', 'clubs', 'caps'], ['nationalyears', 'nationalteam', 'nationalcaps']] },
  pt: { nome: /\{\{\s*info\/futebol[^|}\n]*/i, campos: [['ano', 'clube', 'jogos'], ['seleção-ano', 'seleção', 'seleção-jogos']] },
};
const EMPRESTIMO = /→|\((?:on )?loan|\(emp/i;
const TIME_B = /\]\]\s*(?:B|C|II|III|reserves?|youth|U-?\d+)\b/i;

// Parâmetros da ficha: corta em "|" só fora de links e de modelos internos.
function parametros(texto, nome) {
  const inicio = nome.exec(texto);
  const p = new Map();
  if (!inicio) return p;
  let i = inicio.index + inicio[0].length;
  let fundo = 0;
  let atual = '';
  const guardar = () => {
    const igual = atual.indexOf('=');
    if (igual > 0) p.set(atual.slice(0, igual).trim().toLowerCase(), atual.slice(igual + 1).trim());
    atual = '';
  };
  for (; i < texto.length; i++) {
    const par = texto.slice(i, i + 2);
    if (par === '{{' || par === '[[') fundo++;
    else if (par === '}}' || par === ']]') fundo--;
    else {
      if (texto[i] === '|' && fundo === 0) guardar();
      else atual += texto[i];
      continue;
    }
    if (fundo < 0) break;
    atual += par;
    i++;
  }
  guardar();
  return p;
}

// "2003–2008", "2012-13", "2019–", "1999–2000, 2003–2004" -> períodos; fim null = sem data de saída.
function periodos(bruto) {
  const texto = bruto.replace(/\{\{[^{}]*\}\}/g, '').replace(/&(?:ndash|mdash|#8211);/g, '–').replace(/<[^>]*>/g, ' ');
  return [...texto.matchAll(/(?<!\d)(\d{4})(?!\d)(?:\s*([-–—])\s*(\d{4}|\d{2}(?!\d))?)?/g)].map(([, de, traco, ate]) => {
    const ini = Number(de);
    if (!traco) return { ini, fim: ini };
    if (!ate) return { ini, fim: null };
    if (ate.length === 4) return { ini, fim: Number(ate) };
    const fim = Math.floor(ini / 100) * 100 + Number(ate);
    return { ini, fim: fim < ini ? fim + 100 : fim };
  });
}

function jogos(bruto = '') {
  const m = /\d+/.exec(bruto.replace(/\{\{[^{}]*\}\}/g, '').replace(/(\d)[.,](\d{3})\b/g, '$1$2'));
  return m ? Number(m[0]) : null;
}

const NAO_ARTIGO = /^:?(?:file|image|ficheiro|imagem|arquivo|categoria|category):/i;
const primeiroArtigo = (texto) => {
  for (const [, titulo] of texto.matchAll(/\[\[([^\]|#]+)/g)) {
    if (NAO_ARTIGO.test(titulo)) continue;
    const limpo = titulo.replace(/_/g, ' ').trim();
    return limpo ? copiar(limpo[0].toUpperCase() + limpo.slice(1)) : null;
  }
  return null;
};

/** Artigo do clube a que um modelo como {{Futebol Flamengo}} leva. */
export const modeloDeClube = primeiroArtigo;

/**
 * Passagens da ficha. `alvo` é o título do artigo do time ou, em português, do modelo ("Predefinição:Futebol Flamengo").
 * @param {string} texto  wikitexto do artigo
 * @param {'en'|'pt'} wiki
 * @returns {{ alvo: string, ini: number, fim: number|null, jogos: number|null, emprestimo: boolean }[]}
 */
export function lerFicha(texto, wiki) {
  const { nome, campos } = FICHAS[wiki];
  const inicio = texto.search(nome);
  if (inicio < 0) return [];
  // A ficha vem no começo do artigo; 40 mil caracteres sobram, e limpar o artigo inteiro seria lento.
  const limpo = texto.slice(inicio, inicio + 40000).replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '');
  const p = parametros(limpo, nome);
  const passagens = [];
  for (const [anos, time, partidas] of campos) {
    for (let k = 1; k <= 60; k++) {
      const clube = p.get(`${time}${k}`);
      if (!clube || !p.get(`${anos}${k}`) || TIME_B.test(clube)) continue;
      const modelo = wiki === 'pt' ? /\{\{\s*(Futebol [^|{}]+)/i.exec(clube) : null;
      const alvo = primeiroArtigo(clube) ?? (modelo ? copiar(`Predefinição:F${modelo[1].trim().slice(1)}`) : null);
      if (!alvo) continue;
      for (const { ini, fim } of periodos(p.get(`${anos}${k}`))) passagens.push({ alvo, ini, fim, jogos: jogos(p.get(`${partidas}${k}`)), emprestimo: EMPRESTIMO.test(clube) });
    }
  }
  return passagens;
}

/**
 * Escolhe a fonte das passagens de um jogador e completa com as outras o que ela não traz (jogos e meses).
 * Brasileiros: a ficha em português, que soma os jogos por estaduais. Os demais: a ficha em inglês.
 */
export function unirPassagens({ en = [], pt = [], wikidata = [], brasileiro }) {
  const ordem = (brasileiro ? [pt, en, wikidata] : [en, pt, wikidata]);
  const principal = ordem.find((l) => l.length > 0) ?? [];
  const outras = ordem.filter((l) => l !== principal).flat();
  return principal.map((s) => {
    const mesmas = outras.filter((o) => o.time === s.time && o.ini !== null && Math.abs(o.ini - s.ini) <= 1);
    return {
      ...s,
      mesIni: s.mesIni ?? mesmas.find((o) => o.ini === s.ini && o.mesIni)?.mesIni ?? null,
      mesFim: s.mesFim ?? mesmas.find((o) => o.fim === s.fim && o.mesFim)?.mesFim ?? null,
      jogos: s.jogos ?? mesmas.find((o) => o.jogos !== null)?.jogos ?? null,
    };
  });
}
