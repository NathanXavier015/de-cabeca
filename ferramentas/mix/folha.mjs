// Oficina do Mix de escudos: a folha para aprovar mixes, com o gabarito de cada um.
// Uso: node ferramentas/mix/folha.mjs 013 014 … --saida folha.png [--colunas 2]
//      node ferramentas/mix/folha.mjs 013 --conferir --saida 013.png     cada time aceso, no mix e no escudo de onde veio
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodificar } from '../../js/mix/grade.js';
import { abrirOficina } from './oficina.mjs';

const escapar = (texto) => texto.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** A imagem com só os pontos de valor k na cor; o resto fica cinza e claro. */
function acender({ l, a, dados }, valores, k) {
  const novos = dados.slice();
  for (let p = 0; p < l * a; p++) {
    if (valores[p] === k) continue;
    const cinza = 0.3 * dados[p * 4] + 0.59 * dados[p * 4 + 1] + 0.11 * dados[p * 4 + 2];
    novos.fill(225 + cinza * 0.1, p * 4, p * 4 + 3);
  }
  return { l, a, dados: novos };
}

const ESTILO = `* { box-sizing: border-box } body { margin: 0; padding: 24px; font: 17px/1.3 sans-serif; color: #111; background: #fff }
  main { display: grid; grid-template-columns: repeat(var(--colunas), 1fr); gap: 24px }
  section { border: 1px solid #ccc; border-radius: 10px; padding: 16px; display: grid; grid-template-columns: 430px 1fr; gap: 18px; align-items: start }
  h2 { margin: 0 0 8px; font-size: 24px } section > img { width: 430px } ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 5px }
  li { display: grid; grid-template-columns: 34px 1fr; gap: 10px; align-items: center } li img { width: 34px; height: 34px; object-fit: contain } small { display: block; color: #555; font-size: 15px }
  .conferir { grid-template-columns: repeat(4, 1fr); gap: 12px } .conferir figure { margin: 0; border: 1px solid #ccc; padding: 6px } .conferir img { width: 49%; height: 200px; object-fit: contain }`;

const args = process.argv.slice(2);
const opcao = (nome) => { const i = args.indexOf(nome); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const saida = opcao('--saida') ?? 'folha.png';
const colunas = Number(opcao('--colunas') ?? 2);
const conferir = args.includes('--conferir');
const numeros = args.filter((a) => !a.startsWith('--'));

const oficina = await abrirOficina(fileURLToPath(new URL('../../', import.meta.url)));
try {
  const { imagens } = oficina;
  const secoes = [];
  for (const numero of numeros) {
    const { imagem, gabarito: { times, grade } } = await oficina.montar(numero);
    const valores = decodificar(grade);
    const escudos = await Promise.all(times.map((t) => imagens.ler(oficina.escudo(t.escudo))));
    if (conferir) {
      for (const [i, t] of times.entries()) {
        const pares = [await imagens.endereco(acender(escudos[i], decodificar(t.origem), 1)), await imagens.endereco(acender(imagem, valores, i + 1))];
        secoes.push(`<figure><b>${escapar(t.nome)}</b> <small>${escapar(t.pecas)}</small>${pares.map((src) => `<img src="${src}">`).join('')}</figure>`);
      }
      continue;
    }
    const linhas = await Promise.all(times.map(async (t, i) => `<li><img src="${await imagens.endereco(escudos[i])}"><span><b>${escapar(t.nome)}</b><small>${escapar(t.pecas)}</small></span></li>`));
    secoes.push(`<section><img src="${await imagens.endereco(imagem)}"><div><h2>${Number(numero)} · ${times.length} times</h2><ul>${linhas.join('')}</ul></div></section>`);
  }
  const { pagina } = imagens;
  await pagina.setViewportSize({ width: conferir ? 1640 : 48 + colunas * 800, height: 900 });
  await pagina.setContent(`<!doctype html><meta charset="utf-8"><style>${ESTILO}</style><main class="${conferir ? 'conferir' : ''}" style="--colunas:${colunas}">${secoes.join('')}</main>`);
  await pagina.screenshot({ path: saida, fullPage: true });
  console.log(saida);
} catch (erro) {
  console.error(erro.message);
  process.exitCode = 1;
} finally {
  await oficina.fechar();
}
