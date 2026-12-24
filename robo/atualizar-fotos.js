// Robô das fotos: para cada jogador da base, acha a foto que o Wikidata indica, com autor e licença. Não baixa imagem
// nenhuma: o site mostra a do próprio Wikimedia Commons. O resultado vai para o site pelo robo/preparar-desafios.js.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { criarWikidata } from './carreiras/wikidata.js';
import { criarCommons, enderecoDoArquivo } from './companheiros/commons.js';
import { escolherFoto, fotoEscolhidaAMao, lerAjustesDeFotos } from './companheiros/fotos.js';

const QUEDA_ACEITA = 0.8; // menos que isto do que havia antes é sinal de fonte quebrada

/**
 * @param {{ raiz: string, buscar?: typeof fetch, esperar?: (ms: number) => Promise<void> }} o
 * @returns {Promise<{ total: number, jogadores: number }>}
 */
export async function atualizarFotos({ raiz, ...rede }) {
  const caminho = (nome) => join(raiz, 'dados', 'carreiras', nome);
  const ids = Object.keys(JSON.parse(readFileSync(caminho('jogadores.json'), 'utf8')).jogadores);
  const { trocar, sem } = lerAjustesDeFotos(readFileSync(caminho('fotos.csv'), 'utf8'));
  const indicadas = await criarWikidata(rede).fotos(ids);
  const aMao = [...trocar.values()].map(enderecoDoArquivo);
  const dados = await criarCommons(rede).dados([...[...indicadas.values()].flat(), ...aMao]);

  const jogadores = {};
  for (const id of ids) {
    if (sem.has(id)) continue;
    const foto = trocar.has(id) ? fotoEscolhidaAMao(dados.get(enderecoDoArquivo(trocar.get(id)))) : escolherFoto((indicadas.get(id) ?? []).map((u) => dados.get(u)).filter(Boolean));
    if (foto) jogadores[id] = [foto.arquivo, foto.largura, foto.autor, foto.licenca];
  }

  const total = Object.keys(jogadores).length;
  const antes = existsSync(caminho('fotos.json')) ? Object.keys(JSON.parse(readFileSync(caminho('fotos.json'), 'utf8')).jogadores).length : 0;
  if (total < antes * QUEDA_ACEITA) throw new Error(`As fotos caíram de ${antes} para ${total}: nada foi gravado.`);
  writeFileSync(caminho('fotos.json.tmp'), `{"jogadores":{\n${Object.entries(jogadores).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}}\n`);
  renameSync(caminho('fotos.json.tmp'), caminho('fotos.json'));
  return { total, jogadores: ids.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const r = await atualizarFotos({ raiz: join(dirname(fileURLToPath(import.meta.url)), '..') });
    console.log(`${r.total} jogadores com foto, de ${r.jogadores}.`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
