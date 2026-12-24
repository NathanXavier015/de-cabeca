// Um mundo de mentira para os testes do Companheiros: X passou por seis clubes (T1 a T6, dois anos em cada) e pela seleção S.
const TIMES = { T1: 2000, T2: 2002, T3: 2004, T4: 2006, T5: 2008, T6: 2010 };
const cheias = (de) => ({ [de]: 38, [de + 1]: 38 });

/** Cada clube tem um famoso com 42 jogos ao lado de X (F1 a F6), a seleção tem F7, e F3 é quem mais jogou com ele. */
export function mundo({ clubes = 6, selecao = true } = {}) {
  const pool = [];
  const jogadores = {};
  const jogos = {};
  const por = (id, p, j, { motivos = ['lido-no-brasil'], nome = `Jogador ${id}`, nasc = 1980, naPool = true, ...resto } = {}) => {
    jogadores[id] = { n: nome, a: nasc, p };
    jogos[id] = j;
    if (naPool) pool.push({ id, nome, nasc, outros: [], motivos, pistas: 5, ...resto });
  };
  const meus = Object.entries(TIMES).slice(0, clubes);
  por('X', { ...Object.fromEntries(meus.map(([t, a]) => [t, `${a}-${a + 1}`])), ...(selecao && { S: 's2000-2009:' }) }, { ...Object.fromEntries(meus.map(([t, a]) => [t, cheias(a)])), ...(selecao && { S: 13 }) });
  meus.forEach(([t, a], k) => {
    const n = t === 'T3' ? 38 : 19;
    por(`F${k + 1}`, { [t]: `${a}-${a + 1}` }, { [t]: { [a]: n, [a + 1]: n } });
  });
  if (selecao) por('F7', { S: 's2005-2012:' }, { S: 6 });
  const times = Object.fromEntries([...Object.keys(TIMES).map((t) => [t, { nome: `Time ${t}`, selecao: false, calendario: t === 'T1' ? 'europa' : 'ano' }]), ['S', { nome: 'Seleção', selecao: true, calendario: 'ano' }]]);
  return { pool, base: { jogadores, separados: [] }, times, jogos: { jogadores: jogos }, por };
}
