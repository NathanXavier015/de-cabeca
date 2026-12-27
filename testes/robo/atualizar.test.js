// testes/robo/atualizar.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLUBES } from '../../js/config.js';
import { atualizar, lerArgumentos } from '../../robo/atualizar.js';

const ONZE = ['g', 'd1', 'd2', 'd3', 'd4', 'm1', 'm2', 'm3', 'm4', 'a1', 'a2'];
const POS = { g: 'G', d: 'CD', m: 'CM', a: 'CF' };
const resumoFalso = (id, data) => ({ header: { id, competitions: [{ date: `${data}T19:00Z` }] },
  rosters: [{ team: { id: '7632' }, roster: ONZE.map((j) => ({ starter: true, athlete: { id: j, displayName: j.toUpperCase() }, position: { abbreviation: POS[j[0]] }, plays: [] })) }] });
function clienteFalso({ jogos = 22, semResumo = 2, pendente = null, falhar = false } = {}) {
  const datas = Array.from({ length: jogos }, (_, i) => `2024-05-${String(1 + (i % 28)).padStart(2, '0')}`);
  const estado = (s) => ({ status: { type: { state: s, completed: s === 'post' } } });
  return {
    agenda: async (liga, _id, temporada) => {
      if (falhar) throw new Error('ESPN falhou: 503 teste');
      if (liga !== 'bra.1' || temporada !== 2024) return { events: [] };
      const events = datas.map((d, i) => ({ id: `e${i}`, date: `${d}T19:00Z`, competitions: [estado('post')] }));
      if (pendente) events.push({ id: 'pend', date: `${pendente}T19:00Z`, competitions: [estado('pre')] });
      return { events };
    },
    placar: async () => ({ events: [] }),
    resumo: async (_liga, id) => (Number(id.slice(1)) < jogos - semResumo ? resumoFalso(id, datas[Number(id.slice(1))]) : null),
  };
}
const wikidataVazio = async () => ({ ok: true, status: 200, json: async () => ({ results: { bindings: [] } }) });
const lerJson = (raiz, p) => JSON.parse(readFileSync(join(raiz, p), 'utf8'));
const rodar = (raiz, extra = {}) => atualizar({ raiz, cliente: clienteFalso(), siglas: ['CAM'], anos: [2024], hoje: '2024-12-20', buscarWikidata: wikidataVazio, log: () => {}, ...extra });

test('grava brutos, clube, índice e registro da execução', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  const { alterados } = await rodar(raiz);
  assert.equal(Object.keys(lerJson(raiz, 'dados/brutos/CAM/2024.json').partidas).length, 22);
  const cam = lerJson(raiz, 'dados/clubes/CAM.json');
  assert.deepEqual(cam.temporadas.map((t) => t.ano), [2024]);
  assert.deepEqual(cam.temporadas[0].avisos.map((a) => a.tipo), ['sem-estadual', 'brasileirao-incompleto', 'jogos-descartados']);
  assert.equal(cam.ano_confiavel, 2024);
  assert.deepEqual(cam.jogadores.g, { nome: 'G', outros: [] });
  assert.deepEqual(lerJson(raiz, 'dados/indice.json'), { atualizado_em: '2024-12-20', clubes: { CAM: { anos: [2024], ano_confiavel: 2024 } } });
  assert.deepEqual(alterados, ['dados/clubes/CAM.json', 'dados/indice.json']);
  assert.deepEqual(lerJson(raiz, 'dados/ultima-execucao.json'), { quando: '2024-12-20', alterados });
  assert.equal(Object.keys(lerJson(raiz, 'dados/wikidata.json')).length, 11);
});
test('temporada em andamento não é publicada', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  await rodar(raiz, { hoje: '2024-11-01' });
  assert.ok(existsSync(join(raiz, 'dados/brutos/CAM/2024.json')));
  assert.ok(!existsSync(join(raiz, 'dados/clubes/CAM.json')));
  assert.deepEqual(lerJson(raiz, 'dados/indice.json').clubes, {});
});
test('temporada publicada não sai mais', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  await rodar(raiz);
  await rodar(raiz, { cliente: clienteFalso({ pendente: '2024-12-27' }), hoje: '2024-12-22' });
  assert.deepEqual(lerJson(raiz, 'dados/indice.json').clubes.CAM.anos, [2024]);
});
test('ESPN fora do ar: falha sem apagar nada', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  await rodar(raiz);
  const antes = readFileSync(join(raiz, 'dados/clubes/CAM.json'), 'utf8');
  await assert.rejects(rodar(raiz, { cliente: clienteFalso({ falhar: true }), hoje: '2024-12-27' }), /ESPN falhou/);
  assert.equal(readFileSync(join(raiz, 'dados/clubes/CAM.json'), 'utf8'), antes);
});
test('Wikidata fora do ar não impede a publicação', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  await rodar(raiz, { buscarWikidata: async () => { throw new Error('fora do ar'); } });
  assert.equal(lerJson(raiz, 'dados/clubes/CAM.json').temporadas.length, 1);
});
test('argumentos da linha de comando', () => {
  assert.deepEqual(lerArgumentos([], '2026-12-10'), { siglas: CLUBES.map((c) => c.sigla), anos: [2025, 2026], hoje: '2026-12-10', refazer: false });
  assert.deepEqual(lerArgumentos(['--clubes', 'CAM,FLA', '--desde', '2006', '--ate', '2008', '--hoje', '2009-01-01'], 'x', {}), { siglas: ['CAM', 'FLA'], anos: [2006, 2007, 2008], hoje: '2009-01-01', refazer: false });
  const r = lerArgumentos(['--refazer-jogos', '--desde', '2006', '--ate', '2013'], '2026-12-10', {});
  assert.deepEqual([r.refazer, r.anos], [true, [2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013]]);
  assert.deepEqual(lerArgumentos(['--sem-coleta'], '2026-12-10').anos, []);
  assert.throws(() => lerArgumentos(['--clubes', 'XYZ'], '2026-12-10'), /clube desconhecido: XYZ/);
});
test('argumentos inválidos dão erro em português', () => {
  for (const [args, erro] of [
    [['--clubes'], /falta o valor depois de --clubes/],
    [['--hoje'], /falta o valor depois de --hoje/],
    [['--desde', '--ate', '2020'], /falta o valor depois de --desde/],
    [['--ate'], /falta o valor depois de --ate/],
    [['--desde', 'abc'], /--desde precisa de um ano/],
    [['--ate', '20x6'], /--ate precisa de um ano/],
    [['--hoje', '10/12/2026'], /AAAA-MM-DD/],
    [['--hoje', '2026-13-45'], /AAAA-MM-DD/],
    [['--desde', '2010', '--ate', '2009'], /--desde .* não pode ser depois de --ate/],
    [['--refazer-jogos', '--sem-coleta'], /--refazer-jogos não combina com --sem-coleta/],
  ]) assert.throws(() => lerArgumentos(args, '2026-12-10', {}), erro, args.join(' '));
});
test('ESPN fora do ar deixa o bruto existente idêntico', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  await rodar(raiz);
  const antes = readFileSync(join(raiz, 'dados/brutos/CAM/2024.json'), 'utf8');
  await assert.rejects(rodar(raiz, { cliente: clienteFalso({ falhar: true }), hoje: '2024-12-27' }), /ESPN falhou/);
  assert.equal(readFileSync(join(raiz, 'dados/brutos/CAM/2024.json'), 'utf8'), antes);
});
test('segunda execução idêntica não altera nada', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  await rodar(raiz);
  const { alterados } = await rodar(raiz);
  assert.deepEqual(alterados, []);
});
test('erro de gravação do cache do Wikidata não é engolido', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  mkdirSync(join(raiz, 'dados/wikidata.json.tmp'), { recursive: true });
  await assert.rejects(rodar(raiz), /EISDIR/);
});
test('correções de ids: lê dados/correcoes-ids.csv; id separado não vai ao Wikidata', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  mkdirSync(join(raiz, 'dados'), { recursive: true });
  writeFileSync(join(raiz, 'dados/correcoes-ids.csv'), 'sigla;ano;id_origem;id_destino\n# teste\nCAM;2024;a2;a2-CAM2024\n');
  const consultas = [];
  const buscarWikidata = async (url) => { consultas.push(decodeURIComponent(url)); return wikidataVazio(); };
  await rodar(raiz, { buscarWikidata });
  const cam = lerJson(raiz, 'dados/clubes/CAM.json');
  assert.ok(cam.temporadas[0].time.some((v) => v.id === 'a2-CAM2024'));
  assert.deepEqual(cam.jogadores['a2-CAM2024'], { nome: 'A2', outros: [] });
  assert.equal(consultas.length, 1);
  assert.ok(!consultas[0].includes('a2-CAM2024'));
  assert.ok(!('a2-CAM2024' in lerJson(raiz, 'dados/wikidata.json')));
});
test('--hoje é recusado no GitHub Actions, com erro claro', () => {
  const ci = { GITHUB_ACTIONS: 'true' };
  assert.throws(() => lerArgumentos(['--hoje', '2026-12-20'], '2026-12-10', ci), /--hoje só vale em execução local/);
  assert.deepEqual(lerArgumentos(['--sem-coleta'], '2026-12-10', ci).anos, []);
  assert.equal(lerArgumentos(['--hoje', '2026-12-20'], '2026-12-10', {}).hoje, '2026-12-20');
});
test('idsVizinhos: o placar não traz de novo um jogo já guardado em ANO-1 ou ANO+1 do clube', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  const guardar = (ano, id) => {
    mkdirSync(join(raiz, 'dados/brutos/CAM'), { recursive: true });
    writeFileSync(join(raiz, `dados/brutos/CAM/${ano}.json`), JSON.stringify({ ano, ligas: { 'conmebol.libertadores': [{ id, data: `${ano}-01-10`, estado: 'post', concluido: true }] }, partidas: {} }));
  };
  guardar(2025, 'jan-seguinte');
  guardar(2023, 'dez-anterior');
  const evp = (id, data) => ({ id, date: `${data}T19:00Z`, season: { year: 2024 }, competitions: [{ status: { type: { state: 'post', completed: true } }, competitors: [{ team: { id: '7632' } }] }] });
  const cliente = { ...clienteFalso(), placar: async (liga, ano) => ({ events: liga === 'bra.1' && ano === 2024 ? [evp('jan-seguinte', '2024-06-01'), evp('dez-anterior', '2024-06-02'), evp('novo', '2024-06-03')] : [] }) };
  await rodar(raiz, { cliente });
  const ids = Object.values(lerJson(raiz, 'dados/brutos/CAM/2024.json').ligas).flat().map((e) => e.id);
  assert.ok(ids.includes('novo'));
  assert.ok(!ids.includes('jan-seguinte') && !ids.includes('dez-anterior'));
});

// Tabela de 4 times com turno e returno (6 jogos) ou incompleta; o 1º colocado tem o id da ESPN `lider`.
const tabelaFalsa = (lider, jogos = 6) => ({ children: [{ standings: { entries: [lider, '1', '2', '3'].map((id, k) => ({
  team: { id, displayName: id === '7632' ? 'Atlético-MG' : `Time ${id}` },
  stats: [{ name: 'rank', value: k + 1 }, { name: 'gamesPlayed', value: k === 3 ? jogos : 6 }] })) } }] });
const comCampeoes = (texto) => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  mkdirSync(join(raiz, 'dados'), { recursive: true });
  writeFileSync(join(raiz, 'dados/campeoes.csv'), texto);
  return raiz;
};
const comTabela = (tabela) => ({ ...clienteFalso(), tabela: async (liga, ano) => {
  if (typeof tabela === 'function') return tabela(liga, ano);
  return ano === 2024 ? tabela : { children: [{ standings: { entries: [] } }] };
} });

test('campeões: publica CBR.json com o campeão do ano e o põe no índice', async () => {
  const raiz = comCampeoes('ano;sigla\n2024;CAM\n');
  const { alterados } = await rodar(raiz);
  const cbr = lerJson(raiz, 'dados/clubes/CBR.json');
  assert.equal(cbr.nome, 'Campeões brasileiros');
  assert.deepEqual(cbr.temporadas.map((t) => [t.ano, t.clube]), [[2024, 'CAM']]);
  assert.deepEqual(cbr.temporadas[0].competicoes.map((c) => c.liga), ['bra.1']);
  assert.equal(cbr.temporadas[0].time.length, 11);
  assert.deepEqual(lerJson(raiz, 'dados/indice.json').clubes.CBR, { anos: [2024], ano_confiavel: 2024 });
  assert.ok(alterados.includes('dados/clubes/CBR.json'));
  assert.ok(!alterados.includes('dados/campeoes.csv'));
});

test('campeões: tabela completa acrescenta o 1º colocado ao CSV e o publica', async () => {
  const raiz = comCampeoes('ano;sigla\n2023;CAM\n');
  const { alterados } = await rodar(raiz, { cliente: comTabela(tabelaFalsa('7632')) });
  assert.equal(readFileSync(join(raiz, 'dados/campeoes.csv'), 'utf8'), 'ano;sigla\n2023;CAM\n2024;CAM\n');
  assert.ok(alterados.includes('dados/campeoes.csv'));
  assert.deepEqual(lerJson(raiz, 'dados/clubes/CBR.json').temporadas.map((t) => t.ano), [2024]);
});

test('campeões: tabela incompleta não acrescenta nada', async () => {
  const raiz = comCampeoes('ano;sigla\n2023;CAM\n');
  const pedidos = [];
  await rodar(raiz, { cliente: comTabela((liga, ano) => { pedidos.push([liga, ano]); return tabelaFalsa('7632', 5); }) });
  assert.deepEqual(pedidos, [['bra.1', 2024]]);
  assert.equal(readFileSync(join(raiz, 'dados/campeoes.csv'), 'utf8'), 'ano;sigla\n2023;CAM\n');
  assert.ok(!existsSync(join(raiz, 'dados/clubes/CBR.json')));
});

test('campeões: 1º colocado fora dos 13 clubes fica de fora e o log avisa', async () => {
  const raiz = comCampeoes('ano;sigla\n2023;CAM\n');
  const linhas = [];
  await rodar(raiz, { cliente: comTabela(tabelaFalsa('9999')), log: (l) => linhas.push(l) });
  assert.equal(readFileSync(join(raiz, 'dados/campeoes.csv'), 'utf8'), 'ano;sigla\n2023;CAM\n');
  assert.ok(linhas.some((l) => /2024/.test(l) && /Time 9999/.test(l)), linhas.join('\n'));
});

test('campeões: falha da tabela da ESPN não para o robô', async () => {
  const raiz = comCampeoes('ano;sigla\n2023;CAM\n');
  const linhas = [];
  const { alterados } = await rodar(raiz, { cliente: comTabela(() => { throw new Error('ESPN falhou: 503 teste'); }), log: (l) => linhas.push(l) });
  assert.ok(alterados.includes('dados/clubes/CAM.json'));
  assert.ok(linhas.some((l) => /tabela/i.test(l) && /503/.test(l)), linhas.join('\n'));
});

test('campeões: temporada publicada do CBR não sai mais', async () => {
  const raiz = comCampeoes('ano;sigla\n2024;CAM\n');
  await rodar(raiz);
  await rodar(raiz, { cliente: clienteFalso({ pendente: '2024-12-27' }), hoje: '2024-12-22' });
  assert.deepEqual(lerJson(raiz, 'dados/indice.json').clubes.CBR.anos, [2024]);
  writeFileSync(join(raiz, 'dados/campeoes.csv'), 'ano;sigla\n');
  await assert.rejects(rodar(raiz), /CBR 2024/);
});

test('campeões: um campeão de fora dos 13 não trava os anos seguintes', async () => {
  const raiz = comCampeoes('ano;sigla\n2023;CAM\n');
  await rodar(raiz, { hoje: '2025-12-20', cliente: comTabela((_liga, ano) => tabelaFalsa(ano === 2024 ? '9999' : '7632')) });
  assert.equal(readFileSync(join(raiz, 'dados/campeoes.csv'), 'utf8'), 'ano;sigla\n2023;CAM\n2025;CAM\n');
});

test('campeões: o CSV só muda quando entra um ano novo, e os comentários ficam', async () => {
  const texto = 'ano;sigla\n# 2006: São Paulo, conferir à mão\n2023;CAM';
  const raiz = comCampeoes(texto);
  const { alterados } = await rodar(raiz, { cliente: comTabela(tabelaFalsa('7632', 5)) });
  assert.equal(readFileSync(join(raiz, 'dados/campeoes.csv'), 'utf8'), texto);
  assert.ok(!alterados.includes('dados/campeoes.csv'));
  await rodar(raiz, { cliente: comTabela(tabelaFalsa('7632')) });
  assert.equal(readFileSync(join(raiz, 'dados/campeoes.csv'), 'utf8'), `${texto}\n2024;CAM\n`);
});

test('--refazer-jogos baixa de novo os resumos guardados', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'decabeca-'));
  await rodar(raiz);
  const contar = async (refazer) => {
    const base = clienteFalso();
    let pedidos = 0;
    const cliente = { ...base, resumo: async (...a) => { pedidos++; return base.resumo(...a); } };
    await rodar(raiz, { cliente, refazer });
    return pedidos;
  };
  assert.equal(await contar(false), 0);
  assert.equal(await contar(true), 22); // os 22 jogos concluídos guardados (2 deles sem resumo continuam vazios)
  assert.equal(lerJson(raiz, 'dados/clubes/CAM.json').temporadas.length, 1);
});
