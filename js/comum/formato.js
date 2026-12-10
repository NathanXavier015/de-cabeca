// Formatações simples. Roda no navegador (sem APIs exclusivas do Node).

/** Milissegundos -> 'm:ss', arredondando os segundos para baixo. */
export function formatarTempo(ms) {
  const segundos = Math.floor(Math.max(ms, 0) / 1000);
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}
