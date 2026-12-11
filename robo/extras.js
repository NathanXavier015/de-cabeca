// Jogos que a agenda do clube na ESPN não lista (dados/eventos-extras.csv, colunas
// sigla;ano;liga;id;data). Linhas vazias e as que começam com # são ignoradas.
import { LIGAS, clubePorSigla } from '../js/config.js';

const CABECALHO = 'sigla;ano;liga;id;data';

export function lerExtras(texto) {
  const extras = [];
  const linhas = texto.replace(/^﻿/, '').split(/\r?\n/);
  linhas.forEach((bruta, i) => {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#') || linha === CABECALHO) return;
    const erro = (motivo) => new Error(`eventos-extras.csv, linha ${i + 1}: ${motivo} (${linha})`);
    const partes = linha.split(';').map((p) => p.trim());
    if (partes.length !== 5) throw erro('esperava 5 colunas (sigla;ano;liga;id;data)');
    const [sigla, ano, liga, id, data] = partes;
    if (!clubePorSigla(sigla)) throw erro(`clube desconhecido: ${sigla}`);
    if (!/^\d{4}$/.test(ano)) throw erro(`ano inválido: ${ano}`);
    if (!LIGAS[liga]) throw erro(`liga desconhecida: ${liga}`);
    if (!/^\d+$/.test(id)) throw erro(`id inválido: ${id}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data))) throw erro(`data inválida: ${data}`);
    extras.push({ sigla, ano: Number(ano), liga, id, data });
  });
  return extras;
}

export const extrasDe = (extras, sigla, ano, liga) => (extras ?? []).filter((e) => e.sigla === sigla && e.ano === ano && e.liga === liga);
