# Companheiros (desafio diário) · Design

Data: 2026-12-24 · Autor das decisões: Nathan (dono do projeto) · Redação: Claude, a partir da conversa de brainstorming.

## Intenção

Segundo jogo do hub. Todo dia há um jogador misterioso, o mesmo para todo mundo, e a pessoa descobre quem é pelos companheiros de carreira dele, cada um de um clube ou seleção diferente. Nasceu de uma brincadeira que o dono faz à mão com os amigos, consultando a Wikipédia. Sucesso: gente voltando todo dia e comparando com os amigos em que pista acertou.

Usa a base de carreiras (`2026-12-23-base-de-carreiras-design.md`).

## Objetivos

- Um desafio por dia, sem o dono precisar fazer nada, com os dias anteriores abertos.
- Pistas só com nomes conhecidos, da menos para a mais reveladora.
- Resultado fácil de compartilhar sem revelar a resposta.
- Página inicial do hub com os dois jogos.

## Fora do escopo (agora)

- **Sala multiplayer e código curto**, que exigem um serviço externo. A criação de desafios por link entrou junto, com desenho próprio: `2026-12-24-criar-desafio-design.md`.
- Ranking entre pessoas (exige servidor), imagem de compartilhar, prévia de link própria, escudos.

## Antiobjetivos

- Pista com jogador que ninguém conhece ("não acertariam no desafio").
- Pista errada, ou desafio com duas respostas certas.
- Desafio que muda depois de publicado.
- Parar no dia em que o dono esquecer ou uma fonte cair.

## Decisões do dono

- Pistas aparecem **uma de cada vez**.
- Clubes escondidos até a **última chance**, quando aparecem como ajuda.
- Pistas só da lista de famosos, com pelo menos 20 jogos juntos.
- A **última pista é o companheiro com mais jogos** ao lado do misterioso.
- No fim, cada pista mostra clube, **período** e jogos juntos.
- O resto do "como", com quem constrói.

## Abordagens

1. **O robô prepara os desafios antes (escolhida; o dono deixou a escolha comigo).** Cada dia vira um arquivo pequeno e fixo. A página é leve, dá para conferir a resposta única antes de publicar, e há reserva se algo falhar. Custo: quem souber procurar nos arquivos acha a resposta.
2. O navegador sorteia na hora. Dispensa preparo, mas baixa a base inteira (1,7 MB comprimida, contra cerca de 90 KB) e os desafios antigos mudariam a cada atualização da base.
3. Escolha manual. Mais curadoria, mas o jogo para quando o dono esquecer.

## Regras do desafio

**Misterioso.** Está na pool e entre os 1.000 mais lidos no Brasil, e rende pelo menos 4 pistas pelas regras abaixo. Hoje são cerca de 450. Não se repete em 365 dias; depois pode voltar, com outras pistas.

Ficam de fora grandes nomes de poucos times ou de quem a base conhece poucos companheiros: Pelé (Santos, Cosmos e Seleção), Zico, Rogério Ceni. Eles continuam podendo ser pista.

**Pistas.** 5, ou 4 quando não há mais times (ver "Quinta pista"). Cada uma é de um clube ou seleção diferente, e ninguém aparece duas vezes. Uma pista precisa:
- estar na lista de famosos (mais lidos no Brasil, lidos recentemente ou famosos no mundo: 1.133 pessoas);
- ter pelo menos **20 jogos juntos** no clube, ou **10** na seleção;
- não ser goleiro, se o misterioso for goleiro: os dois nunca estão em campo ao mesmo tempo.

**Quinta pista.** Pedido do dono em 24/12/2026, ao ver o Neilton com 4: metade dos dias ficava assim. Se quatro times cumprem a regra acima e não há um quinto, entra o famoso de outro clube com mais jogos juntos, desde que tenha **10 a 19**. Ele nunca é a última pista nem ajuda a chegar às quatro obrigatórias. De 84 dias preparados, os de 4 pistas caíram de 40 para 18. Medido nas escalações reais, entre famosos com 10 a 19 jogos estimados, 0,8% nunca jogaram juntos (2,5% só com as fichas).

Um dia futuro com 4 pistas ganha a quinta sozinho quando a base passa a ter uma. Os 5 dias já publicados foram completados à mão, uma vez, e trazem `acrescentada` (o time da pista nova): quem já tinha começado continua com as 4 de antes e vê um aviso no fim.

**Ordem.** A última é, entre todos os companheiros que cumprem isso, o de mais jogos juntos; ele representa o clube dele. As outras são sorteadas e aparecem de menos jogos para mais.

**Resposta única.** Nenhum outro jogador da pool foi companheiro de todas as pistas, pela regra da base. O robô sorteia de novo até conseguir; se não conseguir, passa para outro misterioso.

**Jogos juntos.** Soma das temporadas em comum:
- **exato** nos 13 clubes do Escalações, de 2006 em diante: partidas em que os dois entraram em campo. Só quando os dois foram reconhecidos nas escalações daquele clube; senão, estimativa;
- **estimado** no resto: jogos de um × jogos do outro ÷ 38 na temporada (ou ÷ o maior dos dois, se passar de 38). Os jogos de cada um vêm da ESPN ou da ficha da Wikipédia, divididos pelas temporadas da passagem;
- na seleção, a mesma conta com os jogos por ano e 13 partidas por ano;
- toda estimativa é multiplicada por **1,1**, o ajuste que melhor aproxima a conta das escalações reais;
- temporada em que não é certo que os dois estavam no clube só entra se não houver outra.

Medido contra as escalações reais de 2008 a 2025, com os jogadores reconhecidos nelas: das duplas de famosos com 20 jogos estimados ou mais, 0,1% nunca jogaram juntas (0,3% usando só as fichas, o caso das décadas antigas) e 92% jogaram mesmo 20 ou mais (84% só com as fichas). As fichas antigas não têm como ser conferidas e podem ser piores.

**Período.** As mesmas temporadas da conta acima: "2014/15" no calendário europeu, "2011 e 2012" no de ano civil, "2011 a 2015" a partir de três seguidas. Se houve intervalo, aparecem os dois trechos. Na seleção, os anos em comum.

## Partida

1. A tela mostra a data, o número do desafio e a primeira pista: nome e ano de nascimento (há vários Júnior, Oscar e Danilo). Quando nem o ano separa (há dois Paulinho de 1988), entra também o nome completo.
2. A pessoa digita e escolhe em uma lista que filtra a pool, com o ano de nascimento. Vale o mesmo tratamento de acento e apelido do Escalações. Enter aceita quando só um nome combina.
3. Errou, ou tocou em "Pular", aparece a próxima pista.
4. Errou ou pulou com todas abertas: **última chance**, com o clube de cada pista à vista.
5. Acertou, ou errou a última chance: fim. Na última chance, o botão "Pular" vira "Desistir".

Não gastam chance: repetir um chute e chutar alguém que já é pista. A partida fica salva no navegador: recarregar a página não devolve chance.

**Fim.** Quem era, em que pista acertou, e a tabela de pistas com clube, período e jogos ("~" quando é estimativa). Depois: sequência atual, melhor sequência, quantas vezes acertou em cada pista, compartilhar, link para o dia anterior.

**Compartilhar** (texto, sem revelar nada):

```
De Cabeça · Companheiros nº 36
Acertei na 3ª pista 🟥🟥🟩⬜⬜
https://nathanxavier015.github.io/de-cabeca/companheiros/#dia=2027-01-05
```

Há um quadrado por pista. Na última chance, "Acertei com ajuda 🟥🟥🟥🟥🟥🟨"; sem acertar, "Não acertei 🟥🟥🟥🟥🟥🟥".

## Dias

- O dia vira à **meia-noite de Brasília**, em qualquer fuso. Página aberta de um dia para o outro avisa que há desafio novo, sem interromper a partida.
- `#dia=AAAA-MM-DD` abre um dia. Data futura, anterior ao primeiro ou inválida abre o de hoje.
- **Desafios anteriores:** lista do mais novo ao mais antigo, com o que a pessoa fez em cada um (acertou e em que pista, errou, começou, não jogou).
- A **sequência** conta dias seguidos com acerto (com ajuda também), só de desafios jogados no próprio dia.
- O nº 1 é o de 1º de dezembro de 2026. Assim o jogo estreia com cerca de 30 anteriores.
- Se não houver desafio para hoje, a página diz isso e oferece os anteriores.

## Página inicial do hub

A raiz deixa de redirecionar e mostra os dois jogos, com o nome, uma frase e, no Companheiros, se o de hoje já foi jogado. Endereço antigo na raiz com `#clube=...` continua indo para o Escalações.

## Robô

`robo/preparar-desafios.js`, em workflow próprio, toda semana. Só lê arquivos do repositório: não depende de nenhuma fonte externa. Mantém **60 dias** prontos à frente, então aguenta 8 semanas de falhas. Roda os testes antes do commit e usa o mesmo grupo de concorrência dos outros robôs.

- **Dia que já chegou não muda**, salvo pelo arquivo de ajustes. O robô cria os dias que faltam e só refaz um dia futuro, que ninguém jogou ainda, se a base corrigida mostrar uma pista errada ou uma segunda resposta.
- `dados/companheiros/ajustes.csv`, para o dono (opcional):
  - `marcar;2027-01-29;Q178649;aniversário do Romário`: usa esse jogador nesse dia, se for um dia futuro. Vale mais que o prazo de 365 dias e substitui o que já estava preparado. Se ele não rende 4 pistas com resposta única, o robô falha dizendo por quê;
  - `trocar;2027-02-03;Q123;pista errada`: refaz o desafio daquele dia se a resposta ainda for esse jogador. Antes, corrige-se a base (`excecoes.csv`). Quem já tinha jogado o dia mantém o resultado.
- O sorteio usa a data como semente: rodar de novo com os mesmos dados dá o mesmo resultado.

## Mudanças na base de carreiras

- **`dados/carreiras/jogos.json`**: jogos de cada jogador por time e temporada, já com a escolha entre ESPN e ficha.
- **Posição** (goleiro ou não), do Wikidata, em `pool.json`. Já existe para 4.052 dos 4.078 da pool; sem posição, vale como jogador de linha.
- **Calendário** do time (ano civil ou europeu), em `times.json`.
- **Reconhecer mais gente na ESPN:** passa a valer também o nome da ficha e nome de duas letras. Hoje Jô, Marinho e Dodô não são reconhecidos nas escalações, embora tenham jogado.

## Arquivos publicados (`dados/companheiros/`)

- `dias/AAAA-MM-DD.json`: número, resposta e pistas (nome, nascimento, time, período, jogos, exato ou estimado). O conteúdo vai embaralhado para ninguém ver a resposta sem querer. Não é proteção: não há servidor.
- `indice.json`: primeiro e último dia prontos.
- `nomes.json`: nomes para a lista de chutes: a pool mais as respostas já publicadas, para um desafio antigo nunca ficar sem resposta possível.

## Site

- `/companheiros/`, com `sobre.html`: de onde vêm os dados, o que é "~", erros conhecidos, como avisar de um erro, e os créditos da Wikipédia (CC BY-SA 4.0), exigidos pela licença.
- Mesma identidade, fontes e componentes do Escalações (`css/base.css`), claro e escuro, celular primeiro.
- Teclado e leitor de tela: a lista de chutes segue o padrão de *combobox*, e pista nova é anunciada.

## Restrições

As do projeto: site estático, sem pacotes, sem build, Node 22, tudo em português, nada pago.

## O que fica com quem constrói

Textos de interface não fixados aqui, layout fino, formato interno dos arquivos, como embaralhar.
