// As regras de uma partida: chutar times, uma dica só, seis erros. O estado é o que a pessoa fez; o resto se calcula,
// e por isso um gabarito corrigido depois reconta os chutes de quem estava no meio.

export const MAX_ERROS = 6;

/**
 * @param {string[]} times  os do mix
 * @param {{ chutes: string[], dica: string|null, desistiu: boolean }} [antes]  para voltar de onde parou
 */
export function criarPartida(times, antes) {
  const chutes = [...(antes?.chutes ?? [])];
  let dica = times.includes(antes?.dica) ? antes.dica : null;
  let desistiu = antes?.desistiu ?? false;

  const achados = () => chutes.filter((id) => times.includes(id));
  const erros = () => chutes.length - achados().length;
  const completo = () => achados().length === times.length;
  const encerrada = () => desistiu || completo() || erros() >= MAX_ERROS;

  return {
    /** @returns {'certo'|'errado'|'repetido'|'encerrada'} */
    chutar(id) {
      if (encerrada()) return 'encerrada';
      if (chutes.includes(id)) return 'repetido';
      chutes.push(id);
      return times.includes(id) ? 'certo' : 'errado';
    },
    /** @param {string} id  o time da peça tocada @returns {'ok'|'achado'|'usada'|'encerrada'} */
    usarDica(id) {
      if (encerrada()) return 'encerrada';
      if (dica) return 'usada';
      if (chutes.includes(id)) return 'achado';
      dica = id;
      return 'ok';
    },
    desistir() {
      if (!encerrada()) desistiu = true;
    },
    dica: () => dica,
    /** Quantos faltam. null antes da dica e do fim: a tela não tem como mostrar o total. */
    faltam: () => (dica || encerrada() ? times.length - achados().length : null),
    achados,
    erros,
    encerrada,
    resultado: () => (encerrada()
      ? { achados: achados().length, total: times.length, erros: erros(), dica: dica !== null, completo: completo(), desistiu }
      : null),
    estado: () => ({ chutes: [...chutes], dica, desistiu }),
  };
}
