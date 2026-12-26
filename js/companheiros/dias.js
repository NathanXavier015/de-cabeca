// Os dias do Companheiros: as contas comuns (js/comum/dias.js) e a numeração deste jogo.
import { diasEntre } from '../comum/dias.js';

export * from '../comum/dias.js';

export const PRIMEIRO_DIA = '2026-12-01';

export const numeroDoDia = (data) => diasEntre(PRIMEIRO_DIA, data) + 1;
