# Base de carreiras · Design

Data: 2026-12-23 · Autor das decisões: Nathan (dono do projeto) · Redação: Claude, a partir da conversa de brainstorming.

## Intenção

O próximo jogo do hub mostra companheiros de carreira de um jogador misterioso, cada um de um clube ou seleção diferente, e pede que a pessoa descubra quem ele é. Haverá um desafio por dia (com acesso aos anteriores) e um criador de desafios. Antes do jogo vem a **base**: quem são os jogadores e quem jogou com quem. Este documento cobre só a base. O jogo diário e o criador são os passos seguintes, nesta ordem, com desenho próprio.

A base é separada da do Escalações: aquela tem 13 clubes e minutos por partida; esta precisa do futebol mundial e só de saber quem estava em cada elenco.

## Objetivos

- Uma **pool** de jogadores conhecidos no mundo e no Brasil, a maior que for viável.
- Para cada jogador da pool, os companheiros por clube e seleção, por temporada.
- Atualização automática e gratuita, sem depender do dono.

## Fora do escopo (agora)

- Telas, regra das pistas, desafio diário, link de desafio e tela inicial do hub.
- Futebol feminino: a pool é masculina (minha escolha; muda na consulta do universo).

## Antiobjetivos

- Lista de famosos mantida à mão.
- Companheiro falso: dizer que dois jogadores foram colegas quando não foram estraga o desafio. Na dúvida, o par fica de fora.
- Fonte paga ou que proíbe robôs (vale a lista do design do Escalações).

## Decisões do dono

- **Fama, faixa 4:** os 1.000 mais lidos no Brasil ou os 400 mais famosos do mundo.
- **Prêmios:** todo premiado entra, sem mínimo de fama ("manter a maior base possível").
- **Fontes em inglês** para tudo que não for futebol brasileiro; em português para o Brasil.
- **Companheiro** é quem estava no elenco do mesmo clube na mesma temporada. Quem tem 0 jogos pelo clube não conta.

## Como cada coisa é medida

**Fama no Brasil.** Leituras da Wikipédia em português entre 22h e meia-noite de Brasília, quando Portugal dorme, somadas em 3 noites por ano desde 2016. Vale a média do logaritmo, para um pico isolado não bastar. Entram os 1.000 primeiros. Entram também os 500 primeiros das 6 noites mais recentes, para jogadores que surgiram agora (acréscimo meu).

**Fama no mundo.** Número de idiomas com artigo sobre o jogador: os 400 primeiros.

**Prêmios** (lista completa em `robo/carreiras/config.js`):
- Bola de Ouro, com todos os votados de cada ano desde 1956; melhor do mundo, FIFPRO, FIFA 100, Golden Boy, Kopa e Yashin;
- seleção da Copa e da Euro, seleção da Champions, Equipe do Ano da UEFA, ESM, seleções da Premier League, La Liga, Serie A e Ligue 1;
- artilheiros de Copa, Euro, Copa América, Champions, Liga Europa, Recopa, Libertadores e Sul-Americana, Chuteira de Ouro europeia e artilheiros das ligas nacionais principais;
- Bola de Prata, Craque do Brasileirão, artilheiros do Brasileirão e da Copa do Brasil, Rei e Seleção da América;
- convocados do Brasil para Copas e campeões do mundo de qualquer país.

Prêmio de técnico não conta.

**Mínimo de carreira.** Só entra na pool quem tem presença confirmada em pelo menos 3 times adultos. Isso tira celebridades com ficha de "futebolista" (Jason Statham, O. J. Simpson) e técnicos sem carreira relevante de jogador.

**Passagens.** Vêm do Wikidata (clube, anos, jogos). Regras, medidas contra as escalações reais dos 12 clubes brasileiros:
- pelo menos 10 jogos pelo clube. Sem o número de jogos, só se a ESPN confirmar;
- a presença é por temporada, no calendário do clube (ano civil ou europeu);
- temporada coberta por outro clube que começou depois (empréstimo, venda) sai; se o outro clube só encosta no ano, ela vira **parcial**;
- dois jogadores são companheiros se há uma temporada em que um tem presença inteira e o outro, ao menos parcial;
- passagem europeia que começa e termina no mesmo ano pode ser de qualquer das duas temporadas: só vale com quem esteve nas duas.

**Seleção.** Companheiros são os convocados para o mesmo torneio. Sem torneio em comum, os dois precisam de 10 jogos e de 3 anos em comum.

**Conferência na ESPN.** Elencos por temporada, com jogos, de 2003 em diante (em várias ligas, só mais tarde). Jogos maiores que zero confirmam a temporada. A ausência só derruba a temporada se o jogador continuava no clube na seguinte, porque a ESPN omite quem saiu no meio do ano. Nas ligas que trocaram de calendário no período (Argentina, Uruguai e Rússia), a ausência nunca derruba.

## Abordagens consideradas

1. **Wikidata como base, ESPN como conferência (escolhida).** Cobre todas as épocas, é livre (CC0) e a ESPN corrige os casos recentes.
2. Só Wikidata: mais simples, mas deixa passar contratados que não jogaram (Coutinho na Inter de 2008).
3. Só ESPN: não existe antes de 2001 e tem buracos de clubes e temporadas.
4. Página de cada temporada na Wikipédia: formato diferente por clube e ano. Descartada.

Para os prêmios, a cópia mensal oficial da Wikipédia (dumps) em vez da API, que limita pedidos de servidores em nuvem.

## Restrições

As do projeto: sem pacotes, sem build, Node 22, tudo em português, nada pago. O robô usa o `bzip2` do sistema (já presente no `ubuntu-latest`), porque o Node não lê esse formato.

## Arquivos publicados (`dados/carreiras/`)

- `pool.json`: jogadores da pool, nomes aceitos, motivos da entrada e quantas pistas de times diferentes cada um rende.
- `jogadores.json`: todos os jogadores com presença em times da pool e as presenças deles. O site calcula os companheiros a partir daqui, com o mesmo código do robô (`js/comum/companheiros.js`).
- `times.json`: nome e tipo (clube ou seleção).
- `leitura.json` e `espn/`: o que foi coletado, para não consultar de novo o que não muda. Os prêmios são relidos inteiros a cada mês.
- `excecoes.csv`: ajustes manuais: incluir, excluir, renomear e separar um par.

## Operação

Robô mensal no GitHub Actions, com testes antes do commit. Se uma fonte falhar, ou se a pool encolher mais de 10%, nada é gravado e o GitHub avisa por e-mail.

## O que fica com quem constrói

Formato compacto dos arquivos, ligas da ESPN consultadas, páginas exatas de cada prêmio, nomes curtos dos times.
