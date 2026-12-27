// Tela de criar um mix: carrega a lista de clubes e guarda a montagem no navegador, para recarregar ou voltar outro dia não perder nada.
// O link de continuar (#montagem=…) traz uma montagem de outro lugar. Aberta, ela sai do endereço: quem copiasse a barra em vez do link
// de jogar entregaria a resposta.
import { localStoragePadrao } from '../comum/armazenamento.js';
import { criarBusca } from '../comum/busca.js';
import { criarAcervo } from './acervo.js';
import { caixa } from './areas.js';
import { abrirReceita, escreverMontagem, lerMontagem } from './codigo.js';
import { idDe, receitaValida, temTrabalho } from './criacao.js';
import { enderecoDoEscudo } from './criado.js';
import { carregarEscudosPequenos, carregarFiltros, carregarParaCriar, carregarTimes } from './dados.js';
import { criarFiltros } from './filtros.js';
import { montarCriacao } from './ui-criar.js';

const CHAVE = 'decabeca:mix:montagem';
const guardado = localStoragePadrao();
const erro = document.getElementById('erro-dados');

function lerGuardada() {
  try {
    const receita = JSON.parse(guardado.getItem(CHAVE));
    return receitaValida(receita) ? receita : null;
  } catch {
    return null;
  }
}
function guardar(receita) {
  try {
    if (receita) guardado.setItem(CHAVE, JSON.stringify(receita));
    else guardado.removeItem(CHAVE);
  } catch { /* sem armazenamento, só se perde ao recarregar */ }
}

const codigoDoLink = () => /^#montagem=(.*)$/.exec(location.hash)?.[1] ?? null;

async function abrir() {
  erro.hidden = true;
  try {
    const [{ clubes }, escudos, pequenos, filtros] = await Promise.all([carregarTimes(), carregarParaCriar(), carregarEscudosPequenos(), carregarFiltros()]);
    const doTime = new Map(clubes.map((c) => [c[0], c]));
    const temPequeno = new Set(pequenos);
    const nome = (escudo) => doTime.get(idDe(escudo))?.[1] ?? '';
    const acervo = criarAcervo();
    /** A receita, com os escudos já no acervo; ou null se ela pede um time ou uma parte que não existe. `ler` só roda com eles abertos. */
    const conferir = async (usados, ler) => {
      if (!usados.every(nome)) return null;
      await acervo.abrir(usados);
      const receita = ler();
      const existem = (escudo, lista) => lista.every((k) => k <= acervo.areasDe(escudo).n) && caixa(acervo.areasDe(escudo), lista);
      return receita?.apagadas.every((a) => existem(receita.base, a)) && receita.pecas.every((p) => existem(p.escudo, p.areas)) ? receita : null;
    };
    const guardada = lerGuardada();
    let inicial = guardada && await conferir([guardada.base, ...guardada.pecas.map((p) => p.escudo)], () => guardada);

    const codigo = codigoDoLink();
    if (codigo !== null) {
      const fechada = lerMontagem(codigo);
      const doLink = fechada && await conferir(fechada.escudos, () => abrirReceita(fechada, acervo.areasDe));
      const outra = inicial && temTrabalho(inicial) && escreverMontagem(inicial, acervo.areasDe) !== codigo;
      if (doLink && (!outra || confirm('Já existe outra montagem guardada neste aparelho. Trocar pela do link? A que está aqui se perde.'))) inicial = doLink;
      if (!doLink) {
        erro.textContent = 'Este link de continuar está incompleto ou errado. Confira se ele veio inteiro e abra de novo.';
        erro.hidden = false;
      }
      history.replaceState(null, '', location.pathname + location.search);
    }
    montarCriacao(document.getElementById('criar'), {
      acervo, nome, inicial, oferecidos: escudos.slice(0, 40), aoMudar: guardar,
      filtros: filtros && criarFiltros(filtros, escudos),
      busca: criarBusca(escudos.map((e) => [e, nome(e), null, doTime.get(idDe(e))[2], null])),
      mini: (escudo) => (temPequeno.has(escudo) ? `../img/times/${escudo}.png` : enderecoDoEscudo(escudo)),
    });
  } catch {
    erro.innerHTML = 'Não foi possível carregar os escudos. Confira a conexão. <button type="button" class="btn">Tentar de novo</button>';
    erro.hidden = false;
  }
}

// O link colado com a tela já aberta só troca o fim do endereço, e o navegador não recarrega sozinho.
addEventListener('hashchange', () => { if (codigoDoLink() !== null) location.reload(); });
erro.addEventListener('click', (e) => { if (e.target.closest('button')) abrir(); });
abrir();
