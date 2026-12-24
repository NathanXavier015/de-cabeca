# Companheiros: escudos, apelidos, Wikipédia e estrela · Design

Data: 2026-12-24 · Pedido: Nathan (dono do projeto), depois de testar o jogo publicado. Decisões de Claude marcadas com (C).

## Intenção

O jogo funciona; agora precisa ficar mais bonito e mais fácil de entender.

## O que o dono pediu

1. Tirar o **ano de nascimento**: quase ninguém sabe, e ao lado da pista parece o ano em que os dois jogaram juntos. Para nomes repetidos, **sobrenome ou apelido**.
2. **Link para a Wikipédia** de cada jogador, se for viável.
3. **Escudo** no lugar do nome do time.
4. Ao criar um desafio, um **ícone** (como uma estrela) em quem jogou com o misterioso em mais de um clube.

## Regras (C, salvo o que está acima)

- O complemento só aparece em quem divide o nome com outro jogador. Ordem: apelido escrito à mão, apelido da Wikipédia, sobrenome, nome completo, país. Quem pode ser chutado se distingue só dos outros que podem ser chutados; os demais, de todos.
- O ano continua nos dados, para conferência, e nunca aparece na tela.
- **Durante a partida não há link para a Wikipédia**: a ficha lista os clubes, que são justamente a ajuda da última chance. O link aparece no resultado e na criação.
- O endereço usa o Wikidata, que leva à página em português ou, se não houver, em outra língua. Assim não é preciso guardar 35 mil endereços.
- Na última chance, o escudo substitui o nome; um toque nele mostra o nome. No resultado e na criação, escudo e nome aparecem juntos: ali não é mais adivinhação.
- Seleção usa a bandeira do país. Time sem imagem mostra o nome (partida) ou um escudo cinza (listas).
- Escudo é o atual, mesmo para duplas antigas.
- As imagens ficam guardadas no projeto (`img/times/`), e não puxadas de outro site a cada visita: carregam rápido e não somem.
- A estrela conta seleção como time e mostra ao lado os escudos dos outros times da dupla.

## Abordagens para os escudos

1. **Guardar no projeto, baixadas por robô (escolhida).** Cerca de 11 MB no repositório; cada visita baixa só as que aparecem na tela.
2. Apontar direto para a ESPN. Dispensa guardar, mas a imagem some se o endereço mudar, e cada visitante faria pedidos a outro site.
3. Desenhar escudos genéricos com as cores. Sem dúvida de marca, mas ninguém reconheceria o time.
