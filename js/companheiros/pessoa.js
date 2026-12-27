// Como um jogador e um time aparecem na tela: apelido, escudo e página na Wikipédia. Roda no navegador e no Node.
import { escapar } from '../comum/tela.js';

/** "Ronaldo (Fenômeno)". O detalhe só existe para quem divide o nome com outro jogador. */
export const nomeInteiro = (p) => (p.detalhe ? `${p.nome} (${p.detalhe})` : p.nome);

export const nomeEmHtml = (p) => `<b>${escapar(p.nome)}</b>${p.detalhe ? ` <small>${escapar(p.detalhe)}</small>` : ''}`;

/** O apelido pode ter mudado depois que o desafio foi publicado: vale o da lista de nomes. Quem não está nela fica como veio. */
export function comApelidos({ resposta, pistas, ...resto }, pessoa) {
  const trocar = ({ detalhe, ...p }) => {
    const hoje = pessoa(p.id);
    const vale = hoje ? hoje.detalhe : detalhe;
    return { ...p, ...(vale && { detalhe: vale }) };
  };
  return { ...resto, resposta: trocar(resposta), pistas: pistas.map(trocar) };
}

/** O Wikidata leva à página do jogador na primeira destas Wikipédias que tiver uma. */
export const enderecoNaWikipedia = (id) => `https://www.wikidata.org/wiki/Special:GoToLinkedPage/ptwiki,enwiki,eswiki,itwiki,frwiki,dewiki/${id}`;

/** O nome como link para a página dele. */
export const nomeComLink = (p) => `<a class="nome" href="${enderecoNaWikipedia(escapar(p.id))}" target="_blank" rel="noopener" title="Ver na Wikipédia"><b>${escapar(p.nome)}</b></a>${p.detalhe ? ` <small>${escapar(p.detalhe)}</small>` : ''}`;

/** Um W pequeno, para onde o nome já é um botão. */
export const linkDaWikipedia = (p) => `<a class="wiki" href="${enderecoNaWikipedia(escapar(p.id))}" target="_blank" rel="noopener" title="Ver na Wikipédia" aria-label="${escapar(nomeInteiro(p))} na Wikipédia, em outra aba"><span aria-hidden="true">W</span></a>`;

const NEUTRO = '<svg class="escudo neutro" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3.5h16v8.2c0 4.6-3.3 7.6-8 9.3-4.7-1.7-8-4.7-8-9.3z"/></svg>';

/**
 * Imagens dos times (robo/atualizar-escudos.js).
 * @param {string[]} ids  os times que têm imagem
 */
export function criarEscudos(ids, pasta = '../img/times/') {
  const com = new Set(ids);
  return {
    tem: (time) => com.has(time),
    endereco: (time) => (com.has(time) ? `${pasta}${time}.png` : null),
    /** @param {string} nome  vazio quando o nome já está escrito ao lado */
    imagem: (time, nome) => (com.has(time) ? `<img class="escudo" src="${pasta}${escapar(time)}.png" alt="${escapar(nome)}" width="40" height="40" loading="lazy" decoding="async">` : NEUTRO),
  };
}
