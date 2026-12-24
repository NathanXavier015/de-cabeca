// Lê a ficha de cada jogador na Wikipédia (dumps) e troca os títulos dos clubes por ids do Wikidata.
import { lerFicha, modeloDeClube } from './ficha.js';

async function idsDosTimes(wiki, alvos, { wikidata, dump }) {
  const modelos = [...alvos].filter((a) => a.startsWith('Predefinição:'));
  const artigoDoModelo = modelos.length ? await dump.paginas(modelos, modeloDeClube) : new Map();
  const artigo = (alvo) => (artigoDoModelo.has(alvo) ? artigoDoModelo.get(alvo) : alvo);
  const artigos = [...new Set([...alvos].map(artigo).filter((a) => a && !a.startsWith('Predefinição:')))];
  const diretos = await wikidata.porTitulos(wiki, artigos, { futebolistas: false });
  const atuais = await dump.resolver(artigos.filter((a) => !diretos.has(a)));
  const indiretos = await wikidata.porTitulos(wiki, [...atuais.values()], { futebolistas: false });
  return new Map([...alvos].map((alvo) => [alvo, diretos.get(artigo(alvo)) ?? indiretos.get(atuais.get(artigo(alvo)))]).filter(([, q]) => q));
}

/**
 * @param {Object} o  { wikidata, dumps: { pt, en }, universo: Map<id, { titulo }> }
 * @returns {Promise<Map<string, { en: Object[], pt: Object[], nome: string|null }>>}  passagens no formato de wikidata.passagens,
 *   mais `emprestimo`; `nome` é o nome de futebol da ficha em português
 */
export async function coletarFichas({ wikidata, dumps, universo, avisar = () => {} }) {
  const titulosEn = await wikidata.titulosEmIngles([...universo.keys()]);
  const ler = async (wiki, titulos) => {
    const fichas = await dumps[wiki].paginas([...titulos.values()], (texto) => lerFicha(texto, wiki));
    const alvos = new Set([...fichas.values()].flatMap((f) => f.passagens).map((s) => s.alvo));
    const times = await idsDosTimes(wiki, alvos, { wikidata, dump: dumps[wiki] });
    avisar(`Fichas (${wiki}): ${fichas.size} artigos, ${times.size} de ${alvos.size} times reconhecidos`);
    return new Map([...titulos].filter(([, titulo]) => fichas.has(titulo)).map(([q, titulo]) => {
      const { nome, passagens } = fichas.get(titulo);
      return [q, { nome, passagens: passagens.filter((s) => times.has(s.alvo))
        .map((s) => ({ time: times.get(s.alvo), ini: s.ini, fim: s.fim, mesIni: null, mesFim: null, jogos: s.jogos, emprestimo: s.emprestimo })) }];
    }));
  };
  const en = await ler('en', titulosEn);
  const pt = await ler('pt', new Map([...universo].filter(([, u]) => u.titulo).map(([q, u]) => [q, u.titulo])));
  return new Map([...universo.keys()].filter((q) => en.has(q) || pt.has(q)).map((q) => [q, {
    en: en.get(q)?.passagens ?? [], pt: pt.get(q)?.passagens ?? [], nome: pt.get(q)?.nome ?? null,
  }]));
}
