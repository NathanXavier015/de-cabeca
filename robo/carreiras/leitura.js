// Fama no Brasil: quanto cada jogador é lido na Wikipédia em português quando em Brasília são 22h ou 23h. Em Portugal é
// madrugada, então sobra quase só o Brasil. Fonte: contagem por hora da Wikimedia (domínio público, CC0).

const PRIMEIRO_ANO = 2016;
// Mês, dia e hora UTC. Datas sem relação com o calendário do futebol, uma em cada terço do ano.
const NOITES = [['03', '09', '02'], ['07', '26', '01'], ['11', '12', '02']];
const DIAS_ATE_PUBLICAR = 3;
const RECENTES = 6;

/** Noites usadas até `hoje` ('AAAA-MM-DD'), como 'AAAAMMDD-HH'. */
export function noitesAte(hoje) {
  const limite = new Date(Date.parse(hoje) - DIAS_ATE_PUBLICAR * 86400000).toISOString().slice(0, 10);
  const noites = [];
  for (let ano = PRIMEIRO_ANO; ano <= Number(hoje.slice(0, 4)); ano++) {
    for (const [mes, dia, hora] of NOITES) if (`${ano}-${mes}-${dia}` <= limite) noites.push(`${ano}${mes}${dia}-${hora}`);
  }
  return noites;
}

export function enderecoDaNoite(noite) {
  const [ano, mes] = [noite.slice(0, 4), noite.slice(4, 6)];
  return `https://dumps.wikimedia.org/other/pageviews/${ano}/${ano}-${mes}/pageviews-${noite}0000.gz`;
}

function titulo(cru) {
  try {
    return decodeURIComponent(cru).replace(/_/g, ' ');
  } catch {
    return null;
  }
}

/** Linhas "pt.m Título leituras bytes" -> id -> leituras. `idPorTitulo` inclui os títulos antigos (redirecionamentos). */
export async function somarNoite(linhas, idPorTitulo) {
  const contagem = new Map();
  for await (const linha of linhas) {
    if (!linha.startsWith('pt ') && !linha.startsWith('pt.m ')) continue;
    const partes = linha.split(' ');
    const id = idPorTitulo.get(titulo(partes[1]));
    const n = Number(partes[2]);
    if (id && n > 0) contagem.set(id, (contagem.get(id) ?? 0) + n);
  }
  return contagem;
}

export const leituraVazia = () => ({ noites: [], jogadores: {} });

// Por jogador: [soma dos logaritmos, leituras das últimas 6 noites]. O logaritmo faz um pico isolado (notícia, morte) valer pouco.
export function acrescentar(leitura, noite, contagem) {
  if (leitura.noites.includes(noite)) return;
  leitura.noites.push(noite);
  for (const [id, valores] of Object.entries(leitura.jogadores)) {
    const n = contagem.get(id) ?? 0;
    valores[0] = Number((valores[0] + Math.log1p(n)).toFixed(3));
    valores.push(n);
    if (valores.length > RECENTES + 1) valores.splice(1, 1);
    if (!contagem.has(id)) continue;
    contagem.delete(id);
  }
  const zeros = Math.min(leitura.noites.length, RECENTES) - 1;
  for (const [id, n] of contagem) leitura.jogadores[id] = [Number(Math.log1p(n).toFixed(3)), ...Array(zeros).fill(0), n];
}

/** Ids do mais lido ao menos lido, em todas as noites e só nas últimas 6. */
export function ordenar(leitura) {
  const entradas = Object.entries(leitura.jogadores);
  const por = (nota) => entradas.map(([id, v]) => [id, nota(v)]).filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([id]) => id);
  return {
    geral: por((v) => v[0]),
    recente: por((v) => v.slice(1).reduce((s, n) => s + Math.log1p(n), 0)),
  };
}
