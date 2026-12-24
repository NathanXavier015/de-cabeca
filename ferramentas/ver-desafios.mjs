// Mostra os desafios já preparados do Companheiros, com as respostas.
// Uso: node ferramentas/ver-desafios.mjs [DE] [ATE]   (datas AAAA-MM-DD; sem nada, de hoje em diante)
import { readFileSync, readdirSync } from 'node:fs';
import { hojeEmBrasilia } from '../js/companheiros/dias.js';
import { desembaralhar } from '../js/companheiros/embaralho.js';

const pasta = new URL('../dados/companheiros/dias/', import.meta.url);
const [de = hojeEmBrasilia(), ate = process.argv[2] ?? '9999'] = process.argv.slice(2);
for (const arquivo of readdirSync(pasta).sort()) {
  const data = arquivo.slice(0, -5);
  if (data < de || data > ate) continue;
  const { n, resposta, pistas } = desembaralhar(JSON.parse(readFileSync(new URL(arquivo, pasta), 'utf8')).d);
  console.log(`${data} nº ${n}: ${resposta.nome} (${resposta.nasc}, ${resposta.id})`);
  for (const p of pistas) console.log(`   ${p.nome} · ${p.time} ${p.periodo} · ${p.exato ? '' : '~'}${p.jogos} jogos`);
}
