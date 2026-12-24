// De quem é cada foto do Wikimedia Commons e com que licença. Os dados vêm da cópia pública do QLever (Universidade de
// Freiburg), feita para consultas grandes: a API do Commons limita robôs a poucos pedidos por minuto.
import { criarWikidata } from '../carreiras/wikidata.js';

const ENDERECO = 'https://qlever.dev/api/wikimedia-commons';
const LOTE = 4000;
const ARQUIVO = 'http://commons.wikimedia.org/wiki/Special:FilePath/';
const PREFIXOS = `PREFIX schema: <http://schema.org/> PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/>`;

// Da preferida para a última: com mais de uma, o site cita a primeira.
const LICENCAS = new Map(Object.entries({
  Q6938433: 'CC0', Q98592850: 'Domínio público', Q19652: 'Domínio público',
  Q20007257: 'CC BY 4.0', Q18199165: 'CC BY-SA 4.0', Q14947546: 'CC BY 3.0', Q14946043: 'CC BY-SA 3.0',
  Q75770766: 'CC BY 3.0 BR', Q98755369: 'CC BY-SA 3.0 BR', Q42716613: 'CC BY-SA 3.0 DE', Q18195572: 'CC BY-SA 3.0 NL', Q80837139: 'CC BY-SA 3.0 AT',
  Q18810333: 'CC BY 2.5', Q19113751: 'CC BY-SA 2.5', Q75501683: 'CC BY 2.5 BR', Q99240437: 'CC BY-SA 2.5 ES',
  Q19125117: 'CC BY 2.0', Q19068220: 'CC BY-SA 2.0', Q77143083: 'CC BY-SA 2.0 DE', Q30942811: 'CC BY 1.0', Q47001652: 'CC BY-SA 1.0',
  Q152332: 'FAL', Q50829104: 'GFDL', Q26921686: 'GFDL', Q22169: 'GFDL', Q27019786: 'GFDL',
}));
const ORDEM = [...LICENCAS.keys()];
const AUTOR_MAXIMO = 80;

// O Wikidata também escreve ! ' ( ) * em código, o que o encodeURIComponent não faz.
export const enderecoDoArquivo = (nome) => ARQUIVO + encodeURIComponent(nome.replace(/_/g, ' ')).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
export const nomeDoArquivo = (endereco) => decodeURIComponent(endereco.slice(endereco.indexOf('FilePath/') + 9)).replace(/_/g, ' ');

function limparAutor(texto) {
  const autor = texto.replace(/\s+/g, ' ').trim();
  return autor && !/^(unknown|desconhecido|anonymous)/i.test(autor) ? autor.slice(0, AUTOR_MAXIMO) : null;
}

export function criarCommons(opcoes = {}) {
  const { consultar } = criarWikidata({ ...opcoes, endereco: ENDERECO, servico: 'Dados do Commons' });
  return {
    /** @param {string[]} enderecos  @returns {Promise<Map<string, Object>>} endereço -> { arquivo, largura, altura, tipo, autor, licenca } */
    async dados(enderecos) {
      const lista = [...new Set(enderecos)];
      const m = new Map();
      for (let i = 0; i < lista.length; i += LOTE) {
        const quais = `VALUES ?u { ${lista.slice(i, i + LOTE).map((u) => `<${u}>`).join(' ')} } ?m schema:url ?u .`;
        const [medidas, licencas, autores] = await Promise.all([
          consultar('medidas', `${PREFIXOS} SELECT ?u ?l ?a ?t WHERE { ${quais} ?m schema:width ?l ; schema:height ?a ; schema:encodingFormat ?t }`),
          consultar('licenças', `${PREFIXOS} SELECT ?u ?a WHERE { ${quais} { ?m wdt:P275 ?a } UNION { ?m wdt:P6216 ?a . FILTER(?a = wd:Q19652) } }`),
          consultar('autores', `${PREFIXOS} SELECT ?u ?a WHERE { ${quais} ?m p:P170 ?s . ?s pq:P2093 ?a }`),
        ]);
        for (const { u, l, a, t } of medidas) m.set(u.value, { arquivo: nomeDoArquivo(u.value), largura: Number(l.value), altura: Number(a.value), tipo: t.value, autor: null, licenca: null });
        const melhor = new Map();
        for (const { u, a } of licencas) {
          const k = ORDEM.indexOf(a.value.split('/').pop());
          if (k >= 0 && k < (melhor.get(u.value) ?? Infinity)) melhor.set(u.value, k);
        }
        for (const [u, k] of melhor) if (m.has(u)) m.get(u).licenca = LICENCAS.get(ORDEM[k]);
        // Em ordem, para o resultado ser o mesmo a cada vez.
        for (const { u, a } of autores.sort((x, y) => (x.a.value < y.a.value ? -1 : 1))) if (m.has(u.value)) m.get(u.value).autor ??= limparAutor(a.value);
      }
      return m;
    },
  };
}
