// Tela de criar um mix: carrega a lista de clubes e guarda a montagem no navegador, para recarregar ou voltar outro dia não perder nada.
// Ela não vai para o endereço: quem copiasse a barra em vez do link entregaria a resposta.
import { localStoragePadrao } from '../comum/armazenamento.js';
import { criarBusca } from '../comum/busca.js';
import { criarAcervo } from './acervo.js';
import { caixa } from './areas.js';
import { idDe, receitaValida } from './criacao.js';
import { enderecoDoEscudo } from './criado.js';
import { carregarEscudosPequenos, carregarFiltros, carregarParaCriar, carregarTimes } from './dados.js';
import { criarFiltros } from './filtros.js';
import { montarCriacao } from './ui-criar.js';

const CHAVE = 'decabeca:mix:montagem';
const guardado = localStoragePadrao();
const erro = document.getElementById('erro-dados');

function lerMontagem() {
  try {
    const receita = JSON.parse(guardado.getItem(CHAVE));
    return receitaValida(receita) ? receita : null;
  } catch {
    return null;
  }
}
function guardarMontagem(receita) {
  try {
    if (receita) guardado.setItem(CHAVE, JSON.stringify(receita));
    else guardado.removeItem(CHAVE);
  } catch { /* sem armazenamento, só se perde ao recarregar */ }
}

async function abrir() {
  erro.hidden = true;
  try {
    const [{ clubes }, escudos, pequenos, filtros] = await Promise.all([carregarTimes(), carregarParaCriar(), carregarEscudosPequenos(), carregarFiltros()]);
    const doTime = new Map(clubes.map((c) => [c[0], c]));
    const temPequeno = new Set(pequenos);
    const nome = (escudo) => doTime.get(idDe(escudo))?.[1] ?? '';
    const acervo = criarAcervo();
    let inicial = lerMontagem();
    if (inicial) {
      const usados = [inicial.base, ...inicial.pecas.map((p) => p.escudo)];
      if (usados.every(nome)) await acervo.abrir(usados);
      const existem = (escudo, lista) => lista.every((k) => k <= acervo.areasDe(escudo).n) && caixa(acervo.areasDe(escudo), lista);
      if (!usados.every(nome) || !inicial.apagadas.every((a) => existem(inicial.base, a)) || !inicial.pecas.every((p) => existem(p.escudo, p.areas))) inicial = null;
    }
    montarCriacao(document.getElementById('criar'), {
      acervo, nome, inicial, oferecidos: escudos.slice(0, 40), aoMudar: guardarMontagem,
      filtros: filtros && criarFiltros(filtros, escudos),
      busca: criarBusca(escudos.map((e) => [e, nome(e), null, doTime.get(idDe(e))[2], null])),
      mini: (escudo) => (temPequeno.has(escudo) ? `../img/times/${escudo}.png` : enderecoDoEscudo(escudo)),
    });
  } catch {
    erro.innerHTML = 'Não foi possível carregar os escudos. Confira a conexão. <button type="button" class="btn">Tentar de novo</button>';
    erro.hidden = false;
  }
}

erro.addEventListener('click', (e) => { if (e.target.closest('button')) abrir(); });
abrir();
