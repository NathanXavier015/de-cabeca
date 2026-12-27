# Operação do robô

## Como funciona
O workflow "Atualizar dados" (`.github/workflows/atualizar-dados.yml`) roda no GitHub Actions toda segunda-feira às 09:17 UTC e, de 15 a 31 de dezembro, todos os dias. Ele executa `node robo/atualizar.js`, que consulta a ESPN, grava os dados brutos em `dados/brutos/`, recalcula `dados/clubes/*.json` e `dados/indice.json`, roda `npm test` e, se algo mudou, faz commit como `github-actions[bot]` e envia ao repositório. Tudo usa só runners gratuitos do GitHub e o `GITHUB_TOKEN` padrão.

Toda execução grava `dados/ultima-execucao.json`, então sempre há um commit novo mesmo sem mudança nos dados.

### Quando uma temporada aparece
Uma temporada só é publicada se tiver pelo menos 20 jogos válidos (partidas com exatamente 11 titulares) **e** estiver encerrada. O mínimo de 20 jogos vale sempre, inclusive depois de 1º de março.

"Encerrada" significa:
- de 15 de dezembro em diante: nenhum evento pendente (agendado ou em andamento) com data de hoje menos 30 dias em diante. Eventos pendentes mais antigos que 30 dias são ignorados. Por isso há execução diária de 15 a 31 de dezembro;
- ou, em qualquer caso, a partir de 1º de março do ano seguinte. Ela entra na primeira execução do robô em 1º de março ou depois (as semanais caem às segundas-feiras).

Antes de 15 de dezembro a temporada do ano não é publicada. Temporadas já publicadas nunca desaparecem: se faltarem os dados brutos de uma delas, o robô aborta com erro em vez de removê-la.

## Rodar à mão
No GitHub: Actions, "Atualizar dados", "Run workflow". O campo "argumentos" é opcional. Exemplos:
- `--clubes CAM,FLA`
- `--clubes CAM --desde 2007 --ate 2026`
- `--sem-coleta` (só recalcula a partir dos brutos, sem consultar a ESPN)
- `--refazer-jogos` (junto com `--desde`/`--ate`: baixa de novo o resumo dos jogos já guardados nesses anos; veja "Titulares de cada jogo")
- `--hoje 2026-12-20` (simula a data; só local, o Actions recusa)

Localmente: `node robo/atualizar.js [mesmos argumentos]`.

## Quando falha
Um único erro da ESPN (depois das tentativas automáticas) aborta a execução inteira. Localmente, os dados brutos já coletados antes do erro ficam gravados (servem para retomar de onde parou); no Actions nada é commitado. Basta esperar a próxima execução agendada, que tenta de novo, ou rodar à mão. O GitHub envia e-mail quando o workflow falha.
1. Abra o log da execução em Actions e leia a mensagem de erro.
2. Se foi instabilidade da ESPN, rode de novo.
3. Se a ESPN mudou o formato, baixe uma nova amostra, atualize os arquivos de exemplo em `testes/fixtures/espn/` e ajuste `robo/extrair.js` até os testes passarem.

## Corrigir um nome
Edite `dados/apelidos.csv` (colunas `id_espn;apelido;outros`; `outros` são nomes aceitos a mais, separados por `|`). Depois rode com `--sem-coleta` ou espere a próxima execução.

## Corrigir um id da ESPN
A ESPN às vezes registra o mesmo jogador com dois ids (feeds de Libertadores 2007, Sul-Americana 2006 e Mundial de Clubes, ou troca de id no meio do ano) e às vezes usa um id para dois jogadores. Isso muda o time, porque os minutos ficam divididos ou somados errado. Para corrigir, edite `dados/correcoes-ids.csv` (colunas `sigla;ano;id_origem;id_destino`; `ano` pode ser `*` para todas as temporadas do clube; linhas com `#` são comentários):
- fusão: `GRE;2007;96435;78961` faz o id `96435` contar como `78961` naquele clube-ano. Vale o nome da ESPN do id de destino;
- separação: `FLA;2008;113878;113878-FLA` dá um id próprio ao jogador do Flamengo em 2008 (prefira uma linha por ano em que o id foi conferido, em vez de `*`, para não pegar temporadas futuras). Use `<id>-<SIGLA>` ou `<id>-<SIGLA><ano>`; o nome vem do id de origem e o apelido se põe em `dados/apelidos.csv` com o id novo. Ids com hífen não são consultados no Wikidata.

Numa partida em que os dois ids aparecem juntos, nada é reescrito (seriam jogadores diferentes). Para achar candidatos, rode `node ferramentas/ids-duplicados.mjs` (`--todos` mostra também os pares que não mudam o time e as temporadas não publicadas) e confira cada um antes de incluir. Depois rode com `--sem-coleta` e regenere o relatório de conferência.

## Homônimos no mesmo clube
Dois ids da ESPN com o mesmo nome (normalizado) no mesmo clube são juntados automaticamente quando têm a mesma data de nascimento e nunca aparecem no mesmo jogo do clube; vale o id com mais jogos. A data vem de `athletes/{id}` da ESPN e fica em `dados/atletas.json` (`{"id": {"nascimento": "AAAA-MM-DD" | null}}`, `null` = consultado e sem data). Depois de publicar, o robô consulta só os ids que ainda não estão no cache (com `--sem-coleta` também), no máximo 500 por execução (o resto fica para a próxima): a união dos pares de homônimos que podem ser a mesma pessoa (mesmo nome no clube, nunca no mesmo jogo e com uma temporada em comum, mesmo fora do XI) com os homônimos dos jogadores publicados. Id que falha é pulado (e tentado de novo depois); a ESPN é dada como fora do ar após 5 falhas seguidas, e o robô segue com o cache. Data que dá menos de 15 anos na primeira aparição do jogador em qualquer clube é ignorada. Ids com hífen (separações) não são consultados. As linhas de `dados/correcoes-ids.csv` têm precedência: nada é fundido contra elas nem com id separado. Os homônimos que sobram ganham `detalhe` em `jogadores` ("defensor, n. 2000", ou "defensor, 2012–2013 no clube" se não há data), que o site mostra depois do nome. Para refazer uma data, apague a entrada do id em `dados/atletas.json`.

## Campeões brasileiros

O time `CBR` (`dados/clubes/CBR.json`) traz, em cada ano, o time do campeão brasileiro, só com os jogos do Brasileirão (`bra.1`) desse clube e as mesmas correções de ids do clube. A lista fica em `dados/campeoes.csv` (`ano;sigla`; linhas com `#` são comentários). A cada execução o robô pede a tabela do Brasileirão do ano seguinte ao último da lista (`site.api.espn.com/apis/v2/sports/soccer/bra.1/standings?season=ANO`) e acrescenta o 1º colocado quando todos os times já têm turno e returno completos. Se o 1º não for um dos 13 clubes, ou a tabela falhar, o ano não entra e o robô avisa no log, sem parar. Um ano só aparece com 20 jogos válidos do Brasileirão e com todos os jogos do campeão concluídos. Para corrigir um campeão, edite o CSV e rode `npm run atualizar -- --sem-coleta`.

## De onde vêm os jogos de um clube
Os jogos de cada clube, liga e ano vêm de três fontes, somadas na coleta (a agenda vence em id repetido; o resto do fluxo é igual: resumo, titulares, regra do 404 recente):
1. **Agenda do clube** (`teams/<id>/schedule`).
2. **Placar anual da liga** (`<liga>/scoreboard?dates=AAAA&limit=1000`), que completa a agenda quando ela omite jogos (caso: Carioca 2025, Mineiro 2023 e Libertadores 2006). Entram só os eventos em que o time do clube aparece (pelo id ESPN, nunca pelo nome). Nas ligas nacionais e estaduais vale o `season.year` do evento (consulta `dates=ANO` e `dates=ANO+1`, este só se não passar do ano de hoje); nas continentais vale o ano da data do evento (consulta só `dates=ANO`). Um id já guardado nos brutos do ano anterior ou do seguinte do mesmo clube não entra de novo. Custo: cerca de 2 a 3 requisições por liga e ano coletado.
3. **Jogos extras** (`dados/eventos-extras.csv`), para o que nem o placar anual traz (veja abaixo).

### Titulares de cada jogo
Um jogo só entra na conta dos minutos com 11 titulares. Titular é quem a ESPN marca como titular e ativo (`starter` e `active`), quando isso fecha 11: de 2008 a 2013 ela lista como titulares jogadores que não entraram (`active: false`, às vezes o mesmo atleta duas vezes). Se os ativos não fecham 11, vale a contagem antiga (todas as linhas de titular). O minuto das trocas vem dos lances do jogo (`keyEvents` do tipo `Substitution`: o primeiro participante entra, o segundo sai); sem lance, do `plays` de cada jogador no elenco; sem nenhum, titular fica até 90 e reserva soma 0. Os brutos guardam só o jogo já extraído, então uma mudança nessa regra só vale para jogos antigos com `--refazer-jogos` (ex.: `node robo/atualizar.js --desde 2006 --ate 2013 --refazer-jogos`, cerca de uma hora para os 13 clubes): o jogo novo substitui o guardado só se tiver 11 titulares ou se o guardado não tinha, e resumo que não vem mantém o guardado.

### Jogos extras
Às vezes a agenda do clube na ESPN (`teams/<id>/schedule`) não lista uma competição inteira (caso: Série B 2015 do Botafogo), embora o placar diário da liga e os resumos dos jogos existam. Esses jogos entram por `dados/eventos-extras.csv` (colunas `sigla;ano;liga;id;data`, data `AAAA-MM-DD`; linhas com `#` são comentários; uma linha inválida aborta o robô informando o número da linha). Na coleta, os extras do clube, ano e liga somam-se à agenda; se o mesmo id vier nos dois, vale a agenda. O resto do fluxo é igual (resumo, titulares, regra do 404 recente).

Para achar as linhas, rode `node ferramentas/buscar-eventos.mjs SIGLA LIGA DE ATE`, por exemplo `node ferramentas/buscar-eventos.mjs BOT bra.2 2015-04-01 2015-12-31`. Ela varre o placar da liga dia a dia, fica só com os jogos do time (pelo id ESPN do clube) e imprime as linhas CSV; confira a contagem (a Série B tem 38 jogos) e cole em `dados/eventos-extras.csv`. Depois rode `node robo/atualizar.js --clubes BOT --desde 2015 --ate 2015` e regenere o relatório de conferência.

## Adicionar um clube
1. Inclua uma entrada em `CLUBES` (`js/config.js`) e o escudo em `img/`. Exemplos: Bahia, id ESPN `9967`, estadual `bra.camp.baiano` (se o código existir na ESPN); Bragantino, id `6079`, `bra.camp.paulista`.
2. Atualize também `testes/dados.test.js`, que confere os 13 clubes: sem isso, a primeira execução do robô falha no `npm test` do workflow.
3. Rode `--clubes BAH --desde 2006 --ate <ano>` (use a sigla do clube novo).

## Agendamentos desligados
Em repositórios públicos o GitHub desliga os agendamentos após 60 dias sem atividade. O commit de registro (`dados/ultima-execucao.json`) evita isso. Se acontecer mesmo assim, reative o workflow na aba Actions.

# Base de carreiras (quem jogou com quem)

Usada pelo Companheiros, o jogo do jogador misterioso. O workflow "Atualizar carreiras" (`.github/workflows/atualizar-carreiras.yml`) roda no dia 6 de cada mês e executa `node robo/atualizar-carreiras.js`. Leva cerca de uma hora, quase toda baixando as fichas da Wikipédia (o limite do workflow é de duas). O desenho completo está em `docs/superpowers/specs/2026-12-23-base-de-carreiras-design.md`.

## O que ele consulta
1. **Wikidata**: quem são os jogadores, nomes, torneios e prêmios de seleção, e carreiras que faltam na Wikipédia.
2. **Dumps da Wikimedia**: a ficha de cada jogador (clubes, anos e jogos), as páginas de prêmio (em inglês; em português para o futebol brasileiro) e as leituras da Wikipédia em português. Usa o `bzip2` do sistema.
3. **ESPN**: elencos por temporada, de 2003 em diante. Temporada encerrada é coletada uma vez só; as duas mais recentes, todo mês.
4. **Escalações do outro robô** (`dados/brutos/`): quem entrou em campo pelos clubes brasileiros, de 2006 em diante.

Os arquivos ficam em `dados/carreiras/`. `pool.json`, `jogadores.json`, `times.json`, `jogos.json` (jogos por temporada) e `torneios.json` são o resultado; `leitura.json` e `espn/` guardam o que já foi coletado. Não edite nenhum deles à mão: a próxima execução refaz tudo.

## Corrigir a base
Edite `dados/carreiras/excecoes.csv`, uma linha por ajuste. O id do jogador é o `Q...` no endereço da página dele em wikidata.org.
- `incluir;Q123;;motivo`: entra na pool mesmo sem fama, prêmio ou 3 times.
- `excluir;Q123;;motivo`: sai da pool, mas continua podendo ser companheiro.
- `ignorar;Q123;;motivo`: sai da base inteira, nem companheiro (jogador de futsal, por exemplo).
- `renomear;Q123;Fred;motivo`: nome mostrado no jogo.
- `apelido;Q123;Fenômeno;motivo`: o que aparece ao lado do nome quando outro jogador se chama igual. Sem esta linha, o robô usa o apelido da Wikipédia, o sobrenome ou o nome completo.
- `separar;Q123;Q456;motivo`: estes dois não foram companheiros.
- `juntar;Q123;Q456;motivo`: o primeiro time é o mesmo clube que o segundo (o Wikidata separa as fundações de um clube refundado).

Data ou clube errado se corrige melhor na origem, na ficha do jogador na Wikipédia (em português para brasileiros, em inglês para os demais): qualquer pessoa pode editar, e a base pega a mudança no mês seguinte. Depois de mexer no arquivo, rode o workflow em Actions, "Atualizar carreiras", "Run workflow".

## Quando falha
Nada é gravado, a base publicada continua no ar e o GitHub avisa por e-mail. As mensagens mais prováveis:
- `Wikidata falhou` ou `Wikimedia falhou`: instabilidade. Rode de novo mais tarde.
- `página não encontrada: X`: a Wikipédia apagou ou renomeou uma página de prêmio. Ajuste o título em `robo/carreiras/config.js`.
- `nenhum premiado em X`: a página mudou de formato. Veja `secoes`, `ignorar` e `corrido` do prêmio no mesmo arquivo.
- `Só N de M jogadores com ficha na Wikipédia`: o nome do modelo da ficha mudou. Ajuste `FICHAS` em `robo/carreiras/ficha.js`.
- `A pool encolheu de N para M`: mais de 10% dos jogadores sumiram de uma vez, sinal de fonte quebrada. Se a queda for esperada (você apertou um corte), apague `dados/carreiras/pool.json` antes de rodar.

# Companheiros (desafio diário)

O workflow "Preparar desafios" (`.github/workflows/preparar-desafios.yml`) roda toda quinta-feira e executa `node robo/preparar-desafios.js`. Esse robô não consulta a internet: lê a base de carreiras e deixa sempre 60 dias prontos em `dados/companheiros/dias/`. Se falhar, o jogo continua por semanas com o que já está pronto. O desenho está em `docs/superpowers/specs/2026-12-24-companheiros-design.md`.

O mesmo robô refaz os elencos que a tela "Criar um desafio" usa (`dados/companheiros/times/` e `carreiras.json`). Os desafios criados pelas pessoas não ficam guardados em lugar nenhum: estão inteiros dentro do link. Se um jogador ou time sair da base, os links que dependem dele avisam que não abrem mais.

Dia que já chegou não muda. Dia futuro só é refeito se a base corrigida mostrar uma pista errada ou uma segunda resposta possível.

## Escudos
Depois dos desafios, o mesmo workflow roda `node robo/atualizar-escudos.js`, que baixa em `img/times/` a imagem dos times que ainda não têm e refaz `dados/companheiros/escudos.json`. Se a imagem não vier, a tela mostra o nome do time e o robô tenta de novo na semana seguinte.

A imagem vem do código do time na ESPN. Para trocar um escudo errado ou dar um a quem não tem, edite `dados/carreiras/escudos.csv` (o `Q...` do time é o do endereço dele em wikidata.org), apague a imagem antiga em `img/times/` e rode o workflow:
- `Q123;espn;456;Nome`: o time 456 da ESPN.
- `Q123;commons;Arquivo.svg;Nome`: um arquivo do Wikimedia Commons. Seleção sempre precisa desta linha, com a bandeira.
- `Q123;nenhum;;Nome`: fica sem imagem.

## Fotos
Antes dos desafios, o mesmo workflow roda `node robo/atualizar-fotos.js` (cerca de meio minuto). Ele pergunta ao Wikidata qual é a foto de cada jogador e ao QLever, uma cópia pública dos dados do Wikimedia Commons, o tamanho, o autor e a licença. Descarta estátua, túmulo, figurinha, assinatura e foto muito larga, que costuma ser do time inteiro, e grava `dados/carreiras/fotos.json`. Se falhar, continuam as da semana anterior.

Nenhuma imagem é baixada para o projeto: o navegador de quem joga as busca no Wikimedia Commons. Foto que não abre vira silhueta.

Para trocar ou tirar uma foto, edite `dados/carreiras/fotos.csv` e rode o workflow. O jogador é o `Q...` no endereço da página dele em wikidata.org:
- `trocar;Q123;Nome do arquivo.jpg;motivo`: outra foto do Wikimedia Commons. O nome é o que vem depois de "File:" na página dela.
- `sem;Q123;;motivo`: fica a silhueta.

Durante a partida, se o nome do arquivo de uma pista cita o misterioso, a foto fica escondida até o fim: os dois devem estar nela.

## Escolher ou trocar o jogador de um dia
Edite `dados/companheiros/ajustes.csv` e rode o workflow em Actions, "Preparar desafios", "Run workflow". O jogador é o `Q...` no endereço da página dele em wikidata.org.
- `marcar;2027-01-29;Q178649;aniversário do Romário`: o misterioso desse dia será ele. Só vale para dia que ainda não chegou.
- `trocar;2027-02-03;Q123;pista errada`: refaz o desafio desse dia, se a resposta ainda for esse jogador. Corrija antes o erro em `dados/carreiras/excecoes.csv` e rode "Atualizar carreiras"; senão a pista errada pode voltar. Quem já jogou o dia mantém o resultado.

Para ler o que está preparado sem estragar a surpresa de ninguém, use `node ferramentas/ver-desafios.mjs` no seu computador. Aceita uma data ou um intervalo: `node ferramentas/ver-desafios.mjs 2027-01-01 2027-01-31`.

## Quando falha
- `fotos.csv, linha N inválida`: confira ação, id e nome do arquivo.
- `As fotos caíram de N para M`: o Wikidata ou o QLever responderam pela metade. Nada foi gravado; rode de novo mais tarde.
- `ajustes.csv, linha N inválida`: confira ação, data (AAAA-MM-DD) e id.
- `Fulano em AAAA-MM-DD: só 3 times com pista possível`: ele não rende um desafio (precisa de 4 times com companheiro famoso e 20 jogos juntos; a regra mais leve, de 10 a 19, só vale para a quinta pista). Marque outro.
- `Fulano em AAAA-MM-DD: sem resposta única`: outro jogador passou pelos mesmos times que ele. Marque outro.
- `sem jogador livre para AAAA-MM-DD`: a base encolheu demais. Confira a última execução de "Atualizar carreiras".

# Mix de escudos (desafio diário)

Os mixes são feitos com antecedência, em lotes que o dono aprova, e ficam em fila: um por dia, na ordem de `dados/mix/calendario.csv`. Nenhum robô cria mix. O desenho está em `docs/superpowers/specs/2026-12-26-mix-de-escudos-design.md`.

Cada mix é uma receita em `ferramentas/mix/receitas/NNN.json`: o escudo que serve de base e as peças tiradas dos outros, com o lugar de cada uma. As opções da receita estão no começo de `ferramentas/mix/receita.mjs`. Os escudos originais ficam em `img/mix/escudos/`.

## Avisos
Todo dia o workflow "Avisos do Mix de escudos" (`.github/workflows/conferir-mix.yml`) roda `node robo/avisos-do-mix.js` e, quando precisa, abre uma issue no nome do dono, que recebe um e-mail do GitHub:
- **Fila:** restam menos de 15 dias prontos. Se ela acabar de vez, vem outro aviso.
- **Ligas:** em janeiro e em agosto, a partir do dia 10. O que fazer está em "A tela de criar".

Cada aviso vem uma vez só, mesmo depois de fechado.

## Quando o aviso da fila chegar
1. Peça ao Claude um lote novo. Escudo que falta entra com uma linha em `ferramentas/mix/escudos.csv` e `node ferramentas/mix/escudos.mjs`.
2. Veja a folha: `node ferramentas/mix/folha.mjs 013 014 015 --saida folha.png`. Com `--conferir`, ela acende cada time no mix e no escudo de onde a peça veio.
3. Os aprovados entram no fim de `dados/mix/calendario.csv` (`data;receita`), um por dia, sem pular nenhum. Os de seleção ficam espalhados entre os de clube, um a cada 6 dias mais ou menos: se o lote novo tiver muitos, redistribua os dias que ainda não chegaram.
4. Rode `node ferramentas/mix/publicar.mjs` e `npm test`, e envie para o ramo principal.
5. Feche a issue.

Se a fila acabar, o jogo de hoje não abre, mas os dias anteriores continuam jogáveis.

## Corrigir um mix
- Dia que ainda não chegou: mude a receita ou o calendário e rode `node ferramentas/mix/publicar.mjs`. Ele refaz todos os dias futuros.
- Dia que já chegou: acerte a receita e rode `node ferramentas/mix/publicar.mjs --corrigir AAAA-MM-DD`. Quem já terminou mantém o resultado e passa a ver o gabarito certo; quem estava no meio tem os chutes recontados.
- Um nome que o jogo não aceita: acrescente em `dados/mix/apelidos.csv` (`time;apelidos;nome`, apelidos separados por vírgula) ou, para seleção, em `dados/mix/selecoes.csv`, e rode `node ferramentas/mix/publicar.mjs`.
- Clube que mudou de escudo: guarde o novo como `Q123-2.png` e use esse nome nas receitas novas. O antigo fica, porque os dias já publicados o mostram no fim do jogo.

## A tela de criar
`mix/criar.html` oferece os clubes de `dados/mix/criar.json`. Cada um precisa da imagem (`img/mix/escudos/Q….png`) e do mapa de áreas (`dados/mix/areas/Q….json`), que diz o que cada toque pega. Os três saem de um comando, que baixa só o que falta e refaz os filtros:

```
node ferramentas/mix/preparar-criar.mjs        # os 560 clubes mais conhecidos, mais todos os que já têm escudo grande
node ferramentas/mix/preparar-criar.mjs 700    # para oferecer mais clubes
npm test
```

- **Nunca apague nem troque uma imagem ou um mapa que já foi publicado.** O link de um mix guarda os números das áreas: se o mapa muda, os mixes já mandados mostram outra coisa. Escudo novo de um clube entra como `Q123-2.png`, com mapa próprio; a tela passa a oferecer o novo, e os links antigos continuam abrindo o antigo.
- Imagem nova: olhe antes de publicar. A que vier com fundo pintado, cortada ou borrada entra em `ferramentas/mix/fora-da-criacao.csv` (`arquivo;motivo`). Rode o comando de novo para ela sair da lista.
- **Filtros da tela** (`dados/mix/filtros.json`): saem de `ferramentas/mix/filtros.csv` (`time;nome;pais;liga;elementos`), com uma linha por clube. As palavras que valem em `elementos` e os nomes que aparecem na tela estão em `ferramentas/mix/filtros.mjs`. Depois de mexer no csv, rode `node ferramentas/mix/filtros.mjs`.
  - Em janeiro e em agosto, quando o aviso das ligas chegar, rode `node ferramentas/mix/ligas.mjs`: ele atualiza as ligas pela Wikipédia e lista quem mudou. Leva alguns minutos, porque ela limita os pedidos e o comando espera. Depois, rode `node ferramentas/mix/filtros.mjs`.
  - Clube novo na tela: `preparar-criar.mjs` para no fim, dizendo que falta a linha dele. Rode `ligas.mjs`, marque os elementos olhando o escudo e rode `filtros.mjs`.
- Para trocar a origem de um escudo que ainda não foi publicado, ponha a linha dele em `ferramentas/mix/escudos.csv` e apague a imagem e o mapa.
- Os 432 escudos de 26/12/2026 foram reduzidos a 256 cores para pesar menos (de 34 para 7 MB). O robô não faz isso sozinho. Se um lote novo pesar demais, reduza as imagens antes de fazer os mapas.
