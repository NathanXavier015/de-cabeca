// De onde vem a imagem de cada time: dados/carreiras/escudos.csv (escrito à mão) ou o código do time na ESPN.
const CABECALHO = 'time;fonte;valor;nome';
const FONTES = new Set(['espn', 'commons', 'nenhum']);
const LADO = 96; // aparece com até 44 px, e as telas de celular pedem o dobro

/** @returns {Map<string, { fonte: 'espn'|'commons'|'nenhum', valor: string }>} */
export function lerFontes(texto) {
  const fontes = new Map();
  texto.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((bruta, k) => {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#') || linha === CABECALHO) return;
    const [time, fonte, valor = ''] = linha.split(';').map((p) => p.trim());
    if (!time || !FONTES.has(fonte) || (fonte !== 'nenhum' && !valor)) throw new Error(`escudos.csv, linha ${k + 1} inválida: ${linha}`);
    fontes.set(time, { fonte, valor });
  });
  return fontes;
}

/** Seleção sem linha na lista fica sem imagem: na ESPN o código dela não leva à bandeira. */
export function enderecoDoEscudo(id, time, fontes) {
  const { fonte, valor } = fontes.get(id) ?? (time.espn && !time.selecao ? { fonte: 'espn', valor: time.espn } : { fonte: 'nenhum' });
  if (fonte === 'espn') return `https://a.espncdn.com/combiner/i?img=/i/teamlogos/soccer/500/${valor}.png&w=${LADO}&h=${LADO}`;
  // O Commons só entrega larguras de uma lista fixa; 120 é a primeira que serve.
  if (fonte === 'commons') return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(valor)}?width=120`;
  return null;
}
