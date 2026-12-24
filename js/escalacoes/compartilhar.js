// Texto de compartilhar o resultado e link do desafio.
// Roda no navegador (sem APIs exclusivas do Node).
import { ENDERECO } from '../config.js';
import { formatarTempo } from '../comum/formato.js';

/** Link que abre a tela de Escalações já com o clube e o período do desafio. */
export function linkDoDesafio({ sigla, de, ate }, endereco = ENDERECO) {
  return `https://${endereco}/escalacoes/#clube=${sigla}&de=${de}&ate=${ate}`;
}

export function textoCompartilhar(resultado, clube, endereco = ENDERECO) {
  const { de, ate, acertos, total, tempoMs, temporadas } = resultado;
  const percentual = total ? Math.round((100 * acertos) / total) : 0;
  const periodo = de === ate ? `${de}` : `${de}–${ate}`;
  const grade = temporadas.map((t) => `${t.ano} ${t.vagas.map((v) => (v.acertou ? '🟩' : '⬜')).join('')}`);
  return [
    'De Cabeça · Escalações',
    `${clube.nome} ${periodo} · ${acertos}/${total} (${percentual}%) · ${formatarTempo(tempoMs)}`,
    ...grade,
    linkDoDesafio(resultado, endereco),
  ].join('\n');
}

/** Nome do PNG: de-cabeca-escalacoes-CAM-2016-2018.png */
export const nomeDoArquivo = ({ sigla, de, ate }) => `de-cabeca-escalacoes-${sigla}-${de}-${ate}.png`;
