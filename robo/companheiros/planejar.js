// Decide quem é o misterioso de cada dia. O que já foi publicado e já chegou só muda por um "trocar" do dono.
import { diasEntre, numeroDoDia, PRIMEIRO_DIA, somarDias } from '../../js/companheiros/dias.js';
import { criarAcaso, misturarLista } from './sorteio.js';

const SEM_REPETIR = 365;
const DIAS_PRONTOS = 60;

/**
 * @param {{ existentes: Map<string, Object>, hoje: string, ajustes: Object, sorteio: Object, dias?: number }} o
 * @returns {Map<string, Object>}  só os dias novos ou refeitos
 */
export function planejar({ existentes, hoje, ajustes, sorteio, dias = DIAS_PRONTOS }) {
  const ultimo = somarDias(hoje, dias);
  const novos = new Map();
  const completo = (data, desafio) => ({ n: numeroDoDia(data), data, ...desafio });

  // Dia que ainda não chegou e ficou com quatro pistas ganha a quinta assim que a base tiver uma.
  const completarSeDer = (data, pronto) => {
    const desafio = sorteio.completar(pronto);
    if (desafio !== pronto) novos.set(data, desafio);
  };

  // Marcados pelo dono. Os de depois do último dia já são conferidos e ficam reservados.
  const quem = new Map(); // data -> misterioso já decidido
  const marcados = new Map([...ajustes.marcar].filter(([data]) => data > hoje));
  for (const [data, id] of marcados) {
    quem.set(data, id);
    const pronto = existentes.get(data);
    if (pronto?.resposta.id === id && sorteio.vale(pronto)) {
      if (data <= ultimo) completarSeDer(data, pronto);
      continue;
    }
    const pessoa = sorteio.pessoa(id);
    const desafio = pessoa ? sorteio.montar(id, data) : { erro: 'não está na base' };
    if (desafio.erro) throw new Error(`ajustes.csv: ${pessoa?.nome ?? id} em ${data}: ${desafio.erro}`);
    if (data <= ultimo) novos.set(data, completo(data, desafio));
  }

  const pertoDe = (id, data, lista) => [...lista].some(([d, x]) => x === id && d !== data && Math.abs(diasEntre(d, data)) < SEM_REPETIR);
  const faltam = [];
  for (let data = PRIMEIRO_DIA; data <= ultimo; data = somarDias(data, 1)) {
    if (marcados.has(data)) continue;
    const pronto = existentes.get(data);
    const trocado = ajustes.trocar.get(data)?.has(pronto?.resposta.id);
    const caiu = pronto && data > hoje && (pertoDe(pronto.resposta.id, data, marcados) || !sorteio.vale(pronto));
    if (!pronto || trocado || caiu) faltam.push(data);
    else {
      quem.set(data, pronto.resposta.id);
      if (data > hoje) completarSeDer(data, pronto);
    }
  }

  for (const data of faltam) {
    const fora = ajustes.trocar.get(data) ?? new Set();
    const semente = [data, ...fora].join('#');
    const livres = sorteio.misteriosos.filter((id) => !fora.has(id) && !pertoDe(id, data, quem));
    let desafio = null;
    for (const id of misturarLista(livres, criarAcaso(semente))) {
      const d = sorteio.montar(id, semente);
      if (d.erro) continue;
      desafio = d;
      break;
    }
    if (!desafio) throw new Error(`Desafio diário: sem jogador livre para ${data}`);
    quem.set(data, desafio.resposta.id);
    novos.set(data, completo(data, desafio));
  }
  return novos;
}
