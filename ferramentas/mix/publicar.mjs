// Oficina do Mix de escudos: transforma o calendário em dias publicados e refaz a lista de chutes.
// Uso: node ferramentas/mix/publicar.mjs [--corrigir AAAA-MM-DD]
// Um dia que já chegou só muda com --corrigir. Os que ainda não chegaram são refeitos a cada vez.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { diasEntre, hojeEmBrasilia, somarDias } from '../../js/comum/dias.js';
import { embaralhar } from '../../js/comum/embaralho.js';
import { abrirOficina } from './oficina.mjs';
import { montarTimes } from './times.mjs';

const numeroDoDia = (primeiro, data) => diasEntre(primeiro, data) + 1;
const imagemDoDia = (n) => `${String(n).padStart(4, '0')}.webp`;

function conferirCalendario(calendario) {
  const receitas = new Set();
  calendario.forEach(([data, receita], i) => {
    const antes = calendario[i - 1]?.[0];
    if (antes === data) throw new Error(`data repetida: ${data}`);
    if (antes > data) throw new Error(`fora de ordem: ${data}`);
    if (antes && somarDias(antes, 1) !== data) throw new Error(`falta ${somarDias(antes, 1)}`);
    if (receitas.has(receita)) throw new Error(`receita repetida: ${receita}`);
    receitas.add(receita);
  });
}

/**
 * O que gravar e o que não dá para mudar.
 * @param {{ calendario: [string, string][], publicados: Object<string, string>, hoje: string, corrigir?: string }} o  data e receita
 */
export function planejar({ calendario, publicados, hoje, corrigir }) {
  conferirCalendario(calendario);
  const [primeiroPublicado] = Object.keys(publicados).sort();
  if (primeiroPublicado <= hoje && calendario[0]?.[0] !== primeiroPublicado) throw new Error(`o começo da fila mudou: era ${primeiroPublicado}`);
  const gravar = [];
  const recusados = [];
  for (const [data, receita] of calendario) {
    if (data > hoje || data === corrigir || !publicados[data]) gravar.push(data);
    else if (publicados[data] !== receita) recusados.push(data);
  }
  const datas = new Set(calendario.map(([data]) => data));
  recusados.push(...Object.keys(publicados).filter((data) => data <= hoje && !datas.has(data)));
  return { gravar, recusados };
}

export function montarDia({ data, primeiro, receita, tipo, gabarito }) {
  const n = numeroDoDia(primeiro, data);
  return { n, tipo, receita, imagem: imagemDoDia(n), d: embaralhar(gabarito) };
}

async function publicar({ raiz, corrigir }) {
  const dados = join(raiz, 'dados', 'mix');
  const [dias, imagens] = [join(dados, 'dias'), join(raiz, 'img', 'mix', 'dias')];
  const ler = (...nome) => JSON.parse(readFileSync(join(raiz, 'dados', ...nome), 'utf8'));
  const gravarJson = (caminho, valor) => writeFileSync(caminho, `${JSON.stringify(valor)}\n`);
  const oficina = await abrirOficina(raiz);
  try {
    const { calendario } = oficina;
    [dias, imagens].forEach((pasta) => mkdirSync(pasta, { recursive: true }));
    const arquivos = readdirSync(dias).map((nome) => nome.replace('.json', ''));
    const publicados = Object.fromEntries(arquivos.map((data) => [data, ler('mix', 'dias', `${data}.json`).receita]));
    const { gravar, recusados } = planejar({ calendario, publicados, hoje: hojeEmBrasilia(), corrigir });
    if (recusados.length) throw new Error(`já passou, e só muda com --corrigir: ${recusados.join(', ')}`);

    const primeiro = calendario[0]?.[0];
    const receitas = new Map(calendario);
    for (const data of gravar) {
      const receita = receitas.get(data);
      const { tipo } = oficina.receita(receita);
      const { imagem, gabarito } = await oficina.montar(receita);
      const dia = montarDia({ data, primeiro, receita, tipo, gabarito });
      await oficina.imagens.gravar(join(imagens, dia.imagem), imagem);
      gravarJson(join(dias, `${data}.json`), dia);
    }
    // O que ainda não chegou e saiu do calendário.
    for (const data of arquivos.filter((d) => !receitas.has(d))) {
      const { imagem } = ler('mix', 'dias', `${data}.json`);
      rmSync(join(dias, `${data}.json`));
      if (numeroDoDia(primeiro ?? data, data) > calendario.length) rmSync(join(imagens, imagem), { force: true });
    }
    if (primeiro) gravarJson(join(dados, 'indice.json'), { primeiro, ultimo: calendario.at(-1)[0] });
    else if (existsSync(join(dados, 'indice.json'))) rmSync(join(dados, 'indice.json'));

    const respostas = [...new Set(calendario.flatMap(([, receita]) => oficina.respostas(receita)))];
    const lista = montarTimes({ ...oficina.nomes, comEscudo: ler('companheiros', 'escudos.json'), carreiras: ler('companheiros', 'carreiras.json'), respostas });
    writeFileSync(join(dados, 'times.json'), `{"clubes":[\n${lista.clubes.map((l) => JSON.stringify(l)).join(',\n')}\n],"selecoes":[\n${lista.selecoes.map((l) => JSON.stringify(l)).join(',\n')}\n]}\n`);
    return { gravados: gravar.length, dias: calendario.length, clubes: lista.clubes.length, selecoes: lista.selecoes.length };
  } finally {
    await oficina.fechar();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--corrigir');
  try {
    const r = await publicar({ raiz: fileURLToPath(new URL('../../', import.meta.url)), corrigir: i > 0 ? process.argv[i + 1] : undefined });
    console.log(`${r.gravados} dias gravados, ${r.dias} na fila; ${r.clubes} clubes e ${r.selecoes} seleções para chutar.`);
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}
