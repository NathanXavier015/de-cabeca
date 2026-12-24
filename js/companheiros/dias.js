// Os dias do desafio. Uma data é sempre o texto 'AAAA-MM-DD', no fuso de Brasília. Roda no navegador e no Node.

export const PRIMEIRO_DIA = '2026-12-01';

const DIA = 86400000;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const EM_BRASILIA = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });

const ms = (data) => Date.parse(`${data}T00:00:00Z`);

export function hojeEmBrasilia(agora = new Date()) {
  const p = Object.fromEntries(EM_BRASILIA.formatToParts(agora).map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}`;
}

export const somarDias = (data, n) => new Date(ms(data) + n * DIA).toISOString().slice(0, 10);

export const diasEntre = (a, b) => Math.round((ms(b) - ms(a)) / DIA);

export const numeroDoDia = (data) => diasEntre(PRIMEIRO_DIA, data) + 1;

export function dataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto ?? '') || Number.isNaN(ms(texto))) return false;
  return new Date(ms(texto)).toISOString().slice(0, 10) === texto; // '2027-02-30' viraria 2 de março
}

/** '2027-01-05' -> '5 de janeiro de 2027' */
export function dataPorExtenso(data) {
  const [ano, mes, dia] = data.split('-').map(Number);
  return `${dia === 1 ? '1º' : dia} de ${MESES[mes - 1]} de ${ano}`;
}
