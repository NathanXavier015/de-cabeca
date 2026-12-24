// Formatações simples. Roda no navegador (sem APIs exclusivas do Node).

/** Milissegundos -> 'm:ss', arredondando os segundos para baixo. */
export function formatarTempo(ms) {
  const segundos = Math.floor(Math.max(ms, 0) / 1000);
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}

/** Minutos com separador de milhar pt-BR: 13500 -> '13.500 min'. */
export function formatarMinutos(n) {
  return `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} min`;
}

/** Anos em faixas: [2016, 2017, 2019] -> '2016–2017 e 2019'; [2010, 2012, 2014] -> '2010, 2012 e 2014'. */
export function formatarAnos(anos) {
  const faixas = [];
  for (const ano of [...anos].sort((a, b) => a - b)) {
    const ultima = faixas.at(-1);
    if (ultima && ano === ultima.ate + 1) ultima.ate = ano;
    else faixas.push({ de: ano, ate: ano });
  }
  const textos = faixas.map((f) => (f.de === f.ate ? `${f.de}` : `${f.de}–${f.ate}`));
  return textos.length > 1 ? `${textos.slice(0, -1).join(', ')} e ${textos.at(-1)}` : (textos[0] ?? '');
}

/** Temporadas por extenso: [2011, 2012, 2013] -> '2011 a 2013'; no calendário europeu, '2011/12 a 2013/14'. */
export function formatarTemporadas(temporadas, calendario) {
  const nome = (ano) => (calendario === 'europa' ? `${ano}/${String((ano + 1) % 100).padStart(2, '0')}` : `${ano}`);
  const faixas = [];
  for (const ano of [...temporadas].sort((a, b) => a - b)) {
    if (faixas.at(-1)?.at(-1) === ano - 1) faixas.at(-1).push(ano);
    else faixas.push([ano]);
  }
  const textos = faixas.flatMap((f) => (f.length > 2 ? [`${nome(f[0])} a ${nome(f.at(-1))}`] : f.map(nome)));
  return textos.length > 1 ? `${textos.slice(0, -1).join(', ')} e ${textos.at(-1)}` : (textos[0] ?? '');
}
