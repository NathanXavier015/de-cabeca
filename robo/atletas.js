// Nascimento dos jogadores (ESPN, athletes/{id}): serve para saber se dois ids são a mesma pessoa.
// Cache em dados/atletas.json: { "id": { "nascimento": "AAAA-MM-DD" | null } }; null = consultado e sem data.

export function nascimentoDoAtleta(atleta) {
  const data = String(atleta?.dateOfBirth ?? '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : null;
}

// Consulta um id por vez. Se a ESPN falhar (depois das tentativas do cliente), devolve o que já veio.
export async function consultarNascimentos(ids, cliente, { log = () => {} } = {}) {
  const obtidos = {};
  for (const id of ids) {
    try {
      obtidos[id] = { nascimento: nascimentoDoAtleta(await cliente.atleta(id)) };
    } catch (e) {
      log(`Nascimentos indisponíveis (${id}): ${e.message}`);
      break;
    }
  }
  return obtidos;
}
