// testes/robo/atualizar.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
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
  assert.deepEqual(lerArgumentos([], '2026-12-10'), { siglas: CLUBES.map((c) => c.sigla), anos: [2025, 2026], hoje: '2026-12-10' });
  assert.deepEqual(lerArgumentos(['--clubes', 'CAM,FLA', '--desde', '2006', '--ate', '2008', '--hoje', '2009-01-01'], 'x'), { siglas: ['CAM', 'FLA'], anos: [2006, 2007, 2008], hoje: '2009-01-01' });
  assert.deepEqual(lerArgumentos(['--sem-coleta'], '2026-12-10').anos, []);
  assert.throws(() => lerArgumentos(['--clubes', 'XYZ'], '2026-12-10'), /clube desconhecido: XYZ/);
});
