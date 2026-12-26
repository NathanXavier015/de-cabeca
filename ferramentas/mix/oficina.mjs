// Oficina do Mix de escudos: junta receitas, escudos e nomes que estão nas pastas do projeto.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { abrirImagens } from './imagens.mjs';
import { executar } from './receita.mjs';
import { criarNomes, lerLinhas } from './times.mjs';

export async function abrirOficina(raiz) {
  const texto = (...nome) => readFileSync(join(raiz, ...nome), 'utf8');
  const receita = (numero) => JSON.parse(texto('ferramentas', 'mix', 'receitas', `${numero}.json`));
  const nomes = {
    times: JSON.parse(texto('dados', 'carreiras', 'times.json')),
    apelidos: lerLinhas(texto('dados', 'mix', 'apelidos.csv'), 'time;apelidos;nome'),
    selecoes: lerLinhas(texto('dados', 'mix', 'selecoes.csv'), 'time;pais;apelidos'),
  };
  const nome = criarNomes(nomes);
  const calendario = lerLinhas(texto('dados', 'mix', 'calendario.csv'), 'data;receita');
  const imagens = await abrirImagens();
  const escudo = (arquivo) => join(raiz, 'img', 'mix', 'escudos', arquivo);
  return {
    nomes,
    calendario,
    imagens,
    escudo,
    receita,
    respostas: (numero) => { const r = receita(numero); return [r.base, ...r.pecas.map((p) => p.time)].map((q) => q.split('-')[0]); },
    /** @param {string|Object} qual  o número da receita, ou a própria */
    async montar(qual) {
      try {
        return await executar(typeof qual === 'string' ? receita(qual) : qual, { nome, ler: (arquivo) => imagens.ler(escudo(arquivo)) });
      } catch (erro) {
        throw new Error(`receita ${typeof qual === 'string' ? qual : 'em teste'}: ${erro.message}`);
      }
    },
    fechar: () => imagens.fechar(),
  };
}
