// Dois jogadores com o mesmo nome: o que escrever ao lado para saber qual é. Apelido, sobrenome ou, em último caso, o país.
import { normalizar } from '../../js/comum/nomes.js';

const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'del', 'la', 'y', 'van', 'von']);
const PARENTESCO = new Set(['junior', 'jr', 'filho', 'neto', 'sobrinho', 'segundo']);

const palavras = (s) => s.split(/\s+/).filter(Boolean);
const limpar = (s) => s.replace(/\s*\([^)]*\)/g, '').replace(/["“”]/g, '').trim();

/** "Adriano Imperador" → "Imperador". Só quando as palavras do nome estão lá, inteiras. */
function resto(nome, outro) {
  const doNome = palavras(nome).map(normalizar);
  const sobra = [...palavras(outro)];
  for (const p of doNome) {
    const k = sobra.findIndex((x) => normalizar(x) === p);
    if (k < 0) return null;
    sobra.splice(k, 1);
  }
  while (PARTICULAS.has(normalizar(sobra[0] ?? ''))) sobra.shift();
  while (PARTICULAS.has(normalizar(sobra.at(-1) ?? ''))) sobra.pop();
  const uteis = sobra.filter((p) => !PARTICULAS.has(normalizar(p)) && !PARENTESCO.has(normalizar(p)));
  return uteis.length ? { texto: sobra.filter((p) => !PARENTESCO.has(normalizar(p))).join(' '), tamanho: uteis.length } : null;
}

/** "José Paulo Bezerra Maciel Júnior" → "José Maciel" */
function primeiroEUltimo(completo) {
  const uteis = palavras(completo).filter((p) => !PARTICULAS.has(normalizar(p)) && !PARENTESCO.has(normalizar(p)));
  return uteis.length > 2 ? `${uteis[0]} ${uteis.at(-1)}` : uteis.join(' ');
}

/** Do melhor ao pior jeito de dizer quem é. */
function opcoes({ nome, outros }) {
  const limpos = [...new Set(outros.map(limpar))].filter((o) => o && normalizar(o) !== normalizar(nome));
  const comNome = limpos.filter((o) => normalizar(o).startsWith(`${normalizar(nome)} `)).map((o) => resto(nome, o)).filter(Boolean).sort((a, b) => a.tamanho - b.tamanho);
  const completos = limpos.filter((o) => palavras(o).length > 1).sort((a, b) => palavras(b).length - palavras(a).length);
  const curtos = comNome.filter((r) => r.tamanho <= 2).map((r) => r.texto);
  const doMeio = palavras(nome).length > 1 ? completos.map((o) => resto(nome, o)?.texto).filter(Boolean) : [];
  return [...curtos, ...doMeio, ...completos.map(primeiroEUltimo), ...completos].filter((t) => normalizar(t) !== normalizar(nome));
}

/**
 * @param {{ id: string, nome: string, outros: string[], naPool: boolean }[]} gente
 * @param {{ aMao?: Map<string, string>, paises?: Map<string, string> }} [o]  aMao vale mais que tudo; paises, só quando não há outro nome
 * @returns {Map<string, string>}  só quem precisa. Quem é da pool só se distingue de outro da pool: "Hulk" é o famoso.
 */
export function montarComplementos(gente, { aMao = new Map(), paises = new Map() } = {}) {
  const grupos = new Map();
  for (const p of gente) (grupos.get(normalizar(p.nome)) ?? grupos.set(normalizar(p.nome), []).get(normalizar(p.nome))).push(p);
  const saida = new Map();
  for (const grupo of grupos.values()) {
    const daPool = grupo.filter((p) => p.naPool).length;
    const precisam = grupo.filter((p) => (p.naPool ? daPool : grupo.length) > 1);
    const listas = new Map(precisam.map((p) => [p.id, aMao.has(p.id) ? [aMao.get(p.id)] : [...opcoes(p), ...(paises.has(p.id) ? [paises.get(p.id)] : [])]]));
    // Cada um fica com a melhor opção que ninguém mais do grupo tem como primeira.
    const primeiras = [...listas.values()].map((l) => normalizar(l[0] ?? ''));
    for (const [id, lista] of listas) {
      const repetida = primeiras.filter((x) => x === normalizar(lista[0] ?? '')).length > 1;
      const escolhida = repetida ? lista.find((t) => !primeiras.includes(normalizar(t))) ?? lista[0] : lista[0];
      if (escolhida) saida.set(id, escolhida);
    }
  }
  return saida;
}
