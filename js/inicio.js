// Página inicial: diz como está o desafio de hoje. Sem isto (ou sem os dados), os cartões funcionam igual.
import { carregarIndice } from './companheiros/dados.js';
import { hojeEmBrasilia, numeroDoDia } from './companheiros/dias.js';
import { criarHistorico } from './companheiros/historico.js';

try {
  const hoje = hojeEmBrasilia();
  const { ultimo } = await carregarIndice(fetch, 'dados/companheiros/');
  if (hoje <= ultimo) {
    const registro = criarHistorico().ler(hoje);
    const n = `nº ${numeroDoDia(hoje)}`;
    let texto = `Desafio de hoje: ${n}`;
    if (registro?.resultado) texto = registro.resultado.acertou ? 'Você já acertou o de hoje' : 'Você já jogou o de hoje';
    else if (registro?.lances?.length) texto = `Continue o de hoje: ${n}`;
    document.getElementById('hoje').textContent = texto;
  }
} catch { /* fica o texto da página */ }
