// O código de um mix criado: a receita inteira em números. Quem abre o link monta o mix com os escudos do site:
// ninguém consegue pôr texto ou imagem própria nele por aqui. Roda no navegador e no Node.
//
// São dois códigos com o mesmo formato: o de jogar, que vai para os amigos, e o de continuar, com que a pessoa guarda a montagem no meio.
// O número da frente é outro, para o link de jogar não abrir a montagem: ela mostra os times.
//
// Um código publicado abre a mesma receita para sempre: este formato, areas.js e os mapas de áreas não mudam. Outro formato pede outro número.
import { abrir, acharCodigo as acharAte, fechar, lerNumeros, porNumero } from '../comum/codigo.js';
import { abrirAreas, resumirAreas } from './areas.js';
import { LIMITES, MAXIMO_DE_PECAS, MAXIMO_DE_TIMES, MINIMO_DE_TIMES, timesDa } from './criacao.js';

const [JOGAR, CONTINUAR] = [1, 2]; // o número da frente
const MAIOR_CODIGO = 3000;
const MAIOR_MONTAGEM = 40000; // a de continuar não pode se perder: vale até a mais recortada
const VERSOES_DO_ESCUDO = 4;
const [MENOR_POSICAO, MAIOR_POSICAO] = LIMITES.posicao;
const [MENOR_TAMANHO, MAIOR_TAMANHO] = LIMITES.tamanho;
const POSICOES = MAIOR_POSICAO - MENOR_POSICAO + 1;
const TAMANHOS = MAIOR_TAMANHO - MENOR_TAMANHO + 1;
const GIROS = 360 / LIMITES.passoDoGiro;

/** O código dentro do link ou da mensagem que a pessoa colou, ou null. */
export const acharCodigo = (texto) => acharAte(texto, MAIOR_CODIGO);

const doEscudo = (escudo) => { const [q, v = 1] = escudo.slice(1).split('-').map(Number); return q * VERSOES_DO_ESCUDO + v - 1; };
const escudoDe = (n) => `Q${Math.floor(n / VERSOES_DO_ESCUDO)}${n % VERSOES_DO_ESCUDO ? `-${(n % VERSOES_DO_ESCUDO) + 1}` : ''}`;

function escrever(tipo, { base, apagadas, pecas }, areasDe) {
  const bytes = [tipo];
  const por = (n) => porNumero(bytes, n);
  const porAreas = (escudo, lista) => {
    const pares = resumirAreas(areasDe(escudo), lista);
    por(pares.length);
    pares.forEach(([k, dentro]) => por(k * 2 + Number(dentro)));
  };
  const escudos = [...new Set([base, ...pecas.map((p) => p.escudo)])];
  por(escudos.length);
  escudos.forEach((escudo) => por(doEscudo(escudo)));
  por(apagadas.length);
  apagadas.forEach((lista) => porAreas(base, lista));
  por(pecas.length);
  pecas.forEach((peca, i) => {
    const { escudo, areas, x, y, tamanho, giro, espelho } = peca;
    // Um par simétrico ou uma letra repetida não escreve o recorte de novo.
    const anterior = pecas.slice(0, i).findLast((p) => p.escudo === escudo);
    const igual = String(anterior?.areas) === String(areas);
    por(escudos.indexOf(escudo) * 4 + Number(espelho) * 2 + Number(igual));
    por((((giro / LIMITES.passoDoGiro) * POSICOES + x - MENOR_POSICAO) * POSICOES + y - MENOR_POSICAO) * TAMANHOS + tamanho - MENOR_TAMANHO);
    if (!igual) porAreas(escudo, areas);
  });
  return fechar(bytes);
}
/** O código de jogar. @param {Object} receita  criacao.js  @param {(escudo: string) => import('./areas.js').Areas} areasDe */
export const escreverCodigo = (receita, areasDe) => escrever(JOGAR, receita, areasDe);
/** O código de continuar: vale também para um mix que ainda não dá para mandar. */
export const escreverMontagem = (receita, areasDe) => escrever(CONTINUAR, receita, areasDe);

function ler(tipo, codigo) {
  const bytes = codigo && abrir(codigo);
  const numeros = bytes?.[0] === tipo ? lerNumeros(bytes.slice(1)) : null;
  if (!numeros) return null;
  let i = 0;
  let inteiro = true;
  const proximo = (maximo = Infinity) => {
    const n = numeros[i++];
    if (!(n <= maximo)) inteiro = false; // também quando os números acabaram
    return inteiro ? n : 0;
  };
  const lista = (maximo, item) => Array.from({ length: proximo(maximo) }, item);
  const lerPares = () => lista(255, () => { const n = proximo(511); return [n >> 1, n % 2 === 1]; });

  const escudos = lista(MAXIMO_DE_TIMES * VERSOES_DO_ESCUDO, () => escudoDe(proximo()));
  const apagadas = lista(255, lerPares);
  const pecas = [];
  for (const quantas = proximo(MAXIMO_DE_PECAS); pecas.length < quantas && inteiro;) {
    const cabeca = proximo();
    let lugar = proximo(GIROS * POSICOES * POSICOES * TAMANHOS - 1);
    const tirar = (n) => { const resto = lugar % n; lugar = Math.floor(lugar / n); return resto; };
    const tamanho = tirar(TAMANHOS) + MENOR_TAMANHO;
    const y = tirar(POSICOES) + MENOR_POSICAO;
    const x = tirar(POSICOES) + MENOR_POSICAO;
    const escudo = escudos[cabeca >> 2];
    const pares = cabeca & 1 ? pecas.findLast((p) => p.escudo === escudo)?.pares : lerPares();
    if (!escudo || !pares?.length) return null;
    pecas.push({ escudo, pares, x, y, tamanho, giro: lugar * LIMITES.passoDoGiro, espelho: Boolean(cabeca & 2) });
  }
  if (!inteiro || i !== numeros.length || !apagadas.every((pares) => pares.length)) return null;
  const [base] = escudos;
  return base ? { escudos, base, apagadas, pecas } : null;
}

/**
 * Aceita o código, o link ou a mensagem inteira. Código cortado, digitado errado ou impossível → null.
 * As áreas ainda vêm resumidas: só se abrem com os mapas dos `escudos` (abrirReceita).
 */
export function lerCodigo(texto) {
  const fechada = ler(JOGAR, acharCodigo(texto));
  const times = fechada ? timesDa(fechada).length : 0;
  return times >= MINIMO_DE_TIMES && times <= MAXIMO_DE_TIMES ? fechada : null;
}
/** O mesmo para o código de continuar, com quantos times houver. */
export const lerMontagem = (codigo) => ler(CONTINUAR, acharAte(codigo, MAIOR_MONTAGEM));

/** A receita pronta, ou null se o código cita área que não existe. */
export function abrirReceita({ base, apagadas, pecas }, areasDe) {
  const existem = (escudo, pares) => pares.every(([k]) => k >= 1 && k <= areasDe(escudo).n);
  if (!apagadas.every((pares) => existem(base, pares)) || !pecas.every((p) => existem(p.escudo, p.pares))) return null;
  return {
    base,
    apagadas: apagadas.map((pares) => abrirAreas(areasDe(base), pares)),
    pecas: pecas.map(({ escudo, pares, ...resto }) => ({ escudo, areas: abrirAreas(areasDe(escudo), pares), ...resto })),
  };
}
