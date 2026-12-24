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

**Passagens.** Vêm da ficha lateral do jogador na Wikipédia: a em português para brasileiros, a em inglês para os demais. O que falta em uma se completa com a outra e com o Wikidata (clube, anos, jogos). O Wikidata sozinho não serve: em 2026, Bruno Henrique aparecia nele sem o Flamengo, e Pedro, sem datas. Regras:
- pelo menos 10 jogos pelo clube. Sem o número de jogos, só se as escalações confirmarem ou se ele ficou duas temporadas inteiras;
- a presença é por temporada, no calendário do clube (ano civil ou europeu);
- temporada coberta por outro clube que começou depois (empréstimo, venda) sai. No ano da troca, a presença é **parcial** se houver outra fonte que confirme, ou se a passagem foi de um ano só; senão, é **dúvida**;
- no ano em que o jogador volta de um empréstimo, ou é emprestado e volta, ele só conta se a ESPN ou as escalações o virem em campo (medido: estava no clube em 16% a 43% desses casos);
- dois itens do Wikidata para o mesmo clube refundado contam como um (`juntar` em `excecoes.csv`);
- dois jogadores são companheiros se há uma temporada em que um tem presença inteira e o outro, ao menos parcial, ou se há duas temporadas em comum com dúvida.

**Seleção.** Companheiros são os convocados para o mesmo torneio. Sem torneio em comum, os dois precisam de 10 jogos e de 3 anos em comum. Se as fichas em português e em inglês discordam nos anos, valem só os anos em que concordam: uma delas costuma contar convocação sem jogo ou partida de despedida.

**Conferência com as escalações do Escalações.** Nos clubes que ele cobre, de 2006 em diante, elas mandam: quem entrou em campo conta, quem não entrou cai. Quem jogou só em uma metade do ano tem presença parcial.

**Conferência na ESPN.** Elencos por temporada, com jogos, de 2003 em diante (em várias ligas, só mais tarde). Jogos maiores que zero confirmam a temporada. A ausência derruba a temporada se o jogador continuava no clube na seguinte; se era a última, só deixa a dúvida, porque a ESPN omite quem saiu no meio do ano. Contrato sem data de saída termina quando o jogador some do elenco. Nas ligas que trocaram de calendário no período (Argentina, Uruguai e Rússia), a ausência nunca derruba.

O atleta da ESPN casa com o jogador pela data de nascimento e pelo nome. Como ela às vezes tem duas fichas da mesma pessoa, uma com a data errada, quem sobra casa pelo clube, ano e nome, quando só há um candidato.

**O que é time.** Só times adultos de futebol masculino: ficam de fora base, time B, feminino, futsal, futebol de areia, seleções regionais e militares, e links errados das fichas (cidades, pessoas), pela classe do item no Wikidata.

## Quanto dá para confiar

Medido em dezembro de 2026 contra as escalações reais dos 13 clubes do Escalações, de 2006 a 2025, sem usá-las na montagem:

| Regra | Pares na mesma temporada | Pares que dividiram um jogo |
|---|---|---|
| Fichas e ESPN (ligas cobertas, de 2003 em diante) | 98,9% | 94,2% |
| Só as fichas (o caso das décadas anteriores) | 94,4% | 88,4% |

A base acha 76% dos pares reais (69% só com as fichas): prefere perder um par a inventar um. Nos 13 clubes, as escalações entram como prova e o resultado publicado é o delas.

## Abordagens consideradas

1. **Ficha da Wikipédia, com o Wikidata de reserva e as escalações como conferência (escolhida).** É a fonte que o dono já usa à mão, cobre todas as épocas e é livre.
2. Só Wikidata: foi a primeira versão. Mais simples, mas faltavam passagens inteiras de jogadores atuais do Brasil.
3. Só ESPN: não existe antes de 2001 e tem buracos de clubes e temporadas.
4. Página de cada temporada na Wikipédia: formato diferente por clube e ano. Descartada.

Para os prêmios e as fichas, a cópia mensal oficial da Wikipédia (dumps) em vez da API, que limita pedidos de servidores em nuvem.

## Restrições

As do projeto: sem pacotes, sem build, Node 22, tudo em português, nada pago. O robô usa o `bzip2` do sistema (já presente no `ubuntu-latest`), porque o Node não lê esse formato.

## Arquivos publicados (`dados/carreiras/`)

- `pool.json`: jogadores da pool, nomes aceitos, motivos da entrada e quantas pistas de times diferentes cada um rende.
- `jogadores.json`: todos os jogadores com presença em times da pool e as presenças deles. O site calcula os companheiros a partir daqui, com o mesmo código do robô (`js/comum/companheiros.js`).
- `times.json`: nome e tipo (clube ou seleção).
- `leitura.json` e `espn/`: o que foi coletado, para não consultar de novo o que não muda. Os prêmios são relidos inteiros a cada mês.
- `excecoes.csv`: ajustes manuais: incluir, excluir, ignorar, renomear, separar um par e juntar dois itens do mesmo clube.

## Operação

Robô mensal no GitHub Actions, com testes antes do commit. Se uma fonte falhar, ou se a pool encolher mais de 10%, nada é gravado e o GitHub avisa por e-mail.

## O que fica com quem constrói

Formato compacto dos arquivos, ligas da ESPN consultadas, páginas exatas de cada prêmio, nomes curtos dos times.
