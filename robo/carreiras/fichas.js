// Lê a ficha de cada jogador na Wikipédia (dumps) e troca os títulos dos clubes por ids do Wikidata.
import { lerFicha, modeloDeClube } from './ficha.js';

// alvo -> { time, rotulo } dos times que o Wikidata conhece.
async function acharTimes(wiki, alvos, { wikidata, dump }) {
  const modelos = [...alvos].filter((a) => a.startsWith('Predefinição:'));
  const doModelo = modelos.length ? await dump.paginas(modelos, modeloDeClube) : new Map();
  const artigo = (alvo) => (doModelo.has(alvo) ? doModelo.get(alvo)?.alvo : alvo);
  const artigos = [...new Set([...alvos].map(artigo).filter((a) => a && !a.startsWith('Predefinição:')))];
  const diretos = await wikidata.porTitulos(wiki, artigos, { futebolistas: false });
  const atuais = await dump.resolver(artigos.filter((a) => !diretos.has(a)));
  const indiretos = await wikidata.porTitulos(wiki, [...atuais.values()], { futebolistas: false });
  return new Map([...alvos].map((alvo) => [alvo, { time: diretos.get(artigo(alvo)) ?? indiretos.get(atuais.get(artigo(alvo))), rotulo: doModelo.get(alvo)?.rotulo ?? null }]).filter(([, x]) => x.time));
}

// time -> o nome que mais fichas mostram; no empate, o mais curto.
function nomesUsuais(contagem) {
  return new Map([...contagem].map(([time, nomes]) => [time, [...nomes].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length || (a[0] < b[0] ? -1 : 1))[0][0]]));
}

/**
 * @param {Object} o  { wikidata, dumps: { pt, en }, universo: Map<id, { titulo }> }
 * @returns {Promise<{ fichas: Map<string, { en: Object[], pt: Object[], nome: string|null }>, nomes: Map<string, string> }>}
 *   fichas: passagens no formato de wikidata.passagens, mais `emprestimo`; `nome` é o nome de futebol da ficha em português.
 *   nomes: nome usual de cada time em português ("Dínamo de Kiev")
 */
export async function coletarFichas({ wikidata, dumps, universo, avisar = () => {} }) {
  const titulosEn = await wikidata.titulosEmIngles([...universo.keys()]);
  const contagem = new Map();
  const ler = async (wiki, titulos) => {
    const fichas = await dumps[wiki].paginas([...titulos.values()], (texto) => lerFicha(texto, wiki));
    const alvos = new Set([...fichas.values()].flatMap((f) => f.passagens).map((s) => s.alvo));
    const times = await acharTimes(wiki, alvos, { wikidata, dump: dumps[wiki] });
    avisar(`Fichas (${wiki}): ${fichas.size} artigos, ${times.size} de ${alvos.size} times reconhecidos`);
    const lidas = new Map();
    for (const [q, titulo] of titulos) {
      if (!fichas.has(titulo)) continue;
      const { nome, passagens } = fichas.get(titulo);
      const reconhecidas = passagens.filter((s) => times.has(s.alvo)).map((s) => ({ ...s, ...times.get(s.alvo), rotulo: s.rotulo ?? times.get(s.alvo).rotulo }));
      if (wiki === 'pt') for (const { time, rotulo } of reconhecidas) {
        if (!rotulo) continue;
        const nomes = contagem.get(time) ?? contagem.set(time, new Map()).get(time);
        nomes.set(rotulo, (nomes.get(rotulo) ?? 0) + 1);
      }
      lidas.set(q, { nome, passagens: reconhecidas.map(({ time, ini, fim, jogos, emprestimo }) => ({ time, ini, fim, mesIni: null, mesFim: null, jogos, emprestimo })) });
    }
    return lidas;
  };
  const en = await ler('en', titulosEn);
  const pt = await ler('pt', new Map([...universo].filter(([, u]) => u.titulo).map(([q, u]) => [q, u.titulo])));
  const fichas = new Map([...universo.keys()].filter((q) => en.has(q) || pt.has(q)).map((q) => [q, {
    en: en.get(q)?.passagens ?? [], pt: pt.get(q)?.passagens ?? [], nome: pt.get(q)?.nome ?? null,
  }]));
  return { fichas, nomes: nomesUsuais(contagem) };
}
