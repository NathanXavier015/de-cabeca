// Fim da partida: quem era, de onde vem cada pista, sequência e compartilhar.
import { criarRecado, escapar } from '../comum/tela.js';
import { enderecoNaWikipedia, nomeComLink, nomeInteiro } from './pessoa.js';

const jogos = (p) => (p.jogos ? `${p.exato ? '' : '~'}${p.jogos} ${p.jogos === 1 ? 'jogo' : 'jogos'}` : '');

function comoFoi({ acertou, pista, ajuda, chutes }, modo) {
  if (!acertou) return 'Não foi dessa vez.';
  if (modo === 'todas') return `Você acertou no ${chutes}º chute${ajuda ? ', com ajuda dos clubes' : ''}.`;
  return ajuda ? 'Você acertou na última chance, com ajuda dos clubes.' : `Você acertou na ${pista}ª pista.`;
}

function estatisticas({ sequencia, melhor, porPista, ajuda, erros }, resultado) {
  const linhas = [...Object.entries(porPista).map(([k, n]) => [`${k}ª pista`, n, resultado.pista === Number(k)]),
    ['Com ajuda', ajuda, resultado.ajuda], ['Não acertou', erros, !resultado.acertou]];
  const maior = Math.max(...linhas.map(([, n]) => n), 1);
  return `
    <h2>Seu histórico</h2>
    <dl class="numeros">
      <div><dt>Sequência</dt><dd id="sequencia">${sequencia}</dd></div>
      <div><dt>Melhor sequência</dt><dd id="melhor">${melhor}</dd></div>
    </dl>
    <ul class="barras" id="por-pista">${linhas.map(([rotulo, n, agora]) => `
      <li${agora ? ' class="agora"' : ''}><span>${rotulo}</span><i style="--parte: ${n / maior}" aria-hidden="true"></i><b>${n}</b></li>`).join('')}
    </ul>`;
}

/**
 * Monta o fim dentro de `raiz` (substitui o conteúdo).
 * @param {HTMLElement} raiz
 * @param {{ olho: string, desafio: Object, resultado: Object, escudos: Object, fotos: Object, modo: 'uma'|'todas', resumo: Object|null, trocado: boolean, texto: string,
 *   ligacoes: { href: string, texto: string }[], focar: boolean }} o  resumo null = não conta para a sequência (desafio criado)
 */
export function montarFim(raiz, { olho, desafio, resultado, escudos, fotos, modo, resumo, trocado, texto, ligacoes, focar }) {
  const { resposta, pistas } = desafio;
  raiz.innerHTML = `
    <p class="olho">${escapar(olho)}</p>
    <div class="revelado">${fotos.tem(resposta) ? fotos.quadro(resposta, { largura: 330, amplia: true }) : ''}<div>
    <h1 id="titulo" tabindex="-1">Era o ${escapar(nomeInteiro(resposta))}${resultado.acertou ? '!' : '.'}</h1>
    <p class="intro" id="como-foi">${comoFoi(resultado, modo)}</p>
    <p><a id="wikipedia" href="${enderecoNaWikipedia(escapar(resposta.id))}" target="_blank" rel="noopener">Conheça a carreira dele na Wikipédia</a></p>
    </div></div>
    ${trocado ? '<p class="aviso" id="trocado">Este desafio foi corrigido depois que você jogou. Seu resultado continua valendo.</p>' : ''}
    <ol class="pistas reveladas" id="pistas">${pistas.map((p, k) => `
      <li class="pista"><span class="num">${k + 1}</span><span class="cracha">${fotos.quadro(p, { largura: 250, amplia: true })}${escudos.imagem(p.idTime, '')}</span>
        <span class="quem">${nomeComLink(p)}</span>
        <span class="onde">${[p.time, p.periodo].filter(Boolean).map(escapar).join(' · ')}</span>
        <span class="juntos">${jogos(p)}</span></li>`).join('')}
    </ol>
    ${pistas.some((p) => p.jogos && !p.exato) ? '<p class="nota">Jogos em que os dois estiveram no mesmo time. O ~ marca <a href="sobre.html#jogos">estimativa</a>. Os nomes levam à Wikipédia.</p>' : '<p class="nota">Jogos em que os dois entraram em campo pelo mesmo time. Os nomes levam à Wikipédia.</p>'}
    <h2>Compartilhe</h2>
    <div class="share">
      <div id="caixa-texto"><pre id="texto-compartilhar">${escapar(texto)}</pre></div>
      <div class="acoes"><button type="button" id="copiar" class="btn primary"></button><p id="copiado" class="copiado" aria-live="polite"></p></div>
    </div>
    ${resumo ? estatisticas(resumo, resultado) : ''}
    <p class="ligacoes">${ligacoes.map((l) => `<a class="btn" href="${escapar(l.href)}">${escapar(l.texto)}</a>`).join('')}</p>`;
  const $ = (seletor) => raiz.querySelector(seletor);
  ligarCompartilhar({ botao: $('#copiar'), caixa: $('#caixa-texto'), avisar: criarRecado($('#copiado')), texto, rotulo: 'resultado' });
  if (focar) $('#titulo').focus({ preventScroll: true });
}

/** Botão que abre o "compartilhar" do celular, ou copia; se o navegador não deixar, mostra o texto para copiar à mão. */
export function ligarCompartilhar({ botao, caixa, avisar, texto, rotulo, celular: podeAbrir = true }) {
  const celular = podeAbrir && matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function';
  botao.textContent = celular ? 'Compartilhar' : `Copiar ${rotulo}`;
  botao.addEventListener('click', async () => {
    if (celular) {
      try {
        return await navigator.share({ text: texto });
      } catch (e) {
        if (e?.name === 'AbortError') return; // a pessoa fechou
      }
    }
    try {
      await navigator.clipboard.writeText(texto);
      avisar('Copiado! É só colar.');
    } catch {
      const area = document.createElement('textarea');
      area.className = 'texto-copiar';
      area.readOnly = true;
      area.rows = texto.split('\n').length + 1;
      area.value = texto;
      area.setAttribute('aria-label', 'Texto para copiar');
      caixa.replaceChildren(area);
      area.focus();
      area.select();
      avisar('Selecionado: copie o texto.');
    }
  });
}
