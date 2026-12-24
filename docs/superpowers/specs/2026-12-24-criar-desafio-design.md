# Companheiros: criar desafio · Design

Data: 2026-12-24 · Pedido e regras: Nathan (dono do projeto). Ele pediu para construir e publicar "dentro da arquitetura que é possível hoje" e deixou as dúvidas para Claude decidir; essas decisões estão marcadas com (C).

## Intenção

Quem gosta do desafio diário monta o próprio e manda para os amigos. Complementa `2026-12-24-companheiros-design.md`: mesma base, mesma tela de partida.

## O que o dono pediu

- Escolher o jogador misterioso e montar as pistas abrindo o **elenco de cada time em cada temporada**.
- Clube ou seleção não se repete.
- Quem cria escolhe o modo:
  - **uma pista por vez**: cada palpite abre a próxima, como no diário;
  - **todas abertas**: chuta até acertar, e o resultado conta os chutes.
- Mandar por **link**, com um **código** para compartilhar.
- **Sala multiplayer**, se possível.

## Fora agora, e por quê

Sala ao vivo e código curto (tipo `GALO7`) precisam de um lugar na internet para guardar dados. O site é estático e o dono pediu para não mexer nisso. Se ele quiser, o caminho estudado é o Firebase Realtime Database: plano gratuito sem cartão, até 100 pessoas conectadas ao mesmo tempo.

## Abordagens

1. **O desafio inteiro dentro do código, só com os identificadores (escolhida).** Cerca de 60 letras. Quem abre baixa os arquivos dos times das pistas, uns 5 KB cada. Ninguém consegue pôr texto próprio no site por um link forjado.
2. Nomes, clubes e jogos dentro do link. Dispensa os arquivos, mas o link passa de 300 letras e aceitaria qualquer texto.
3. Baixar a base inteira no navegador (cerca de 2 MB comprimida). Simples, mas pesada para quem só quer jogar.

## Regras (C, salvo o que está acima)

- Misterioso: qualquer jogador da pool. Pistas: de **3 a 5**, para caber Pelé, que só tem três times na base.
- Pista: qualquer companheiro, dentro ou fora da pool. A lista mostra jogos juntos e nível:

| Nível | Quem | Jogos no clube | Na seleção |
|---|---|---|---|
| Muito difícil | fora da pool | 3 a 19 | 2 a 9 |
| Difícil | da pool | 3 a 19 | 2 a 9 |
| Médio | da pool | 20 a 39 | 10 a 19 |
| Fácil | da pool | 40 ou mais | 20 ou mais |
| Muito fácil | famoso | 40 ou mais | 20 ou mais |

  Quem não se encaixa (fora da pool com 20 jogos, por exemplo) aparece sem nível. Dá para escolher qualquer um da lista.
- Temporadas: só as que os dois passaram juntos. Quem chegou depois da saída do misterioso não aparece. Na seleção, a escolha é por competição, com a opção "Todos".
- As pistas entram em ordem de jogos, da menos para a mais reveladora, e podem ser movidas.
- **Aviso de resposta dupla:** se outro jogador da pool jogou com todas as pistas nesses mesmos times, a tela diz quem. Não impede. A tela nunca afirma que a resposta é única, porque só confere os times escolhidos.
- No modo "todas abertas", o botão de ajuda mostra os clubes; o seguinte é "Desistir".
- Resultado de desafio criado fica salvo no aparelho, mas não conta na sequência nem nas estatísticas do diário.
- Código cortado ou digitado errado é recusado com aviso, por um dígito de conferência. O código embaralha a resposta; não é proteção.
- Se a base mudar e a dupla deixar de valer, a pista aparece sem período e sem jogos. Se alguém sumir da base, a tela explica que o desafio não abre mais.

## Telas

- `companheiros/criar.html`: escolher o misterioso, o modo e as pistas; copiar link, copiar código e testar.
- `companheiros/#desafio=CODIGO`: a mesma tela do diário, com "Desafio de um amigo" no lugar da data.
- Na página do jogo: "Criar um desafio" e "Recebeu um código?".

## Dados publicados a mais

- `dados/companheiros/times/Q….json`: nome, calendário, competições e o elenco de cada time (nome, nascimento, presença, jogos por temporada, se é da pool ou famoso).
- `dados/companheiros/carreiras.json`: os times de cada jogador da pool. Só a tela de criar baixa.
- `dados/carreiras/jogos.json` passa a cobrir todos os jogadores publicados, e `torneios.json` traz o nome de cada competição.
