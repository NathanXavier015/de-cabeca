// Linha de comando do robô: coleta da ESPN, publicação dos clubes e do índice.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CAMPEOES, CLUBES, clubePorSigla } from '../js/config.js';
import { coletarAno } from './coleta.js';
import { criarCliente } from './espn.js';
import { lerApelidos, consultarWikidata } from './nomes.js';
import { publicarClube, montarIndice, candidatosDoClube } from './publicar.js';
import { lerCorrecoes, idSeparado } from './correcoes.js';
import { lerExtras } from './extras.js';
import { consultarNascimentos } from './atletas.js';
import { idsHomonimos, primeirasAparicoes } from './homonimos.js';
import { campeaoDaTabela, lerCampeoes, publicarCampeoes } from './campeoes.js';

const lerJson = (caminho) => (existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf8')) : null);
function gravar(caminho, texto) {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(`${caminho}.tmp`, texto);
  renameSync(`${caminho}.tmp`, caminho);
}
const anosGuardados = (pasta) => (existsSync(pasta)
  ? readdirSync(pasta).filter((f) => /^\d{4}\.json$/.test(f)).map((f) => Number(f.slice(0, 4))).sort((a, b) => a - b)
  : []);

// Temporada publicada nunca some: se uma publicação nova não a tem mais, aborta.
export function conferirTemporadas(resultado) {
  for (const { clube, publicados, novo } of resultado) {
    const anosNovos = new Set((novo?.temporadas ?? []).map((t) => t.ano));
    const perdido = [...publicados].find((a) => !anosNovos.has(a));
    if (perdido !== undefined) throw new Error(`temporada publicada sem dados brutos: ${clube.sigla} ${perdido}`);
  }
}

// Lista de campeões (dados/campeoes.csv): do ano seguinte ao último até o ano de `hoje`, acrescenta o 1º colocado da tabela
// da ESPN quando ela está completa. Para no primeiro ano incompleto ou com falha. Um 1º fora dos 13 clubes não entra (o log
// avisa) e não trava os anos seguintes. Sem o arquivo, não pede nada. O arquivo só muda quando entra um ano, e só ganha
// linhas no fim (comentários ficam). Devolve a lista e se o arquivo mudou.
export async function atualizarCampeoes({ dados, cliente, hoje, log = console.log }) {
  const caminho = join(dados, 'campeoes.csv');
  if (!existsSync(caminho)) return { campeoes: new Map(), mudou: false };
  const texto = readFileSync(caminho, 'utf8');
  const campeoes = lerCampeoes(texto);
  const novos = [];
  if (typeof cliente?.tabela === 'function' && campeoes.size > 0) {
    const atual = Number(hoje.slice(0, 4));
    for (let ano = Math.max(...campeoes.keys()) + 1; ano <= atual; ano++) {
      let tabela;
      try {
        tabela = await cliente.tabela('bra.1', ano);
      } catch (e) {
        log(`Tabela do Brasileirão ${ano} indisponível: ${e.message}`);
        break;
      }
      const { completa, idEspn, nome } = campeaoDaTabela(tabela);
      if (!completa) break;
      const clube = CLUBES.find((c) => c.espn === idEspn);
      if (!clube) {
        log(`Campeão brasileiro de ${ano} (${nome ?? idEspn}) não é um dos clubes do jogo: o ano fica de fora dos campeões.`);
        continue;
      }
      campeoes.set(ano, clube.sigla);
      novos.push(`${ano};${clube.sigla}`);
      log(`Campeão brasileiro de ${ano}: ${clube.nome}`);
    }
  }
  if (novos.length > 0) gravar(caminho, `${texto}${texto === '' || texto.endsWith('\n') ? '' : '\n'}${novos.join('\n')}\n`);
  return { campeoes, mudou: novos.length > 0 };
}

export async function atualizar({ raiz, cliente, siglas, anos, hoje, refazer = false, buscarWikidata = fetch, maxConsultas = 500, log = console.log }) {
  const dados = join(raiz, 'dados');

  const caminhoExtras = join(dados, 'eventos-extras.csv');
  const extras = lerExtras(existsSync(caminhoExtras) ? readFileSync(caminhoExtras, 'utf8') : '');

  // 1. Coleta: só grava os brutos de um clube-ano depois de coletar tudo dele sem erro.
  for (const sigla of siglas) {
    const clube = clubePorSigla(sigla);
    for (const ano of anos) {
      const caminho = join(dados, 'brutos', sigla, `${ano}.json`);
      const idsVizinhos = new Set();
      for (const v of [ano - 1, ano + 1]) {
        const vizinho = lerJson(join(dados, 'brutos', sigla, `${v}.json`));
        for (const eventos of Object.values(vizinho?.ligas ?? {})) for (const e of eventos) idsVizinhos.add(e.id);
      }
      const brutos = await coletarAno({ cliente, clube, ano, brutos: lerJson(caminho), hoje, extras, idsVizinhos, refazer, log });
      gravar(caminho, JSON.stringify(brutos) + '\n');
      log(`${sigla} ${ano}: ${Object.keys(brutos.partidas).length} partidas`);
    }
  }

  // 1b. Campeões brasileiros: a lista ganha o ano que acabou (pela tabela da ESPN).
  const { campeoes, mudou: campeoesMudaram } = await atualizarCampeoes({ dados, cliente, hoje, log });

  // 2. Recalcula todos os clubes a partir dos brutos.
  const apelidos = lerApelidos(existsSync(join(dados, 'apelidos.csv')) ? readFileSync(join(dados, 'apelidos.csv'), 'utf8') : '');
  const correcoes = lerCorrecoes(existsSync(join(dados, 'correcoes-ids.csv')) ? readFileSync(join(dados, 'correcoes-ids.csv'), 'utf8') : '');
  const cache = lerJson(join(dados, 'wikidata.json')) ?? {};
  const nascimentos = lerJson(join(dados, 'atletas.json')) ?? {};
  const entradas = CLUBES.map((clube) => {
    const atual = lerJson(join(dados, 'clubes', `${clube.sigla}.json`));
    const publicados = new Set((atual?.temporadas ?? []).map((t) => t.ano));
    const brutosPorAno = new Map(anosGuardados(join(dados, 'brutos', clube.sigla))
      .map((ano) => [ano, lerJson(join(dados, 'brutos', clube.sigla, `${ano}.json`))]));
    return { clube, atual, publicados, brutosPorAno };
  });
  // Primeira aparição de cada id em qualquer clube: uma data de nascimento que o põe em campo aos 14 anos é descartada.
  const primeiras = primeirasAparicoes(entradas.map((e) => e.brutosPorAno));
  // Time dos campeões: montado dos mesmos brutos, só com o Brasileirão de cada campeão.
  const atualCampeoes = lerJson(join(dados, 'clubes', `${CAMPEOES.sigla}.json`));
  const publicadosCampeoes = new Set((atualCampeoes?.temporadas ?? []).map((t) => t.ano));
  const publicar = (wikidata) => [
    ...entradas.map((e) => ({
      ...e,
      novo: publicarClube({ clube: e.clube, brutosPorAno: e.brutosPorAno, hoje, publicados: e.publicados, apelidos, wikidata, correcoes, nascimentos, primeiras }),
    })),
    { clube: CAMPEOES, atual: atualCampeoes, publicados: publicadosCampeoes,
      novo: publicarCampeoes({ campeoes, entradas, hoje, publicados: publicadosCampeoes, apelidos, wikidata, correcoes, nascimentos, primeiras }) },
  ];

  let resultado = publicar(cache);
  conferirTemporadas(resultado);

  // 3. Wikidata: só os ids que ainda não estão no cache; se falhar, segue com o cache.
  const faltam = [...new Set(resultado.flatMap((r) => (r.novo?.temporadas ?? []).flatMap((t) => t.time.map((v) => v.id))))]
    .filter((id) => !(id in cache) && !idSeparado(id));
  if (faltam.length > 0) {
    let obtidos = null;
    try {
      obtidos = await consultarWikidata(faltam, { buscar: buscarWikidata });
    } catch (e) {
      log(`Wikidata indisponível: ${e.message}`);
    }
    if (obtidos) {
      Object.assign(cache, obtidos);
      const ordenado = Object.fromEntries(Object.entries(cache).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
      gravar(join(dados, 'wikidata.json'), JSON.stringify(ordenado, null, 1) + '\n');
      resultado = publicar(cache);
    }
  }

  // 3b. Nascimentos (ESPN), só os que ainda não estão no cache e no máximo `maxConsultas` por execução (o resto fica para
  // a próxima); se a ESPN falhar, segue com o cache. Consulta a união de: (a) pares de homônimos que podem ser a mesma
  // pessoa (mesmo nome, nunca no mesmo jogo, mesma temporada), mesmo fora do XI; (b) homônimos entre os jogadores
  // publicados (as fusões e os detalhes dependem das datas). Ids com hífen (separações) não existem na ESPN.
  // Repete porque uma fusão pode mudar quem ainda é homônimo publicado.
  let restante = maxConsultas;
  for (let volta = 0; volta < 3 && restante > 0 && typeof cliente?.atleta === 'function'; volta++) {
    const candidatos = entradas.flatMap((e) => candidatosDoClube({ clube: e.clube, brutosPorAno: e.brutosPorAno, apelidos, wikidata: cache, correcoes }));
    const publicadosHomonimos = resultado.flatMap((r) => idsHomonimos(r.novo?.jogadores ?? {}));
    const faltamNasc = [...new Set([...candidatos, ...publicadosHomonimos])]
      .filter((id) => !(id in nascimentos) && !idSeparado(id)).sort().slice(0, restante);
    if (faltamNasc.length === 0) break;
    const obtidos = await consultarNascimentos(faltamNasc, cliente, { log });
    restante -= faltamNasc.length;
    if (Object.keys(obtidos).length === 0) break;
    Object.assign(nascimentos, obtidos);
    const ordenado = Object.fromEntries(Object.entries(nascimentos).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    gravar(join(dados, 'atletas.json'), JSON.stringify(ordenado, null, 1) + '\n');
    resultado = publicar(cache);
    conferirTemporadas(resultado);
  }

  // 4. Arquivos dos clubes (e o dos campeões), só quando o conteúdo muda.
  const alterados = campeoesMudaram ? ['dados/campeoes.csv'] : [];
  const publicadosAgora = [];
  for (const { clube, novo } of resultado) {
    if (!novo) continue;
    publicadosAgora.push(novo);
    const caminho = join(dados, 'clubes', `${clube.sigla}.json`);
    const texto = JSON.stringify(novo, null, 1) + '\n';
    if (existsSync(caminho) && readFileSync(caminho, 'utf8') === texto) continue;
    gravar(caminho, texto);
    alterados.push(`dados/clubes/${clube.sigla}.json`);
  }

  // 5. Índice.
  const caminhoIndice = join(dados, 'indice.json');
  if (alterados.some((a) => a.startsWith('dados/clubes/')) || !existsSync(caminhoIndice)) {
    gravar(caminhoIndice, JSON.stringify(montarIndice(publicadosAgora, hoje), null, 1) + '\n');
    alterados.push('dados/indice.json');
  }

  // 6. Registro da execução.
  alterados.sort();
  gravar(join(dados, 'ultima-execucao.json'), JSON.stringify({ quando: hoje, alterados }, null, 1) + '\n');
  return { alterados };
}

export function lerArgumentos(argv, hoje, ambiente = process.env) {
  const opcoes = { hoje, siglas: CLUBES.map((c) => c.sigla), desde: null, ate: null, semColeta: false, refazer: false };
  const valor = (i, nome) => {
    const v = argv[i];
    if (v === undefined || v.startsWith('--')) throw new Error(`falta o valor depois de ${nome}`);
    return v;
  };
  const ano = (i, nome) => {
    const v = valor(i, nome);
    if (!/^\d{4}$/.test(v)) throw new Error(`${nome} precisa de um ano com 4 dígitos: ${v}`);
    return Number(v);
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--sem-coleta') opcoes.semColeta = true;
    else if (a === '--refazer-jogos') opcoes.refazer = true;
    else if (a === '--clubes') opcoes.siglas = valor(++i, a).split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--desde') opcoes.desde = ano(++i, a);
    else if (a === '--ate') opcoes.ate = ano(++i, a);
    else if (a === '--hoje') {
      if (ambiente.GITHUB_ACTIONS) throw new Error('--hoje só vale em execução local (no GitHub Actions a data é sempre a de hoje)');
      opcoes.hoje = valor(++i, a);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(opcoes.hoje) || Number.isNaN(Date.parse(opcoes.hoje))) {
        throw new Error(`--hoje precisa estar no formato AAAA-MM-DD: ${opcoes.hoje}`);
      }
    } else throw new Error(`argumento desconhecido: ${a}`);
  }
  if (opcoes.refazer && opcoes.semColeta) throw new Error('--refazer-jogos não combina com --sem-coleta');
  for (const s of opcoes.siglas) if (!clubePorSigla(s)) throw new Error(`clube desconhecido: ${s}`);
  const atual = Number(opcoes.hoje.slice(0, 4));
  const ate = opcoes.ate ?? atual;
  const desde = opcoes.desde ?? Math.min(ate, atual - 1);
  if (desde > ate) throw new Error(`--desde (${desde}) não pode ser depois de --ate (${ate})`);
  const anos = [];
  if (!opcoes.semColeta) for (let a = desde; a <= ate; a++) anos.push(a);
  return { siglas: opcoes.siglas, anos, hoje: opcoes.hoje, refazer: opcoes.refazer };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const hoje = new Date().toISOString().slice(0, 10);
    const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
    const { siglas, anos, hoje: dia, refazer } = lerArgumentos(process.argv.slice(2), hoje);
    const { alterados } = await atualizar({ raiz, cliente: criarCliente(), siglas, anos, hoje: dia, refazer });
    console.log(alterados.length ? `Alterados: ${alterados.join(', ')}` : 'Nada mudou.');
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
