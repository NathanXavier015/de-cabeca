import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { atualizarCarreiras, coletarPremios, lerEscalacoes } from '../../../robo/atualizar-carreiras.js';

const p = (time, ini, fim, jogos = 40) => ({ time, ini, fim, mesIni: null, mesFim: null, jogos });
const passagens = new Map([['Q1', [p('T1', 2000, 2002), p('T2', 2002, 2004), p('T3', 2004, 2006)]], ['Q2', [p('T1', 2000, 2003), p('T2', 2003, 2006), p('T3', 2006, 2008)]]]);
const ficha = (...clubes) => `{{Infobox football biography${clubes.map(([t, anos], k) => `|years${k + 1}=${anos}|clubs${k + 1}=[[${t}]]|caps${k + 1}=40`).join('')}}}`;
const FICHAS = { Craque: ficha(['T1', '2000–2002'], ['T2', '2002–2004'], ['T3', '2004–2006']), Parceiro: ficha(['T1', '2000–2003'], ['T2', '2003–2006'], ['T3', '2006–2008']) };
function fontes(extra = {}) {
  return {
    wikidata: {
      universo: async () => new Map([['Q1', { titulo: 'Craque', idiomas: 50 }], ['Q2', { titulo: 'Parceiro', idiomas: 20 }]]),
      perfis: async (ids) => new Map(ids.map((q) => [q, { ptbr: null, pt: null, en: null, ano: 1980, nascimento: null }])),
      passagens: async () => passagens,
      brasileiros: async () => new Set(),
      titulosEmIngles: async () => new Map([['Q1', 'Craque'], ['Q2', 'Parceiro']]),
      torneios: async () => new Map(),
      times: async (ids) => new Map(ids.map((t) => [t, { ptbr: `Clube ${t}`, pt: null, en: null, pais: 'Q29' }])),
      apelidos: async () => new Map(),
      registros: async () => ({ nomes: new Map(), paises: new Map() }),
      goleiros: async () => new Set(['Q2']),
      edicoes: async () => new Map(),
      idsEspn: async () => new Map(),
      convocados: async () => ({ brasil: ['Q2'], campeoes: [] }),
      porTitulos: async (_w, titulos, { futebolistas = true } = {}) => new Map(titulos.filter((t) => (futebolistas ? t === 'Craque' : /^T\d$/.test(t))).map((t) => [t, futebolistas ? 'Q1' : t])),
    },
    dumps: { pt: { apontamPara: async () => new Map([['Craque Antigo', 'Craque']]), paginas: async (titulos, extrair = (t) => t) => new Map(titulos.filter((t) => t === 'Prêmio').map((t) => [t, extrair('| [[Craque]]')])), resolver: async () => new Map() }, en: { paginas: async (titulos, extrair) => new Map(titulos.map((t) => [t, extrair(FICHAS[t])])), resolver: async () => new Map() } },
    linhasDaNoite: async () => ['pt Craque_Antigo 5 0', 'pt.m Parceiro 2 0'],
    espn: { temporadas: async () => [], timesDaTemporada: async () => [], elenco: async () => ({ nome: null, atletas: [] }) },
    premios: [{ codigo: 'premio', wiki: 'pt', paginas: ['Prêmio'] }],
    ...extra,
  };
}
const pastaNova = () => { const raiz = mkdtempSync(join(tmpdir(), 'carreiras-')); mkdirSync(join(raiz, 'dados', 'carreiras'), { recursive: true }); return raiz; };
const ler = (raiz, nome) => JSON.parse(readFileSync(join(raiz, 'dados', 'carreiras', nome), 'utf8'));
const opcoes = (raiz, f = fontes()) => ({ raiz, fontes: f, hoje: '2016-04-01', minimoDoUniverso: 1 });

test('coleta, monta e grava os arquivos', async () => {
  const raiz = pastaNova();
  await atualizarCarreiras(opcoes(raiz));
  assert.deepEqual(ler(raiz, 'pool.json').jogadores.map((j) => [j.id, j.pistas]), [['Q1', 1], ['Q2', 1]]);
  assert.ok(ler(raiz, 'pool.json').jogadores[0].motivos.includes('premio'));
  assert.ok(ler(raiz, 'pool.json').jogadores[1].motivos.includes('copa-do-mundo-pelo-brasil'));
  assert.equal(ler(raiz, 'jogadores.json').jogadores.Q1.p.T1, '2000-2001');
  assert.deepEqual(ler(raiz, 'leitura.json'), { noites: ['20160309-02'], jogadores: { Q1: [1.792, 5], Q2: [1.099, 2] } });
  assert.deepEqual(ler(raiz, 'times.json').T1, { nome: 'Clube T1', selecao: false, calendario: 'europa' });
  assert.equal(ler(raiz, 'pool.json').jogadores[1].goleiro, true);
  assert.deepEqual(ler(raiz, 'jogos.json').jogadores.Q1.T1, { 2000: 20, 2001: 20 });
  assert.deepEqual(ler(raiz, 'torneios.json'), {});
});
test('noite já somada não é baixada de novo', async () => {
  const raiz = pastaNova();
  await atualizarCarreiras(opcoes(raiz));
  await atualizarCarreiras(opcoes(raiz, fontes({ linhasDaNoite: async () => assert.fail('baixou de novo') })));
});
test('noite vazia na Wikimedia não vale como "ninguém leu"', async () => {
  const raiz = pastaNova();
  await atualizarCarreiras(opcoes(raiz, fontes({ linhasDaNoite: async () => [] })));
  assert.deepEqual(ler(raiz, 'leitura.json'), { noites: ['20160309-02'], jogadores: {} });
});
test('Wikidata com lista vazia: nada é gravado', async () => {
  const raiz = pastaNova();
  const f = fontes();
  f.wikidata.universo = async () => new Map();
  await assert.rejects(atualizarCarreiras({ ...opcoes(raiz, f), minimoDoUniverso: 2 }), /só 0 jogadores/);
  assert.equal(existsSync(join(raiz, 'dados', 'carreiras', 'pool.json')), false);
});
test('pool 10% menor que a publicada: nada é gravado', async () => {
  const raiz = pastaNova();
  const antes = JSON.stringify({ jogadores: [{ id: 'Q1' }, { id: 'Q2' }, { id: 'Q3' }] });
  writeFileSync(join(raiz, 'dados', 'carreiras', 'pool.json'), antes);
  await assert.rejects(atualizarCarreiras(opcoes(raiz)), /encolheu de 3 para 2/);
  assert.equal(readFileSync(join(raiz, 'dados', 'carreiras', 'pool.json'), 'utf8'), antes);
  assert.equal(existsSync(join(raiz, 'dados', 'carreiras', 'jogadores.json')), false);
});
test('página de prêmio que sumiu ou mudou de formato interrompe, dizendo qual', async () => {
  const f = fontes();
  await assert.rejects(coletarPremios({ ...f, premios: [{ codigo: 'x', wiki: 'pt', paginas: ['Prêmio', 'Apagada'] }] }), /página não encontrada: Apagada/);
  await assert.rejects(coletarPremios({ ...f, premios: [{ codigo: 'x', wiki: 'pt', paginas: ['Prêmio'], secoes: /nada/ }] }), /nenhum premiado em x/);
  const ok = await coletarPremios({ ...f, premios: [{ codigo: 'x', wiki: 'pt', paginas: ['Prêmio'], porAno: ['Prêmio de 2099'] }] });
  assert.deepEqual(ok, { Q1: ['x'] }, 'página do ano que ainda não existe não é erro');
});
test('premiado fora do universo entra nele', async () => {
  const raiz = pastaNova();
  const f = fontes();
  f.wikidata.universo = async () => new Map([['Q2', { titulo: 'Parceiro', idiomas: 20 }]]);
  await atualizarCarreiras(opcoes(raiz, f));
  assert.ok(ler(raiz, 'pool.json').jogadores.some((j) => j.id === 'Q1'));
});
test('quase ninguém com ficha na Wikipédia: a leitura quebrou, nada é gravado', async () => {
  const raiz = pastaNova();
  const f = fontes();
  f.dumps.en.paginas = async () => new Map();
  await assert.rejects(atualizarCarreiras(opcoes(raiz, f)), /Só 0 de 2 jogadores com ficha/);
  assert.equal(existsSync(join(raiz, 'dados', 'carreiras', 'pool.json')), false);
});
test('escalações do outro robô: só quem entrou em campo, com o nome', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'escalacoes-'));
  mkdirSync(join(raiz, 'dados', 'brutos', 'CAM'), { recursive: true });
  writeFileSync(join(raiz, 'dados', 'brutos', 'CAM', '2013.json'), JSON.stringify({ ano: 2013, partidas: { 9: { data: '2013-07-24', jogadores: [{ id: '1', nome: 'Victor', tit: true }, { id: '2', nome: 'Alecsandro', tit: false, ent: 46 }, { id: '3', nome: 'Giovanni', tit: false }] } } }));
  const [e] = lerEscalacoes(raiz);
  assert.deepEqual([e.nome, e.ano, e.partidas, e.nomes], ['Atlético-MG', 2013, [{ data: '2013-07-24', atletas: ['1', '2'] }], { 1: 'Victor', 2: 'Alecsandro' }]);
});
