// Lista "Seus chutes": quem foi chutado e, para cada pista aberta na hora, se os dois jogaram juntos.
import { icone } from '../comum/icones.js';
import { escapar } from '../comum/tela.js';
import { resumoDaNota, notaDe } from './palpite.js';
import { nomeEmHtml, nomeInteiro } from './pessoa.js';

const MARCAS = { sim: ['certo', 'Jogou com'], nao: ['errado', 'Nunca jogou com'], talvez: ['duvida', 'Talvez tenha jogado com'] };

function marca({ v }, pista, k) {
  const [desenho, frase] = MARCAS[v];
  const texto = escapar(`${frase} ${nomeInteiro(pista)}`);
  return `<li class="sinal" data-v="${v}" title="${texto}"><span aria-hidden="true">${k + 1}</span>${icone(desenho)}<span class="so-leitor">Pista ${k + 1}: ${texto}.</span></li>`;
}

// Só no fim: antes, o clube seria a ajuda da última chance.
function ondeJogaram(marcas, pistas, escudos) {
  const juntos = marcas.flatMap((m, k) => (m.v === 'sim' ? [`<li>${escudos.imagem(m.idTime, '')}<span>${escapar(nomeInteiro(pistas[k]))} <small>${escapar(m.time)}</small></span></li>`] : []));
  return juntos.length ? `<ul class="onde-jogaram" aria-label="Jogou com">${juntos.join('')}</ul>` : '';
}

function linha(id, { pessoa, resposta, pistas, marcas, foto, escudos }) {
  if (id === null) return '<li class="pulou">Pulou</li>';
  const p = pessoa(id);
  const certo = id === resposta;
  const m = marcas.get(id);
  return `<li class="palpite" data-nota="${certo ? 'certo' : notaDe(m ?? null) ?? ''}">${foto(p)}
    <span class="quem">${nomeEmHtml(p)}</span>
    ${m ? `<ul class="sinais">${m.map((x, k) => marca(x, pistas[k], k)).join('')}</ul>` : ''}
    <span class="veredito">${certo ? 'É ele!' : m === undefined ? 'Conferindo…' : resumoDaNota(m)}</span>
    ${m && escudos ? ondeJogaram(m, pistas, escudos) : ''}</li>`;
}

/**
 * @param {{ lances: (string|null)[], desafio: Object, marcas: Map<string, Object[]|null>, pessoa: (id: string) => Object, foto: (p: Object) => string, escudos?: Object }} o
 *   marcas: ainda sem a chave = conferindo; null = sem os dados. Com `escudos`, é o fim do jogo: mostra os clubes e segue a ordem dos chutes
 */
export function listaDeChutes({ lances, desafio, marcas, pessoa, foto, escudos }) {
  if (!lances.length) return '';
  const linhas = lances.map((id) => linha(id, { pessoa, resposta: desafio.resposta.id, pistas: desafio.pistas, marcas, foto, escudos }));
  const legenda = [...marcas.values()].some(Boolean)
    ? `<p class="nota legenda">O número é o da pista. ${icone('certo')} jogou com ela, ${icone('errado')} nunca jogou, ${icone('duvida')} foram do mesmo time, mas não dá para confirmar.</p>` : '';
  return `<h2>Seus chutes</h2><ol class="palpites">${(escudos ? linhas : linhas.reverse()).join('')}</ol>${legenda}`;
}
