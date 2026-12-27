# Correção dos titulares da ESPN — desenho

Aprovado pelo dono em 27/12/2026 ("Fazer correção ESPN"), depois da explicação: contar só quem jogou, ler as substituições com minuto, baixar de novo uma vez os jogos de 2006 a 2013 e mandar a lista do antes e depois **antes de publicar**.

## Por quê

De 2008 a 2013 a ESPN lista como titulares jogadores que não entraram em campo (linhas `starter=true, active=false`, às vezes o mesmo atleta duas vezes). O robô conta essas linhas, vê 12 a 15 titulares e descarta o jogo: 1.824 jogos de clubes ficam fora da conta. Daí o Flamengo de 2009 com 13 jogos no Brasileirão (fora dos campeões) e o Cruzeiro de 2009 sem temporada. Detalhes e amostras: `.superpowers/pesquisa/reports/Fontes de escalações brasileiras.md`, seção "O robô descarta 1.824 jogos".

## Objetivos

- Titular é quem a ESPN marca como titular **e** ativo (`starter && active`).
- O minuto das trocas vem dos lances do jogo (`keyEvents` do tipo `Substitution`: `participants[0]` entra, `participants[1]` sai, `clock.displayValue` "53'"), do time do clube; o `plays` do roster fica como reserva.
- Baixar de novo, uma vez, os resumos dos jogos concluídos de 2006 a 2013 dos 13 clubes e refazer a extração (~6.000 pedidos à ESPN, com o mesmo cliente educado de sempre).
- Recalcular clubes e campeões e entregar ao dono a lista do antes e depois (por clube e ano: jogos usados, quem entra e quem sai do time, temporadas novas).

## Não-objetivos

Outras fontes (CBF, almanaques); 2006, onde a ESPN não tem a marca (quase nada recuperável); jogos com menos de 11 titulares; jogos de 2006–2007 com 11 titulares e nenhum reserva; anos depois de 2013 (jogos novos passam a usar a regra, os guardados ficam).

## Anti-objetivos

- Nenhum jogo que hoje vale pode deixar de valer; nenhuma temporada publicada pode sumir.
- Nada vai ao ar antes de o dono ver o antes e depois.

## Abordagens

1. **Escolhida:** corrigir a extração e baixar de novo 2006–2013 uma vez, por uma opção do robô.
2. Deduplicar por id sem baixar de novo — descartada: os dados guardados não têm a marca "ativo", e a deduplicação ainda deixava 12 ou 13 titulares (relatório).
3. Baixar de novo todos os anos — descartada: o triplo de pedidos sem ganho; de 2014 em diante a contagem já fecha.
4. Refazer aos poucos pelo robô semanal — descartada: espalharia a revisão por semanas; o dono quer revisar uma vez.

## Regras (decisões do construtor)

- **Titulares:** se as linhas `starter && active` somam 11, vale essa contagem e as linhas com `active === false` são ignoradas. Senão, fica a regra antiga (todas as linhas `starter`), como hoje. Assim nenhum jogo válido hoje deixa de valer.
- **Minutos:** minuto do `keyEvents`; sem ele, do `plays` do roster; sem nenhum, como hoje (titular até 90; reserva sem minuto soma 0).
- **Refazer um jogo guardado:** o novo substitui o antigo só se tiver 11 titulares ou se o antigo não tinha; resumo que não vem (404) mantém o antigo.
- **Opção do robô:** `--refazer-jogos`, junto com `--desde`/`--ate`, baixa de novo os resumos dos jogos concluídos já guardados nos anos coletados. O resto do fluxo é o de sempre (times, campeões, índice).
- **Antes e depois:** comparação dos JSON publicados (`git HEAD`) com os novos, num arquivo para o dono; a ferramenta é descartável (fora do repositório).
- **Página Sobre:** o trecho "hoje faltam 2006 e 2009" passa a refletir o resultado.
- **Efeito colateral:** o robô das carreiras lê os mesmos jogos guardados; na próxima execução dele, os titulares-fantasma deixam de contar (melhora).

## Publicação

Ramo `titulares-espn`. Merge na `main` e envio só depois do sim do dono à lista do antes e depois.
