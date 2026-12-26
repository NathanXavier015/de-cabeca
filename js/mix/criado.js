// O mix que um amigo montou: o código do link vira a mesma coisa que o arquivo de um dia. Só no navegador.
import { caixa, mascara } from './areas.js';
import { abrirReceita, lerCodigo } from './codigo.js';
import { comporGrade, idDe, problemas, timesDa } from './criacao.js';
import { carregarAreas } from './dados.js';
import { codificar } from './grade.js';
import { pintarMix } from './pintura.js';
import { abrirImagem } from './ui-mix.js';

export const enderecoDoEscudo = (escudo) => `../img/mix/escudos/${escudo}.png`;

/** Imagens e mapas de áreas dos escudos pedidos. @returns {Promise<{ imagens: Map<string, HTMLImageElement>, areas: Map<string, Object> }>} */
export async function abrirEscudos(escudos) {
  const [imagens, areas] = await Promise.all([
    Promise.all(escudos.map((e) => abrirImagem(enderecoDoEscudo(e)))),
    Promise.all(escudos.map((e) => carregarAreas(e))),
  ]);
  return { imagens: new Map(escudos.map((e, i) => [e, imagens[i]])), areas: new Map(escudos.map((e, i) => [e, areas[i]])) };
}

/** O que cada time cedeu, no escudo original dele: da base, tudo o que não saiu. */
function origemDe(id, { base, apagadas, pecas }, areasDe) {
  const escudo = [base, ...pecas.map((p) => p.escudo)].find((e) => idDe(e) === id);
  const areas = areasDe(escudo);
  const fora = new Set(apagadas.flat());
  const daBase = escudo === base ? Array.from({ length: areas.n }, (_, i) => i + 1).filter((k) => !fora.has(k)) : [];
  const usadas = [...daBase, ...pecas.filter((p) => p.escudo === escudo).flatMap((p) => p.areas)];
  return { escudo: `${escudo}.png`, origem: codificar(areas.l, areas.a, mascara(areas, usadas)) };
}

/**
 * @param {string} texto  o código
 * @param {(id: string) => string|null} nome  o nome do time, se ele está na lista de chutes
 * @returns {Promise<{ mix: Object, imagem: HTMLCanvasElement }|{ falha: 'codigo'|'fora' }>}
 *   mix: como em carregarDia(), sem `n` e sem a descrição das peças. Rejeita se algum arquivo não carregar.
 */
export async function abrirCriado(texto, nome) {
  const fechada = lerCodigo(texto);
  if (!fechada) return { falha: 'codigo' };
  if (!fechada.escudos.every((e) => nome(idDe(e)))) return { falha: 'fora' };
  const { imagens, areas } = await abrirEscudos(fechada.escudos);
  const areasDe = (escudo) => areas.get(escudo);
  const receita = abrirReceita(fechada, areasDe);
  if (!receita || !receita.pecas.every((p) => caixa(areasDe(p.escudo), p.areas))) return { falha: 'codigo' };
  const grade = comporGrade(receita, areasDe);
  if (problemas(receita, grade).length) return { falha: 'codigo' };
  return {
    mix: {
      tipo: 'clubes', valores: grade.valores, l: grade.lado, a: grade.lado,
      times: timesDa(receita).map((id) => ({ id, nome: nome(id), pecas: '', ...origemDe(id, receita, areasDe) })),
    },
    imagem: pintarMix(receita, imagens, areasDe, grade),
  };
}
