// Nascimento dos jogadores (ESPN, athletes/{id}): serve para saber se dois ids são a mesma pessoa.
// Cache em dados/atletas.json: { "id": { "nascimento": "AAAA-MM-DD" | null } }; null = consultado e sem data.

export function nascimentoDoAtleta(atleta) {
  const data = String(atleta?.dateOfBirth ?? '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : null;
}

// Consulta um id por vez. Id que falha (depois das tentativas do cliente) é pulado e não entra no resultado, para ser
// tentado de novo na próxima execução; depois de `maxFalhas` falhas seguidas a ESPN é dada como fora do ar.
// Só 404 e "sem data" viram { nascimento: null }.
export async function consultarNascimentos(ids, cliente, { log = () => {}, maxFalhas = 5 } = {}) {
  const obtidos = {};
  let seguidas = 0;
  for (const id of ids) {
    try {
      obtidos[id] = { nascimento: nascimentoDoAtleta(await cliente.atleta(id)) };
      seguidas = 0;
    } catch (e) {
      log(`Nascimento indisponível (${id}): ${e.message}`);
      if (++seguidas >= maxFalhas) break;
    }
  }
  return obtidos;
}
