// Os escudos abertos na tela de criar, com os recortes já feitos: cortar e tapar custam caro, e a montagem redesenha a cada movimento.
import { caixa } from './areas.js';
import { abrirEscudos } from './criado.js';
import { cortar, semAreas } from './pintura.js';

const RECORTES_GUARDADOS = 60;

export function criarAcervo() {
  const abertos = new Map(); // escudo -> { imagem, areas }
  const recortes = new Map(); // escudo e áreas -> { corte, limites }
  let semPartes = { chave: '', tela: null };
  const areasDe = (escudo) => abertos.get(escudo).areas;
  return {
    /** Baixa os que faltam. Rejeita se algum não vier; a próxima chamada tenta de novo. */
    async abrir(escudos) {
      const faltam = [...new Set(escudos)].filter((e) => !abertos.has(e));
      const { imagens, areas } = await abrirEscudos(faltam);
      for (const e of faltam) abertos.set(e, { imagem: imagens.get(e), areas: areas.get(e) });
    },
    areasDe,
    imagemDe: (escudo) => abertos.get(escudo).imagem,
    /** @returns {{ corte: HTMLCanvasElement, limites: number[] }} só as áreas pedidas, e a caixa delas no escudo */
    recorteDe(escudo, areas) {
      const chave = `${escudo}:${areas}`;
      const pronto = recortes.get(chave) ?? { corte: cortar(abertos.get(escudo).imagem, areasDe(escudo), areas), limites: caixa(areasDe(escudo), areas) };
      recortes.delete(chave); // volta para o fim da fila
      recortes.set(chave, pronto);
      if (recortes.size > RECORTES_GUARDADOS) recortes.delete(recortes.keys().next().value);
      return pronto;
    },
    /** A base sem o que foi apagado. */
    baseDe({ base, apagadas }) {
      const chave = `${base}:${JSON.stringify(apagadas)}`;
      if (semPartes.chave !== chave) semPartes = { chave, tela: semAreas(abertos.get(base).imagem, areasDe(base), apagadas) };
      return semPartes.tela;
    },
  };
}
