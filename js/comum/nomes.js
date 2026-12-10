// Correspondência de chutes: sem acento, com apelidos e partes do nome.
// Roda no navegador e no Node (sem APIs exclusivas do Node).

const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'di', 'du', 'del', 'della', 'van', 'von', 'la', 'le', 'y']);

export function normalizar(texto) {
  return String(texto)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function adicionar(mapa, chave, id) {
  let conjunto = mapa.get(chave);
  if (!conjunto) mapa.set(chave, (conjunto = new Set()));
  conjunto.add(id);
}

export function criarIndiceDeChutes(jogadores, ids) {
  const exatos = new Map();
  const parciais = new Map();
  for (const id of ids) {
    const jogador = jogadores[id];
    if (!jogador) continue;
    for (const nome of [jogador.nome, ...(jogador.outros ?? [])]) {
      const normal = normalizar(nome);
      if (!normal) continue;
      adicionar(exatos, normal.replace(/ /g, ''), id);
      const partes = normal.split(' ');
      for (let i = 0; i < partes.length; i++) {
        for (let j = i + 1; j <= partes.length; j++) {
          if (j - i === partes.length) continue; // o nome inteiro já é exato
          const chave = partes.slice(i, j).join(' ');
          if (chave.length < 3) continue;
          if (j - i === 1 && PARTICULAS.has(chave)) continue;
          adicionar(parciais, chave, id);
        }
      }
    }
  }
  return { exatos, parciais };
}

export function resolverChute(indice, texto) {
  const normal = normalizar(texto);
  if (!normal) return { tipo: 'vazio', ids: [] };
  const exato = indice.exatos.get(normal.replace(/ /g, ''));
  if (exato) return { tipo: 'exato', ids: [...exato] };
  const parcial = indice.parciais.get(normal);
  if (!parcial) return { tipo: 'nenhum', ids: [] };
  return { tipo: parcial.size === 1 ? 'parcial' : 'ambiguo', ids: [...parcial] };
}
