# Companheiros: fotos dos jogadores · Design

Data: 2026-12-24 · Pedido: Nathan (dono do projeto): mostrar a foto dos jogadores, como já se faz com os escudos, para ajudar a identificá-los, desde que uma análise mostrasse que é possível. Decisões de Claude marcadas com (C).

## É possível?

Sim, com fotos de uso livre do Wikimedia Commons, indicadas pelo Wikidata.

| Quem | Com foto |
|------|----------|
| 300 mais famosos | 98% |
| 1.000 mais famosos | 90% |
| Todos os que podem ser a resposta (4.078) | 77% |
| Pistas dos 84 dias prontos | 92% |
| Linhas dos elencos na tela de criar | 63% |

As fotos oficiais (ESPN, clubes, agências) têm dono e não podem ser usadas.

## Abordagens

1. **Mostrar direto do Wikimedia Commons (escolhida).** O Commons permite esse uso, com crédito e nos tamanhos padrão dele. O projeto não cresce, e as fotos se renovam sozinhas. Em troca, cada visitante depende de o Wikimedia responder.
2. Guardar no projeto, como os escudos. Mais firme, e daria para centralizar o rosto. Mas são milhares de arquivos, e o Wikimedia só deixa um robô baixar tantos se ele se identificar com um contato. Fica como melhoria, se o dono quiser.
3. Só nos mais famosos, à mão. Pouco para um jogo com 4 mil respostas possíveis.

## Regras (C)

- A foto aparece **durante a partida**, ao lado do nome: o pedido é ajudar a identificar. A camisa às vezes entrega um clube, e tudo bem.
- Se o nome do arquivo cita o misterioso, a foto da pista só aparece no fim.
- No resultado, foto grande do misterioso; nas listas, o escudo vira um selo no canto da foto.
- Nas sugestões do campo, a foto espera a pessoa parar de digitar.
- Tocar na foto amplia e mostra autor, licença e link. Sem autor nos dados, o link da página da foto cumpre o crédito.
- Sem foto, ou se ela não abrir, uma silhueta. A que falhou só é pedida de novo depois de meio minuto. Sem a lista de fotos, o jogo funciona igual.
- O robô descarta estátua, túmulo, figurinha, assinatura e foto muito larga. O dono troca ou tira qualquer uma em `dados/carreiras/fotos.csv`.

## Dados

- `dados/carreiras/fotos.json`: jogador → arquivo, largura, autor, licença (robô semanal).
- `dados/companheiros/fotos.json`: só quem pode ser chutado. A foto dos demais vai no arquivo de cada time.
- `dados/companheiros/creditos/NN.json`: autor e licença, lidos só ao ampliar.
