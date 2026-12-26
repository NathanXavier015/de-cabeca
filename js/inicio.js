// Página inicial: diz como está o desafio de hoje de cada jogo. Sem isto (ou sem os dados), os cartões funcionam igual.
import { diasEntre, hojeEmBrasilia } from './comum/dias.js';
import { carregarIndice as indiceDoCompanheiros } from './companheiros/dados.js';
import { criarHistorico } from './companheiros/historico.js';
import { carregarIndice as indiceDoMix } from './mix/dados.js';
import { criarHistoricoDoMix } from './mix/historico.js';

const hoje = hojeEmBrasilia();

/** @param {{ lugar: string, indice: Promise<{ primeiro: string, ultimo: string }>, registro: Object|null, rotulo: string, lances: string, venceu: string, verbo: string }} o  lances e venceu: os campos do registro */
async function situar({ lugar, indice, registro, rotulo, lances, venceu, verbo }) {
  try {
    const { primeiro, ultimo } = await indice;
    if (hoje > ultimo) return;
    const n = `nº ${diasEntre(primeiro, hoje) + 1}`;
    let texto = `${rotulo}: ${n}`;
    if (registro?.resultado) texto = `Você já ${registro.resultado[venceu] ? verbo : 'jogou'} o de hoje`;
    else if (registro?.[lances]?.length) texto = `Continue o de hoje: ${n}`;
    document.getElementById(lugar).textContent = texto;
  } catch { /* fica o texto da página */ }
}

situar({ lugar: 'hoje', indice: indiceDoCompanheiros(fetch, 'dados/companheiros/'), registro: criarHistorico().ler(hoje), rotulo: 'Desafio de hoje', lances: 'lances', venceu: 'acertou', verbo: 'acertou' });
situar({ lugar: 'hoje-mix', indice: indiceDoMix(fetch, 'dados/mix/'), registro: criarHistoricoDoMix().ler(hoje), rotulo: 'Mix de hoje', lances: 'chutes', venceu: 'completo', verbo: 'completou' });
