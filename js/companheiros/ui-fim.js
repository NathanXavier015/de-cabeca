// Fim da partida: quem era, de onde vem cada pista, o ingresso para compartilhar, os chutes e o histórico.
import { icone } from '../comum/icones.js';
import { escapar } from '../comum/tela.js';
import { acoesDoResultado, ingresso, ligarResultado } from '../comum/ui-resultado.js';
import { casas, manchete, partesDaManchete, sinaisDosLances } from './compartilhar.js';
import { carregarCredito } from './dados.js';
import { avaliarLances, notaDe } from './palpite.js';
import { enderecoNaWikipedia, nomeComLink, nomeInteiro } from './pessoa.js';
import { listaDeChutes } from './ui-palpites.js';

const CASAS = {
  erro: ['errado', 'errou'], quase: ['errado', 'bom palpite, mas errou'], pulo: ['pulo', 'pulou'],
  acerto: ['certo', 'acertou'], ajuda: ['ajuda', 'acertou com ajuda dos clubes'], vazia: [null, 'não precisou'],
};

const jogos = (p) => (p.jogos ? `${p.exato ? '' : '~'}${p.jogos} ${p.jogos === 1 ? 'jogo' : 'jogos'}` : '');

function comoFoi({ acertou, pista, ajuda, chutes }, modo) {
  if (!acertou) return 'Não foi dessa vez.';
  if (modo === 'todas') return `Você acertou no ${chutes}º chute${ajuda ? ', com ajuda dos clubes' : ''}.`;
  return ajuda ? 'Você acertou na última chance, com ajuda dos clubes.' : `Você acertou na ${pista}ª pista.`;
}

const casa = (tipo, k, rotulo) => `<li class="casa" data-tipo="${tipo}" style="--k: ${k}">${CASAS[tipo][0] ? icone(CASAS[tipo][0]) : `<span aria-hidden="true">${k + 1}</span>`}<span class="so-leitor">${rotulo} ${k + 1}: ${CASAS[tipo][1]}.</span></li>`;

function ingressoDaPartida({ selo, canhoto, resultado, total, modo, sinais }) {
  const [comeco, destaque] = partesDaManchete(resultado, modo);
  const lista = casas(resultado, total, modo, sinais);
  return ingresso({
    jogo: 'Companheiros', selo, canhoto,
    corpo: `<p class="manchete">${comeco ? `${comeco} ` : ''}<b>${destaque}</b></p>
      ${lista.length ? `<ol class="casas">${lista.map((tipo, k) => casa(tipo, k, modo === 'todas' ? 'Chute' : k < total ? 'Pista' : 'Última chance,')).join('')}</ol>` : ''}`,
  });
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
 * @param {{ olho: string, desafio: Object, resultado: Object, lances: (string|null)[], pessoa: (id: string) => Object|null, escudos: Object, fotos: Object, avaliar: Function,
 *   modo: 'uma'|'todas', resumo: Object|null, trocado: boolean, ganhou?: Object|null, selo: string, canhoto: [string, string][], arquivo: string, texto: (sinais: string[]) => string,
 *   ligacoes: { href: string, texto: string }[], focar: boolean }} o
 *   ganhou: a pista que o desafio recebeu depois que a pessoa começou
 *   resumo null = não conta para a sequência (desafio criado); lances vazio = eram de outro desafio (trocado); arquivo: nome do PNG
 */
export function montarFim(raiz, { olho, desafio, resultado, lances, pessoa, escudos, fotos, avaliar, modo, resumo, trocado, ganhou = null, selo, canhoto, arquivo, texto, ligacoes, focar }) {
  const { resposta, pistas } = desafio;
  const total = pistas.length;
  let marcas = new Map();
  const sinais = () => (lances.length ? sinaisDosLances(lances, new Map([...marcas].map(([id, m]) => [id, notaDe(m)])), modo) : []);
  const oIngresso = () => ingressoDaPartida({ selo, canhoto, resultado, total, modo, sinais: sinais() });
  raiz.innerHTML = `
    <p class="olho">${escapar(olho)}</p>
    <div class="revelado">${fotos.tem(resposta) ? fotos.quadro(resposta, { largura: 330, amplia: true }) : ''}<div>
    <h1 id="titulo" tabindex="-1">Era o ${escapar(nomeInteiro(resposta))}${resultado.acertou ? '!' : '.'}</h1>
    <p class="intro" id="como-foi">${comoFoi(resultado, modo)}</p>
    <p><a id="wikipedia" href="${enderecoNaWikipedia(escapar(resposta.id))}" target="_blank" rel="noopener">Conheça a carreira dele na Wikipédia</a></p>
    </div></div>
    ${trocado ? '<p class="aviso" id="trocado">Este desafio foi corrigido depois que você jogou. Seu resultado continua valendo.</p>' : ''}
    ${ganhou ? `<p class="aviso" id="ganhou">Depois que você começou, este desafio ganhou mais uma pista: ${escapar(nomeInteiro(ganhou))} (${escapar(ganhou.time)}). Seu resultado continua valendo.</p>` : ''}
    <ol class="pistas reveladas" id="pistas">${pistas.map((p, k) => `
      <li class="pista"><span class="num">${k + 1}</span><span class="cracha">${fotos.quadro(p, { largura: 250, amplia: true })}${escudos.imagem(p.idTime, '')}</span>
        <span class="quem">${nomeComLink(p)}</span>
        <span class="onde">${[p.time, p.periodo].filter(Boolean).map(escapar).join(' · ')}</span>
        <span class="juntos">${jogos(p)}</span></li>`).join('')}
    </ol>
    ${pistas.some((p) => p.jogos && !p.exato) ? '<p class="nota">Jogos em que os dois estiveram no mesmo time. O ~ marca <a href="sobre.html#jogos">estimativa</a>. Os nomes levam à Wikipédia.</p>' : '<p class="nota">Jogos em que os dois entraram em campo pelo mesmo time. Os nomes levam à Wikipédia.</p>'}
    <h2>Mostre para os amigos</h2>
    <div class="resultado${focar ? ' agora' : ''}">
      <div id="ingresso">${oIngresso()}</div>
      <div class="ao-lado"><p class="muted">O ingresso conta como você foi, sem entregar a resposta.</p>${acoesDoResultado(lances.length ? 'Mostra a resposta e os seus chutes' : '')}</div>
    </div>
    ${lances.some((id) => id && id !== resposta.id) ? '<section id="chutes" class="chutes" aria-label="Seus chutes"></section>' : ''}
    ${resumo ? estatisticas(resumo, resultado) : ''}
    <p class="ligacoes">${ligacoes.map((l) => `<a class="btn" href="${escapar(l.href)}">${escapar(l.texto)}</a>`).join('')}</p>`;
  const $ = (seletor) => raiz.querySelector(seletor);
  const quem = (id) => (id === resposta.id ? resposta : pessoa(id) ?? { id, nome: 'Alguém' });
  const conferir = () => avaliarLances({ lances, desafio, modo }, avaliar);
  const envio = ligarResultado(raiz, {
    texto: () => texto(sinais()), titulo: 'De Cabeça · Companheiros',
    desenho: {
      carregar: () => import('./imagem.js'), arquivo: () => arquivo,
      dados: () => ({ selo, canhoto, partes: partesDaManchete(resultado, modo), casas: casas(resultado, total, modo, sinais()) }),
      detalhes: {
        carregar: () => import('./detalhes.js'),
        dados: async () => ({ selo, comoFoi: manchete(resultado, modo), desafio, lances, modo, marcas: await conferir(), pessoa: quem, foto: fotos.endereco, escudo: escudos.endereco, creditoDe: (id) => carregarCredito(id) }),
      },
    },
  });
  const [chutes, lugarDoIngresso] = [$('#chutes'), $('#ingresso')];
  const desenharChutes = () => { chutes.innerHTML = listaDeChutes({ lances, desafio, marcas, pessoa: quem, foto: (p) => fotos.quadro(p), escudos }); };
  if (chutes) {
    desenharChutes();
    conferir().then((prontas) => {
      marcas = prontas;
      desenharChutes();
      lugarDoIngresso.innerHTML = oIngresso();
      envio.atualizar();
    });
  }
  if (focar) $('#titulo').focus({ preventScroll: true });
}
