# Campeões brasileiros no Escalações — desenho

Aprovado pelo dono em 26/12/2026.

## Intenção

Um 14º "time" no Escalações, **Campeões brasileiros**, para quem acompanha o Brasileirão inteiro e não só um clube.
Funciona como os outros 13 (escolher período, chutar nomes contra o relógio, fim de jogo, imagem, link de desafio),
mas cada ano traz o time do **campeão brasileiro daquele ano**, e os 11 saem **só dos minutos no Brasileirão**
(sem Copa do Brasil, estadual, Libertadores etc.).

## Regras

- Os 11 de cada ano: mesma regra dos clubes (goleiro com mais minutos + 10 de linha com mais minutos; desempate por
  titularidades e nome), contando apenas as partidas `bra.1` do clube campeão com 11 titulares identificados.
- Mínimo de 20 jogos válidos do Brasileirão (`MIN_JOGOS_VALIDOS`); abaixo disso o ano fica de fora.
  Hoje isso tira São Paulo 2006 (19) e Flamengo 2009 (13), por causa da falha de contagem de titulares da ESPN
  (relatório de fontes); quando ela for corrigida, os anos entram sozinhos.
- Os ids de jogadores usam as correções do clube campeão (CSV e fusões automáticas), como no time do próprio clube.
  O time do clube no jogo normal não muda.
- Temporada publicada nunca some (vale também para este time).
- Homônimos entre campeões diferentes ganham o detalhe (posição e nascimento; sem nascimento, os anos).

## O que o jogador vê

- Escolha: depois dos 13 clubes, o botão "Campeões brasileiros", com um troféu desenhado no lugar do escudo, e uma nota
  dizendo que só valem jogos do Brasileirão.
- Partida e gabarito: cada cartão mostra o ano, o escudo e o nome do campeão ("2019 · Flamengo"); a linha de
  competições mostra só o Brasileirão.
- Fim de jogo, imagem para compartilhar e link de desafio: como nos clubes, com o troféu e "Campeões brasileiros".
- Página Sobre: um parágrafo com a regra.

## Lista de campeões

- `dados/campeoes.csv` (`ano;sigla`), com 2006–2025 conferidos à mão.
- O robô acrescenta o ano seguinte quando a tabela do Brasileirão na ESPN está completa (todos os times com
  2 × (n − 1) jogos): o 1º colocado. Se o 1º não for um dos 13 clubes, o ano fica de fora e o robô avisa no log.
  Falha da ESPN aqui não para o robô.
- Um ano só é publicado quando todos os jogos do Brasileirão do campeão já estão concluídos nos brutos.

## Abordagens consideradas

1. **Escolhida: o robô publica um arquivo próprio** (`dados/clubes/CBR.json`, sigla interna `CBR`, três letras como as
   outras), montado dos brutos dos clubes campeões filtrados para `bra.1`. O site trata como mais um time, com o
   campeão em cada temporada.
2. Montar no navegador a partir dos arquivos dos clubes: descartada, porque os arquivos publicados não têm os minutos
   separados por competição.
3. Recalcular tudo por competição em todos os arquivos: descartada, aumenta muito os arquivos sem necessidade.

## Fora do escopo

- Coletar clubes fora dos 13 (se um dia um deles for campeão, o ano fica de fora).
- A correção da contagem de titulares da ESPN (decisão separada, ainda sem o sim do dono).
