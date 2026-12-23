import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coletarElencos } from '../../../robo/carreiras/elencos.js';

const atleta = (id, nome, jogos, nasc = '1980-03-21T07:00Z') => ({ id, displayName: nome, dateOfBirth: nasc, statistics: jogos === null ? undefined : { splits: { categories: [{ stats: [{ name: 'appearances', value: jogos }] }] } } });
function clienteFalso({ temporadas, falhar = null }) {
  const pedidos = [];
  return { pedidos,
    temporadas: async () => temporadas,
    timesDaTemporada: async (liga, ano) => { pedidos.push(`${liga} ${ano}`); return ['83']; },
    elenco: async (liga, time, ano) => {
      if (falhar === ano) throw new Error('ESPN falhou');
      return { nome: 'Barcelona', atletas: [atleta('1', 'Ronaldinho', 32), atleta('2', 'Reserva', null, null)] };
    } };
}
const ligas = [{ slug: 'esp.1', calendario: 'europa' }];

test('guarda jogos por temporada e a ficha de cada atleta', async () => {
  const cliente = clienteFalso({ temporadas: [2001, 2003, 2004, 2027] });
  const { elencos, atletas } = await coletarElencos({ cliente, guardados: {}, ligas, torneios: [], anoAtual: 2026 });
  assert.deepEqual(elencos, { 'esp.1': { 2003: { 83: { n: 'Barcelona', j: { 1: 32, 2: 0 } } }, 2004: { 83: { n: 'Barcelona', j: { 1: 32, 2: 0 } } } } });
  assert.deepEqual(atletas, { 1: ['Ronaldinho', '1980-03-21'], 2: ['Reserva', null] });
});
test('temporada encerrada não é pedida de novo; as duas últimas sim', async () => {
  const cliente = clienteFalso({ temporadas: [2003, 2024, 2025, 2026] });
  const guardados = { elencos: { 'esp.1': { 2003: {}, 2024: {}, 2025: {} } }, atletas: { 7: ['Antigo', null] } };
  const r = await coletarElencos({ cliente, guardados, ligas, torneios: [], anoAtual: 2026 });
  assert.deepEqual(cliente.pedidos, ['esp.1 2025', 'esp.1 2026']);
  assert.deepEqual(r.atletas[7], ['Antigo', null]);
  assert.deepEqual(r.elencos['esp.1'][2003], {});
});
test('elenco que voltou vazio não apaga o que estava guardado', async () => {
  const cliente = { ...clienteFalso({ temporadas: [2025] }), elenco: async () => ({ nome: 'Barcelona', atletas: [] }) };
  const antes = { 83: { n: 'Barcelona', j: { 1: 10 } } };
  const r = await coletarElencos({ cliente, guardados: { elencos: { 'esp.1': { 2025: antes } }, atletas: {} }, ligas, torneios: [], anoAtual: 2026 });
  assert.deepEqual(r.elencos['esp.1'][2025], antes);
});
test('falha da ESPN interrompe tudo', async () => {
  await assert.rejects(coletarElencos({ cliente: clienteFalso({ temporadas: [2003, 2004], falhar: 2004 }), guardados: {}, ligas, torneios: [], anoAtual: 2026 }), /ESPN falhou/);
});
