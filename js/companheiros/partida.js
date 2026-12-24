// Regras de uma partida, sem tela. Um lance é o id de quem foi chutado, ou null (pulou).
//
// Modo 'uma': as pistas abrem uma a uma; cada erro ou pulo abre a próxima e, com todas abertas, há uma última chance com os
// clubes à vista. Modo 'todas': tudo aberto desde o início, chutes à vontade; o primeiro pulo mostra os clubes, o segundo desiste.

/**
 * @param {{ resposta: { id: string }, pistas: { id: string }[] }} desafio
 * @param {(string|null)[]} salvos  lances já feitos (para continuar uma partida)
 * @param {'uma'|'todas'} modo
 */
export function criarPartida(desafio, salvos = [], modo = 'uma') {
  const total = desafio.pistas.length;
  const resposta = desafio.resposta.id;
  const lances = [];

  const acertou = () => lances.at(-1) === resposta;
  const perdas = () => lances.length - (acertou() ? 1 : 0);
  const pulos = () => lances.filter((x) => x === null).length;
  const comClubes = () => (modo === 'todas' ? pulos() >= 1 : perdas() >= total);
  const encerrada = () => acertou() || (modo === 'todas' ? pulos() >= 2 : perdas() > total);
  const visiveis = () => (modo === 'todas' ? total : Math.min(total, perdas() + 1));

  function chutar(id) {
    if (encerrada()) return 'encerrada';
    if (lances.includes(id)) return 'repetido';
    if (desafio.pistas.slice(0, visiveis()).some((p) => p.id === id)) return 'pista';
    lances.push(id);
    return acertou() ? 'acerto' : 'erro';
  }

  function pular() {
    if (encerrada()) return false;
    lances.push(null);
    return true;
  }

  for (const lance of salvos) if (lance === null) pular(); else chutar(lance);

  return {
    total,
    modo,
    lances: () => [...lances],
    visiveis,
    ultimaChance: () => comClubes() && !encerrada(),
    clubesVisiveis: () => comClubes() || encerrada(),
    encerrada,
    chutar,
    pular,
    /** @returns {{ acertou: boolean, pista: number|null, ajuda: boolean, chutes: number }|null} */
    resultado() {
      if (!encerrada()) return null;
      const chutes = lances.length - pulos();
      if (!acertou()) return { acertou: false, pista: null, ajuda: false, chutes };
      return { acertou: true, pista: modo === 'uma' && !comClubes() ? perdas() + 1 : null, ajuda: comClubes(), chutes };
    },
  };
}
