import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relatorio } from '../../robo/relatorio.js';

test('relatório lista o time e marca nomes para conferir', () => {
  const md = relatorio([{ sigla: 'CAM', nome: 'Atlético-MG', ano_confiavel: 2017, nota: null,
    temporadas: [{ ano: 2008, competicoes: [{ liga: 'bra.1', nome: 'Brasileirão', jogos: 38, usados: 25 }],
      avisos: [{ tipo: 'jogos-descartados', texto: '13 jogos sem escalação confiável ficaram fora da conta.' }],
      time: [{ id: '1', pos: 'GOL', min: 3000, tit: 33, jogos: 33 }, { id: '77832', pos: 'ATA', min: 2500, tit: 28, jogos: 30 }] }],
    jogadores: { '1': { nome: 'Juninho', outros: [] }, '77832': { nome: 'Fernando Lúcio da Costa', outros: [] } } }]);
  assert.match(md, /^## Atlético-MG \(CAM\) · ano confiável 2017$/m);
  assert.match(md, /^### 2008 · dados parciais$/m);
  assert.match(md, /Brasileirão 25\/38/);
  assert.match(md, /GOL Juninho \(3\.000 min\)/);
  assert.match(md, /⚠ Fernando Lúcio da Costa \(id 77832\)/);
  assert.doesNotMatch(md, /⚠ Juninho/);
});
