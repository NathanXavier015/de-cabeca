// Quem uma página de prêmio da Wikipédia lista: os links de tabelas, listas e modelos, fora do texto corrido.

const TECNICO = /\b(manager|coach|t[ée]cnico|treinador)\b/i;
const NAO_ARTIGO = /^:?(file|image|category|template|ficheiro|imagem|arquivo|categoria|predefini[çc][ãa]o|wikt|wikipedia|wikip[ée]dia|[a-z]{2,3}):/i;

const tituloDeArtigo = (t) => {
  const limpo = t.split('#')[0].replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return limpo && !NAO_ARTIGO.test(limpo) ? limpo[0].toUpperCase() + limpo.slice(1) : null;
};

// {{sortname|Paul|Scholes}}, com terceiro parâmetro = artigo e dab= para o que vai entre parênteses.
function deSortname(corpo) {
  const partes = corpo.split('|').slice(1).map((p) => p.trim());
  const nomeados = Object.fromEntries(partes.filter((p) => /^\w+\s*=/.test(p)).map((p) => [p.split('=')[0].trim(), p.slice(p.indexOf('=') + 1).trim()]));
  const [nome = '', sobrenome = '', artigo = ''] = partes.filter((p) => !/^\w+\s*=/.test(p));
  if (nomeados.nolink) return null;
  const base = nomeados.link || artigo || `${nome} ${sobrenome}`.trim();
  return nomeados.dab ? `${base} (${nomeados.dab})` : base;
}

export function redirecionamentoDe(texto) {
  const m = /^\s*#\s*redir\w*\s*:?\s*\[\[([^\]|]+)/i.exec(texto);
  if (!m) return null;
  // Os modelos de clube ("Predefinição:Futebol Vasco da Gama") também redirecionam uns para os outros.
  const modelo = /^\s*(?:predefinição|template)\s*:\s*([^#]+)/i.exec(m[1]);
  if (!modelo) return tituloDeArtigo(m[1]);
  const nome = modelo[1].replace(/_/g, ' ').trim();
  return `Predefinição:${nome[0].toUpperCase()}${nome.slice(1)}`;
}

/**
 * Títulos dos artigos listados na página, na ordem e sem repetir.
 * @param {string} texto  wikitexto
 * @param {{ secoes?: RegExp, ignorar?: RegExp, obrigatoria?: boolean, corrido?: boolean }} opcoes  `secoes`: só essas seções (e subseções);
 *   `ignorar`: pula essas; `obrigatoria`: erro se nenhuma seção pedida existir; `corrido`: a página lista os premiados em frases
 */
export function linksPremiados(texto, { secoes = null, ignorar = null, obrigatoria = false, corrido = false } = {}) {
  const limpo = texto.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '');
  const titulos = new Set();
  let nivelDentro = secoes ? Infinity : 0; // nível da seção pedida em que estamos (Infinity = fora)
  let nivelPulado = Infinity;
  let achou = false;
  for (const linha of limpo.split('\n')) {
    const cabecalho = /^\s*(={2,6})\s*(.+?)\s*\1\s*$/.exec(linha);
    if (cabecalho) {
      const nivel = cabecalho[1].length;
      if (secoes && nivel <= nivelDentro) nivelDentro = Infinity;
      if (secoes && nivelDentro === Infinity && secoes.test(cabecalho[2])) {
        nivelDentro = nivel;
        achou = true;
      }
      if (nivel <= nivelPulado) nivelPulado = Infinity;
      if (nivelPulado === Infinity && (TECNICO.test(cabecalho[2]) || ignorar?.test(cabecalho[2]))) nivelPulado = nivel;
      continue;
    }
    if (nivelDentro === Infinity || nivelPulado !== Infinity) continue;
    if ((!corrido && !/^\s*([|!*#:;]|\{\{)/.test(linha)) || TECNICO.test(linha.replace(/\[\[[^\]]*\]\]/g, ''))) continue;
    for (const m of linha.matchAll(/\{\{\s*(sort ?name\s*\|[^{}]*)\}\}|\[\[([^[\]|]+)/gi)) {
      const titulo = tituloDeArtigo((m[1] ? deSortname(m[1]) : m[2]) ?? '');
      if (titulo) titulos.add(titulo);
    }
  }
  if (obrigatoria && !achou) throw new Error(`seção não encontrada: ${secoes}`);
  return [...titulos];
}
