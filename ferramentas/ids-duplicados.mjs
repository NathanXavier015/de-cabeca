// Diagnóstico de ids da ESPN suspeitos (não altera nada; só lista candidatos para revisão manual).
//   node ferramentas/ids-duplicados.mjs [--todos]
// 1. Por clube-temporada: pares de ids que nunca jogam a mesma partida e cujo nome normalizado
//    coincide (ou um é parte do outro) — tipo "competição" se um deles só aparece numa competição,
//    tipo "troca" se os períodos não se cruzam (troca de id no meio do ano), "juntos nunca" nos
//    demais casos (mesmas competições e períodos que se cruzam, mas nunca na mesma partida). Mostra se a fusão
//    mudaria o time. Sem --todos, só temporadas publicadas e só os pares que mudariam o time.
// 2. Ids presentes em dois clubes com jogos sobrepostos no tempo (mais de 45 dias).
// As correções já gravadas em dados/correcoes-ids.csv são aplicadas antes.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIGAS } from '../js/config.js';
import { somarMinutos, escolherTime } from '../robo/escalacao.js';
import { lerCorrecoes, aplicarCorrecoes } from '../robo/correcoes.js';

const raiz = join(fileURLToPath(import.meta.url), '..', '..');
const dados = join(raiz, 'dados');
const todos = process.argv.includes('--todos');
const csv = join(dados, 'correcoes-ids.csv');
const correcoes = lerCorrecoes(existsSync(csv) ? readFileSync(csv, 'utf8') : '');
const indice = existsSync(join(dados, 'indice.json')) ? JSON.parse(readFileSync(join(dados, 'indice.json'), 'utf8')).clubes : {};
const publicada = (sigla, ano) => todos || (indice[sigla]?.anos ?? []).includes(ano);

const norm = (s) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').trim();
const toks = (s) => norm(s).split(/\s+/).filter(Boolean);
const contido = (a, b) => a.length > 0 && a.every((t) => b.includes(t));
const timeDe = (partidas, troca = {}) => escolherTime(somarMinutos(partidas.map((p) => ({
  ...p, jogadores: p.jogadores.map((j) => ({ ...j, id: troca[j.id] ?? j.id })),
}))).values());

const porId = new Map(); // id -> [{sigla, ano, n, d0, d1, nome}]
const linhas1 = [];
for (const sigla of readdirSync(join(dados, 'brutos')).sort()) {
  for (const arq of readdirSync(join(dados, 'brutos', sigla)).filter((f) => /^\d{4}\.json$/.test(f)).sort()) {
    const ano = Number(arq.slice(0, 4));
    const brutos = aplicarCorrecoes(sigla, ano, JSON.parse(readFileSync(join(dados, 'brutos', sigla, arq), 'utf8')), correcoes);
    const partidas = Object.values(brutos.partidas).filter((p) => p.titulares === 11 && LIGAS[p.liga]);
    const info = new Map();
    const juntos = new Set();
    for (const p of partidas) {
      const ids = p.jogadores.map((j) => j.id);
      for (const a of ids) for (const b of ids) juntos.add(`${a}|${b}`);
      for (const j of p.jogadores) {
        let e = info.get(j.id);
        if (!e) info.set(j.id, (e = { id: j.id, nome: '', min: 0, n: 0, d0: p.data, d1: p.data, ligas: new Set() }));
        if (j.nome) e.nome = j.nome;
        e.min += j.sai - j.ent; e.n += 1; e.ligas.add(p.liga);
        if (p.data < e.d0) e.d0 = p.data;
        if (p.data > e.d1) e.d1 = p.data;
      }
    }
    for (const e of info.values()) {
      const lista = porId.get(e.id) ?? [];
      lista.push({ sigla, ano, n: e.n, d0: e.d0, d1: e.d1, nome: e.nome });
      porId.set(e.id, lista);
    }
    if (partidas.length === 0 || !publicada(sigla, ano)) continue;
    const base = timeDe(partidas);
    const L = [...info.values()];
    for (let i = 0; i < L.length; i++) {
      for (let k = i + 1; k < L.length; k++) {
        const [A, B] = L[i].min >= L[k].min ? [L[i], L[k]] : [L[k], L[i]];
        if (juntos.has(`${A.id}|${B.id}`)) continue;
        const ta = toks(A.nome), tb = toks(B.nome);
        if (!(norm(A.nome) === norm(B.nome) || contido(ta, tb) || contido(tb, ta))) continue;
        const soUma = A.ligas.size === 1 || B.ligas.size === 1;
        const disjuntos = A.d1 < B.d0 || B.d1 < A.d0;
        const fundido = timeDe(partidas, { [B.id]: A.id });
        const antes = new Set(base?.map((v) => (v.id === B.id ? A.id : v.id)));
        const depois = new Set(fundido?.map((v) => v.id));
        const entra = [...depois].filter((x) => !antes.has(x));
        const sai = [...antes].filter((x) => !depois.has(x));
        const muda = entra.length + sai.length > 0;
        if (!muda && !todos) continue;
        const nomeDe = (id) => `${info.get(id)?.nome ?? '?'}#${id}`;
        const desc = (e) => `${e.nome}#${e.id} (${e.n}j ${e.min}min ${e.d0}..${e.d1} ${[...e.ligas].join('+')})`;
        linhas1.push(`${sigla} ${ano} [${disjuntos ? 'troca' : soUma ? 'competição' : 'juntos nunca'}] ${desc(A)} ~ ${desc(B)}`
          + (muda ? ` | muda o time: entra ${entra.map(nomeDe).join(', ') || '-'}; sai ${sai.map(nomeDe).join(', ') || '-'}` : ' | não muda o time'));
      }
    }
  }
}
console.log(`# 1. Mesmo nome, ids diferentes no mesmo clube-ano (${linhas1.length})`);
for (const l of linhas1) console.log(l);

console.log('\n# 2. Mesmo id em dois clubes com jogos sobrepostos');
const DIA = 86400000;
for (const [id, lista] of porId) {
  for (let i = 0; i < lista.length; i++) {
    for (let k = i + 1; k < lista.length; k++) {
      const a = lista[i], b = lista[k];
      if (a.sigla === b.sigla || a.n < 3 || b.n < 3) continue;
      const sobre = Math.min(Date.parse(a.d1), Date.parse(b.d1)) - Math.max(Date.parse(a.d0), Date.parse(b.d0));
      if (sobre > 45 * DIA) console.log(`${id} ${a.nome || b.nome}: ${a.sigla} ${a.ano} (${a.n}j ${a.d0}..${a.d1}) x ${b.sigla} ${b.ano} (${b.n}j ${b.d0}..${b.d1})`);
    }
  }
}
