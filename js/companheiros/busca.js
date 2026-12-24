// Busca de jogador por nome, para a lista de sugestões. Roda no navegador e no Node.
import { normalizar } from '../comum/nomes.js';

const junto = (normal) => normal.replace(/ /g, '');
// Também sem espaços: "ngolo" acha N'Golo.
const palheiro = (normal) => ` ${normal} ${junto(normal)}`;

/** @param {[string, string, number, string[], string|null][]} jogadores  nomes.json: id, nome, nascimento, outros nomes, apelido ou sobrenome; por fama */
export function criarBusca(jogadores) {
  const lista = jogadores.map(([id, nome, nasc, outros, detalhe]) => {
    const principal = normalizar(nome);
    const demais = [...outros, ...(detalhe ? [detalhe, `${nome} ${detalhe}`] : [])].map(normalizar);
    return { pessoa: { id, nome, nasc, ...(detalhe && { detalhe }) }, principal: palheiro(principal), demais: demais.map(palheiro), inteiros: new Set([principal, ...demais].map(junto)) };
  });
  const porId = new Map(lista.map((j) => [j.pessoa.id, j.pessoa]));

  function achar(normal) {
    const comeco = ` ${normal}`;
    const grupos = [[], [], []];
    for (const j of lista) {
      if (j.principal.startsWith(comeco)) grupos[0].push(j);
      else if (j.principal.includes(comeco)) grupos[1].push(j);
      else if (j.demais.some((d) => d.includes(comeco))) grupos[2].push(j);
    }
    return grupos.flat();
  }

  return {
    pessoa: (id) => porId.get(id) ?? null,
    sugerir(texto, limite = 8) {
      const normal = normalizar(texto);
      return normal ? achar(normal).slice(0, limite).map((j) => j.pessoa) : [];
    },
    /** Quem a pessoa quis dizer ao apertar Enter sem escolher na lista. */
    resolver(texto) {
      const normal = normalizar(texto);
      if (!normal) return { tipo: 'vazio', id: null };
      const exatos = lista.filter((j) => j.inteiros.has(junto(normal)));
      const achados = exatos.length ? exatos : achar(normal);
      // "messi" também é o começo de Messias: a palavra inteira desempata.
      const inteira = achados.filter((j) => [j.principal, ...j.demais].some((p) => `${p} `.includes(` ${normal} `)));
      const servem = inteira.length ? inteira : achados;
      if (servem.length === 1) return { tipo: 'ok', id: servem[0].pessoa.id };
      return { tipo: servem.length ? 'ambiguo' : 'nenhum', id: null };
    },
  };
}
