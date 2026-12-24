// Passagens do Wikidata (clube, anos, jogos) -> presença por temporada, no calendário do clube.
// A temporada leva o ano em que começa: no calendário europeu, 2003 é 2003/04.
//
// Pesos: 2 = temporada inteira; 1 = parte dela; 0,5 = pode ter sido essa ou a vizinha (ver js/comum/companheiros.js);
// 0 = quase certamente emprestado, só vale se a conferência o vir em campo.
// Medido contra as escalações reais: no ano em que o jogador troca de clube, ele atuou em 59% a 91% dos casos; no ano em
// que volta de um empréstimo, ou é emprestado e volta, em 16% a 43%; nos demais, em cerca de 90%.

export const JOGOS_MINIMOS = 10;
const IDADE_ATIVA = 36;
const IDADE_MAXIMA = 42;

// Países em que a temporada cabe num ano civil (ids do Wikidata).
const ANO_CIVIL = new Set([
  'Q155', 'Q414', 'Q77', 'Q739', 'Q298', 'Q419', 'Q736', 'Q733', 'Q750', 'Q717', 'Q96', // Américas do Sul e México
  'Q30', 'Q16', 'Q17', 'Q148', 'Q884', 'Q34', 'Q20', 'Q33', 'Q189', 'Q27', 'Q191', 'Q211', 'Q37', 'Q232', 'Q184', 'Q15180',
]);

export function calendarioDe({ pais, liga } = {}) {
  return liga ?? (ANO_CIVIL.has(pais) ? 'ano' : 'europa');
}

// Saída desconhecida: o clube seguinte; senão hoje, se a idade permite; senão só a primeira temporada.
function fimProvavel(s, outros, hoje, nascimento) {
  const seguinte = Math.min(...outros.filter((t) => t.ini > s.ini).map((t) => t.ini));
  if (Number.isFinite(seguinte)) return seguinte;
  const idade = nascimento === null || nascimento === undefined ? Infinity : hoje - nascimento;
  if (idade <= IDADE_ATIVA || (idade <= IDADE_MAXIMA && hoje - s.ini <= 8)) return hoje;
  return null;
}

// Temporadas da passagem sem olhar os outros clubes.
function temporadasDaPassagem(s, calendario) {
  const t = new Map();
  if (calendario === 'ano') {
    for (let a = s.ini; a <= s.fim; a++) t.set(a, 2);
    if (s.mesIni >= 4) t.set(s.ini, 1);
    if (s.mesFim !== null && s.mesFim <= 2 && s.fim > s.ini) t.delete(s.fim); // saiu antes de a temporada engrenar
    else if (s.mesFim !== null && s.mesFim <= 10) t.set(s.fim, 1);
    return t;
  }
  if (s.ini === s.fim) {
    if (s.mesIni === null) return new Map([[s.ini - 1, 0.5], [s.ini, 0.5]]);
    if (s.mesIni <= 5) t.set(s.ini - 1, 1);
    if (s.mesIni > 5 || s.mesFim >= 9) t.set(s.ini, 1);
    return t;
  }
  if (s.mesIni !== null && s.mesIni <= 5) t.set(s.ini - 1, 1);
  for (let a = s.ini; a < s.fim; a++) t.set(a, 2);
  if (s.mesFim >= 9) t.set(s.fim, 1);
  return t;
}

// Quanto o outro clube ocupa da temporada: 2 = toda, 1 = encosta nela, 0 = nada.
function ocupa(outro, temporada, calendario) {
  const { ini, fim } = outro;
  if (calendario === 'ano') return ini < temporada && temporada < fim ? 2 : ini <= temporada && temporada <= fim ? 1 : 0;
  if (ini <= temporada && fim > temporada) return 2;
  return ini === fim && (ini === temporada || ini === temporada + 1) ? 1 : 0;
}

/**
 * Presença de um jogador num clube.
 * @param {Object[]} passagens  todas as do jogador: { time, ini, fim, mesIni, mesFim, jogos, emprestimo? }
 * @param {string} time
 * @param {{ calendario: 'ano'|'europa', clubes: { has(id: string): boolean }, hoje: number, nascimento: number|null }} opcoes
 *   `clubes` = clubes adultos (sem seleções nem categorias de base)
 * @returns {Map<number, { peso: number, jogos: number|null, continua: boolean }>}
 *   `continua` = o contrato seguia na temporada seguinte (só então a ausência no elenco da ESPN prova alguma coisa)
 */
export function presencasDoClube(passagens, time, { calendario, clubes, hoje, nascimento }) {
  const crus = passagens.filter((s) => s.ini !== null);
  const outros = crus.filter((s) => s.time !== time && clubes.has(s.time)).map((s) => ({ ...s, fim: s.fim ?? s.ini + 1 }));
  const resultado = new Map();
  for (const crua of crus) {
    if (crua.time !== time || crua.jogos === 0) continue;
    const fim = crua.fim ?? fimProvavel(crua, outros, hoje, nascimento) ?? (calendario === 'ano' ? crua.ini : crua.ini + 1);
    if (fim < crua.ini) continue;
    const s = { ...crua, fim };
    // Clube que tirou o jogador daqui (começou depois, ou junto e acabou antes) e clube de onde ele veio no mesmo ano.
    const depois = outros.filter((t) => t.ini > s.ini || (t.ini === s.ini && (t.emprestimo || t.fim <= s.fim) && !(s.emprestimo && !t.emprestimo)));
    const antes = outros.filter((t) => t.ini < s.ini && t.fim === s.ini && t.fim < s.fim);
    for (const [temporada, inicial] of temporadasDaPassagem(s, calendario)) {
      const ocupada = Math.max(0, ...depois.map((t) => ocupa(t, temporada, calendario)));
      if (ocupada === 2) continue;
      const dividida = ocupada === 1 || (calendario === 'ano' && antes.some((t) => t.fim === temporada));
      // Dividida com outro clube: com o mês, ou numa passagem de um ano só, sabe-se que esteve lá; senão, é dúvida.
      // Depois do ano da chegada, só há dúvida se ele saiu nesse ano para ficar no outro clube.
      const emprestado = calendario === 'ano' && temporada > s.ini && depois.some((t) => ocupa(t, temporada, calendario) && !(t.ini === temporada && t.fim > temporada));
      const peso = !dividida || inicial < 2 ? inicial : s.ini === s.fim ? 1 : emprestado ? 0 : 0.5;
      const anterior = resultado.get(temporada);
      if (anterior && anterior.peso >= peso) continue;
      const ultima = calendario === 'ano' ? s.fim : s.fim - 1;
      resultado.set(temporada, { peso, jogos: crua.jogos, continua: temporada < ultima });
    }
  }
  return new Map([...resultado].sort((a, b) => a[0] - b[0]));
}

const MARCA = { 2: '', 1: '*', 0.5: '?' };

/** Map temporada -> peso, como texto: "2003-2007,2010*". */
export function escreverPresenca(mapa) {
  const faixas = [];
  for (const [ano, peso] of [...mapa].sort((a, b) => a[0] - b[0])) {
    const ultima = faixas.at(-1);
    if (ultima && ultima.peso === peso && ultima.ate === ano - 1) ultima.ate = ano;
    else faixas.push({ de: ano, ate: ano, peso });
  }
  return faixas.map((f) => `${f.de === f.ate ? f.de : `${f.de}-${f.ate}`}${MARCA[f.peso]}`).join(',');
}

const extremos = (lista) => [Math.min(...lista.map((s) => s.ini)), Math.max(...lista.map((s) => s.fim ?? Infinity))];

/**
 * Presença na seleção: "s1999-2013:Q47735". Os anos só valem com 10 jogos; '' quando não há nada a dizer.
 * `outrasFichas`: as passagens de cada ficha da Wikipédia. Quando elas discordam nos anos, uma costuma contar convocação sem
 * jogo ou partida de despedida; valem os anos em que concordam.
 */
export function presencaNaSelecao(passagens, time, { torneios = [], hoje, nascimento, outrasFichas = [] }) {
  const minhas = passagens.filter((s) => s.time === time && s.jogos !== 0);
  if (minhas.length === 0) return '';
  const comAnos = minhas.filter((s) => s.ini !== null).map((s) => ({ ...s, fim: s.fim ?? fimProvavel(s, [], hoje, nascimento) ?? s.ini }));
  const jogos = minhas.reduce((soma, s) => soma + (s.jogos ?? 0), 0);
  let anos = '';
  if (comAnos.length > 0 && jogos >= JOGOS_MINIMOS) {
    let [de, ate] = extremos(comAnos);
    for (const ficha of outrasFichas) {
      const la = ficha.filter((s) => s.time === time && s.ini !== null);
      if (la.length === 0) continue;
      const [ini, fim] = extremos(la);
      if (ini <= ate && fim >= de) [de, ate] = [Math.max(de, ini), Math.min(ate, fim)];
    }
    anos = `${de}-${ate}`;
  }
  if (!anos && torneios.length === 0) return '';
  return `s${anos}:${[...new Set(torneios)].sort().join(',')}`;
}
