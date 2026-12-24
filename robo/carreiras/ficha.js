// A ficha lateral do jogador na Wikipédia: clubes, anos e jogos. É a fonte principal das passagens, porque o Wikidata tem
// buracos (em 2026, Bruno Henrique aparecia sem o Flamengo, e Pedro, sem datas).
import { copiar } from './dump.js';
import { JOGOS_MINIMOS } from './presenca.js';

// Campos numerados ("ano1", "clube1", "jogos1") e, nas fichas antigas em português, listas separadas por <br>.
const FICHAS = {
  en: {
    modelo: /\{\{\s*infobox (?:football|soccer)[^|}\n]*/i,
    nome: 'name',
    numerados: [['years', 'clubs', 'caps'], ['nationalyears', 'nationalteam', 'nationalcaps']],
    listas: [],
  },
  pt: {
    modelo: /\{\{\s*info\/(?:futebol|treinador)[^|}\n]*/i,
    nome: 'nome',
    numerados: [['ano', 'clube', 'jogos'], ['seleção-ano', 'seleção', 'seleção-jogos']],
    listas: [['ano', 'clubes', 'jogos(golos)'], ['anoselecao', 'selecaonacional', 'partidasselecao']],
  },
};
const EMPRESTIMO = /→|\{\{\s*(?:seta|emp) fut|\((?:on )?loan|\(emp/i;
const TIME_B = /(?:\]\]|\}\})\s*(?:<small>\s*|\{\{pequeno\|)?\(?(?:B|C|II|III|reserves?|youth|juvenil|feminino|(?:U|sub)-?\s?\d+)\b/i;

// Parâmetros da ficha: corta em "|" só fora de links e de modelos internos.
function parametros(texto, modelo) {
  const inicio = modelo.exec(texto);
  const p = new Map();
  if (!inicio) return p;
  let i = inicio.index + inicio[0].length;
  let fundo = 0;
  let atual = '';
  const guardar = () => {
    const igual = atual.indexOf('=');
    if (igual > 0) p.set(atual.slice(0, igual).trim().toLowerCase().replace(/_/g, ''), // national_team1 = nationalteam1
      atual.slice(igual + 1).trim());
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
const textoPuro = (s) => s.replace(/\{\{[^{}|]*\|([^{}|]*)\}\}/g, '$1').replace(/<[^>]*>/g, ' ').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}|\{\{[^{}]*\}\}/g, '').replace(/\s+/g, ' ').trim();

// Primeiro link para um artigo: { alvo: título, rotulo: texto que a página mostra }.
function primeiroLink(texto) {
  for (const [, titulo, mostrado] of texto.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?/g)) {
    if (NAO_ARTIGO.test(titulo)) continue;
    const limpo = titulo.replace(/_/g, ' ').trim();
    if (!limpo) return null;
    const visivel = textoPuro((mostrado ?? '').replace(/\{\{\{[^{}|]*\|([^{}]*)\}\}\}/g, '$1'));
    const rotulo = /\p{L}/u.test(visivel) ? visivel : limpo.replace(/\s*\([^)]*\)$/, '');
    return { alvo: copiar(limpo[0].toUpperCase() + limpo.slice(1)), rotulo: copiar(rotulo) };
  }
  return null;
}

/** Artigo e nome curto do clube a que um modelo como {{Futebol Flamengo}} leva: { alvo, rotulo } ou null. */
export const modeloDeClube = primeiroLink;

const SELECAO_DE_BASE = /ol[ií]mpic|olympic|\bsub[- ]?\d+|under[- ]?\d+|\bU-?\d\d\b/i;

const separar = (lista) => (lista ?? '').replace(/(?:\s*<br\s*\/?>\s*)+$/i, '').split(/<br\s*\/?>/i);

function* linhasDaFicha(p, { numerados, listas }) {
  for (const [anos, time, partidas] of numerados) {
    const selecao = /^(?:national|sele)/.test(time);
    for (let k = 1; k <= 60; k++) if (p.get(`${time}${k}`)) yield { selecao, anos: p.get(`${anos}${k}`), clube: p.get(`${time}${k}`), partidas: p.get(`${partidas}${k}`) };
  }
  for (const [anos, time, partidas] of listas) {
    const [a, t, j] = [separar(p.get(anos)), separar(p.get(time)), separar(p.get(partidas))];
    if (a.length !== t.length) continue; // não dá para saber que ano é de que clube
    for (let k = 0; k < t.length; k++) yield { selecao: time === 'selecaonacional', anos: a[k], clube: t[k], partidas: j.length === t.length ? j[k] : undefined };
  }
}

/**
 * Nome de futebol e passagens da ficha. `alvo` é o título do artigo do time ou, em português, o do modelo
 * ("Predefinição:Futebol Flamengo"); `rotulo`, o nome que a ficha mostra para ele (null no caso do modelo).
 * @param {string} texto  wikitexto do artigo
 * @param {'en'|'pt'} wiki
 * @returns {{ nome: string|null, passagens: { alvo: string, rotulo: string|null, ini: number, fim: number|null, jogos: number|null, emprestimo: boolean }[] }}
 */
export function lerFicha(texto, wiki) {
  const ficha = FICHAS[wiki];
  const inicio = texto.search(ficha.modelo);
  if (inicio < 0) return { nome: null, passagens: [] };
  // A ficha vem no começo do artigo; 40 mil caracteres sobram, e limpar o artigo inteiro seria lento.
  const limpo = texto.slice(inicio, inicio + 40000).replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '');
  const p = parametros(limpo, ficha.modelo);
  const passagens = [];
  for (const { selecao, anos, clube, partidas } of linhasDaFicha(p, ficha)) {
    if (!anos || TIME_B.test(clube) || (selecao && SELECAO_DE_BASE.test(clube))) continue;
    // {{Futebol Santos}} ou, para seleções, {{BRAf|sb}}
    const modelo = wiki === 'pt' ? (selecao ? /\{\{\s*([A-Z]{3}f)(?=\s*[|}])/ : /\{\{\s*(Futebol [^|{}]+)/i).exec(clube) : null;
    const time = primeiroLink(clube) ?? (modelo ? { alvo: copiar(`Predefinição:${modelo[1][0].toUpperCase()}${modelo[1].trim().slice(1)}`), rotulo: null } : null);
    if (!time) continue;
    for (const { ini, fim } of periodos(anos)) passagens.push({ ...time, ini, fim, jogos: jogos(partidas), emprestimo: EMPRESTIMO.test(clube) });
  }
  const nome = textoPuro(p.get(ficha.nome) ?? '');
  return { nome: nome ? copiar(nome) : null, passagens };
}

/**
 * Escolhe a fonte das passagens de um jogador e completa com as outras o que ela não traz (jogos e meses).
 * Brasileiros: a ficha em português, que soma os jogos por estaduais. Os demais: a ficha em inglês.
 * Time que só a outra ficha traz também entra, se houver jogos suficientes (às vezes falta a seleção em uma delas).
 */
export function unirPassagens({ en = [], pt = [], wikidata = [], brasileiro }) {
  const ordem = (brasileiro ? [pt, en, wikidata] : [en, pt, wikidata]);
  const principal = ordem.find((l) => l.length > 0) ?? [];
  const outras = ordem.filter((l) => l !== principal).flat();
  const temNaPrincipal = new Set(principal.map((s) => s.time));
  const soNaOutraFicha = (principal === pt ? en : principal === en ? pt : []).filter((s) => !temNaPrincipal.has(s.time) && s.jogos >= JOGOS_MINIMOS);
  return [...principal, ...soNaOutraFicha].map((s) => {
    const mesmas = outras.filter((o) => o.time === s.time && o.ini !== null && Math.abs(o.ini - s.ini) <= 1);
    return {
      ...s,
      mesIni: s.mesIni ?? mesmas.find((o) => o.ini === s.ini && o.mesIni)?.mesIni ?? null,
      mesFim: s.mesFim ?? mesmas.find((o) => o.fim === s.fim && o.mesFim)?.mesFim ?? null,
      jogos: s.jogos ?? mesmas.find((o) => o.jogos !== null)?.jogos ?? null,
    };
  });
}
