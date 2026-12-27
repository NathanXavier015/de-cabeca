// Fotos dos jogadores, direto do Wikimedia Commons (robo/atualizar-fotos.js escolhe). Roda no navegador e no Node.
import { normalizar } from '../comum/nomes.js';
import { escapar } from '../comum/tela.js';
import { nomeInteiro } from './pessoa.js';

const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/';
const DESCANSO_MS = 30_000;

// "97Zico_2012.jpg|300": pasta no Commons, nome do arquivo e, só quando é pequena, a largura.
function lerCodigo(codigo) {
  const [inicio, largura] = codigo.split('|');
  return { pasta: `${inicio[0]}/${inicio.slice(0, 2)}/`, nome: inicio.slice(2), largura: largura ? Number(largura) : Infinity };
}

/** @param {120|250|330|500} largura  o Commons só entrega larguras de uma lista fixa */
export function enderecoDaFoto(codigo, largura) {
  const f = lerCodigo(codigo);
  const nome = encodeURIComponent(f.nome);
  return f.largura <= largura ? `${COMMONS}${f.pasta}${nome}` : `${COMMONS}thumb/${f.pasta}${nome}/${largura}px-${nome}`;
}

/** Onde estão o autor, a licença e a foto original. */
export const paginaDaFoto = (codigo) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(lerCodigo(codigo).nome)}`;

/** Em qual arquivo de creditos/ está o jogador: os dois últimos sinais do id. */
export const pastaDoCredito = (id) => id.slice(-2).replace('Q', '0').padStart(2, '0');

/** @returns {{ nome: string, href: string|null }|null} */
export function licencaDaFoto(nome) {
  if (!nome) return null;
  if (nome === 'CC0') return { nome, href: 'https://creativecommons.org/publicdomain/zero/1.0/' };
  const cc = /^CC (BY(?:-SA)?) (\d\.\d)(?: ([A-Z]{2}))?$/.exec(nome);
  return { nome, href: cc ? `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/${cc[3] ? `${cc[3].toLowerCase()}/` : ''}` : null };
}

/** O nome do arquivo cita o misterioso ("Messi and Suárez.jpg")? Então os dois devem estar na foto. */
export function entregaAResposta(codigo, resposta, pessoa) {
  const palavras = (s) => normalizar(s.replace(/[_.\d-]+/g, ' ')).split(' ').filter(Boolean);
  const [noArquivo, dela] = [new Set(palavras(lerCodigo(codigo).nome)), new Set(palavras(pessoa.nome))];
  return palavras(resposta.nome).some((p) => p.length > 2 && !dela.has(p) && noArquivo.has(p));
}

/** @param {{ [id: string]: string }} porId  fotos.json; quem está fora dele traz a própria em `foto` (arquivos dos times) */
export function criarFotos(porId, agora = Date.now) {
  const falhas = new Map(); // endereço -> quando falhou. O Commons limita os pedidos: insistir só piora
  const emDescanso = (endereco) => agora() - (falhas.get(endereco) ?? -Infinity) < DESCANSO_MS;
  const codigoDe = (p) => porId[p.id] ?? p.foto ?? null;
  /** null: não tem foto, ou ela falhou agora há pouco. */
  const endereco = (p, largura) => {
    const codigo = codigoDe(p);
    const url = codigo && enderecoDaFoto(codigo, largura);
    return url && !emDescanso(url) ? url : null;
  };
  return {
    endereco,
    codigo: codigoDe,
    tem: (p) => codigoDe(p) !== null,
    naoAbriu: (endereco) => { falhas.set(endereco, agora()); },
    /**
     * Quadro com a foto; sem foto, uma silhueta.
     * @param {{ largura?: 120|250|330, amplia?: boolean, esconder?: boolean, adiar?: boolean, longa?: boolean }} o
     *   amplia: vira botão que abre a foto grande com o crédito; adiar: deixa o endereço em data-src, para carregar depois;
     *   longa: está numa lista longa, só carrega quando aparece na tela
     */
    quadro(p, { largura = 120, amplia = false, esconder = false, adiar = false, longa = false } = {}) {
      const url = esconder ? null : endereco(p, largura);
      if (!url) return '<span class="foto" aria-hidden="true"></span>';
      const img = `<img ${adiar ? 'data-src' : 'src'}="${escapar(url)}" alt=""${longa ? ' loading="lazy"' : ''}>`;
      if (!amplia) return `<span class="foto" aria-hidden="true">${img}</span>`;
      const nome = escapar(nomeInteiro(p));
      return `<button type="button" class="foto" data-foto="${escapar(codigoDe(p))}" data-id="${escapar(p.id)}" data-nome="${nome}" aria-label="Ampliar a foto de ${nome}">${img}</button>`;
    },
  };
}
