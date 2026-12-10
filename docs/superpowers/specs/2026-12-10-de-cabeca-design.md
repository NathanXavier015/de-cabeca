# De Cabeça · Design

Data: 2026-12-10 · Autor das decisões: Nathan (dono do projeto) · Redação: Claude, a partir da conversa de brainstorming.

## Intenção

Um hub de jogos de futebol de memória, publicado no GitHub Pages, no espírito do "Chuta aí" do GE, mas com nome e visual próprios. O primeiro jogo, **Escalações**, pede que a pessoa escreva, contra o relógio, os 11 jogadores que mais jogaram por um clube em cada temporada. O jogo do GE com essa mecânica parou em 2019. O objetivo central deste projeto é **não morrer numa temporada**: os dados novos entram sozinhos, sem o dono precisar fazer nada no fim de cada ano.

Público: torcedores dos 13 clubes de maior participação na Série A, o mesmo grupo do site irmão "Maiores do Brasil" (nathanxavier015.github.io/maiores-do-brasil). Sucesso = gente jogando com temporadas antigas e recentes, compartilhando o resultado e o site continuar atualizado ano após ano.

## Objetivos

- O jogo Escalações completo: escolha de clube e período, partida com relógio, tela final com análises, compartilhar (texto e imagem).
- Dados calculados a partir de fonte gratuita, atualizados por um robô no GitHub Actions, sem custo.
- Transparência: toda limitação dos dados explicada no site (página "Sobre os dados" e avisos por temporada).

## Fora do escopo (agora)

- Tela inicial do hub com vários jogos. Por enquanto a tela inicial é a escolha do Escalações; o código fica organizado para outros jogos depois.
- Ranking entre jogadores (exige servidor). Só recorde pessoal, salvo no navegador.
- Clubes além dos 13. Bahia e Bragantino ficam **em observação** (consolidam-se na elite) e devem poder ser acrescentados só com configuração.
- Temporada em andamento: um ano só entra no jogo quando termina.

## Antiobjetivos (falharia mesmo funcionando)

- Depender de ação manual do dono a cada temporada.
- Depender de serviço pago (decisão do dono: nada pago).
- Usar fonte que proíbe robôs ou bloqueia servidores (Transfermarkt, Sofascore, FBref, ogol, worldfootball): o robô seria bloqueado e o site morreria.
- Copiar nome, marca ou visual do "Chuta aí" do GE.
- Esconder do jogador que dados antigos são incompletos.

## Restrições

- GitHub Pages: site estático, sem servidor.
- Sem pacotes externos e sem build, como no Maiores do Brasil (HTML, CSS e JS puros; Node 22 só para robô e testes; Playwright já instalado no ambiente para testes de tela).
- Idioma do site e do código: português.
- Clubes (13): Atlético-MG, Athletico-PR, Botafogo, Corinthians, Cruzeiro, Flamengo, Fluminense, Grêmio, Internacional, Palmeiras, Santos, São Paulo, Vasco.

## Abordagens consideradas

1. **Site estático + robô que calcula antes (escolhida).** Um script Node no GitHub Actions busca os jogos na ESPN, guarda os dados brutos de cada partida no repositório, calcula o time de cada temporada e grava um JSON por clube. O site só lê esses JSON.
2. Navegador consultando a ESPN na hora: centenas de requisições por partida e o jogo quebraria no dia em que a ESPN mudasse algo. Descartada.
3. Framework com build (React/Vite): dependências para manter sem ganho para o jogo. Descartada.

Fontes avaliadas: API-Football (plano grátis só libera 2022–2024 e limita 60 jogadores por clube; totais por temporada com erros; plano pago descartado); Transfermarkt e Sofascore (termos proíbem robôs e bloqueiam servidores); **ESPN (escolhida)**: interface pública sem chave, com escalação, posição e minuto das substituições por partida.

## Decisões

### Regra dos titulares
- Por clube e ano: **o goleiro com mais minutos + os 10 jogadores de linha com mais minutos** em **jogos oficiais pelo clube no ano**: Série A ou B, Copa do Brasil, Supercopa do Brasil, estadual, Libertadores, Sul-Americana, Recopa, Mundial de Clubes e Copa Intercontinental da FIFA.
- Desempate: mais jogos como titular; depois nome em ordem alfabética.
- Ano da partida = ano da **edição** da competição (o Brasileirão 2020 terminou em fev/2021 e conta como 2020).
- Minutos por partida: titular joga de 0 até o minuto em que saiu (ou 90); reserva joga do minuto em que entrou até sair (ou 90). Acréscimos contam como o minuto-base (45'+2' = 45). Prorrogação e expulsões são ignoradas (simplificação documentada no site).
- Partida com número de titulares do clube diferente de 11, ou sem escalação, fica fora da conta ("jogo sem escalação confiável").
- Estaduais **ficam** na conta. Medido em 10 times com dados completos: o estadual é 16–26% dos minutos e tirá-lo muda em média 1 dos 11. A única perda permanente é o Paranaense (Athletico), que não existe na ESPN.

### Fonte e cobertura (ESPN, medida em dez/2026)
- Ligas: `bra.1`, `bra.2`, `bra.copa_do_brazil`, `bra.supercopa_do_brazil`, `bra.camp.paulista`, `bra.camp.carioca`, `bra.camp.mineiro`, `bra.camp.gaucho`, `conmebol.libertadores`, `conmebol.sudamericana`, `conmebol.recopa`, `fifa.cwc`, `fifa.intercontinental_cup` (2024+; o Flamengo jogou a edição de dez/2025).
- 2016+ praticamente completo. 2007–2015: Brasileirão presente, mas parte dos jogos vem com número errado de titulares; estaduais com buracos. Antes de 2006: nada do Brasileirão.
- Lacunas conhecidas: Paranaense inexistente; Mineiro só a partir de 2017 para os clubes medidos; Carioca de 2020 ausente; o Mineiro 2023 tem só os 4 jogos de mata-mata do Atlético-MG (a fase de grupos não existe na fonte, conferido); até 2025 há jogos descartados.
- Uma temporada inexistente na ESPN responde 200 com lista vazia; uma partida inexistente responde 404.
- O parâmetro `season` das competições continentais às vezes vem deslocado um ano (ex.: Libertadores `season=2009` devolve a edição 2010). O robô escolhe, entre `ano`, `ano-1` e `ano+1`, o calendário com pelo menos metade dos jogos datados no ano.
- Ids ESPN dos clubes: CAM 7632, CAP 3458, BOT 6086, COR 874, CRU 2022, FLA 819, FLU 3445, GRE 6273, INT 1936, PAL 2029, SAN 2674, SAO 2026, VAS 3454.
- Risco aceito: a interface não é oficial e pode mudar. Mitigação: dados brutos de cada partida ficam no repositório; se a ESPN mudar, o histórico continua no site e só param as temporadas novas, com e-mail de falha do GitHub ao dono.

### Período e avisos
- Temporadas disponíveis: da primeira com pelo menos **20 jogos válidos** até a última encerrada (na prática ~2007).
- **Ano confiável** de cada clube = o primeiro ano, a partir de 2016, em que a temporada do clube tem o estadual (para quem tem estadual na fonte); para quem não tem, 2016. Atlético-MG: 2017 (sem Mineiro em 2016). Clubes do Rio: 2016 (o Carioca 2020 ausente vira só o selo daquela temporada).
- Período padrão: do ano confiável do clube até a última temporada. Quem quiser pode voltar até a primeira.
- Ao escolher início antes do ano confiável, aparece um aviso com as lacunas daquele clube.
- Cada temporada com algum aviso mostra o selo "dados parciais", com o motivo, e leva ao trecho da página "Sobre os dados" que explica o problema.
- Tipos de aviso: sem o estadual; estadual com menos de 8 jogos na fonte; Brasileirão (A ou B) com menos jogos que o esperado (38; Atlético-MG 2016: 37, porque o jogo com a Chapecoense não foi disputado); jogos descartados.
- O Athletico-PR não tem selo por falta do Paranaense em toda temporada (seria em todas): a falta aparece como nota do clube na tela de escolha e na página Sobre.

### Nomes
- O nome exibido é, nesta ordem: apelido da lista `dados/apelidos.csv`; rótulo em português do Wikidata, achado pelo id ESPN (propriedade P3681), só quando não tem mais palavras que o nome da ESPN (o Wikidata serve para encurtar nome de registro, nunca para alongar); nome da ESPN.
- Jogadores antigos às vezes vêm com nome de registro (Fernandão = "Fernando Lúcio da Costa"). A lista de apelidos é montada **uma vez** durante a construção, para os jogadores dos times antes de 2016, e revisada pelo dono. Temporadas novas já chegam com nome de futebol.
- Chute aceito: o nome exibido, qualquer apelido, o nome da ESPN, ou qualquer parte do nome (palavra ou sequência de palavras, 3+ letras, sem partícula isolada) que identifique **um único** jogador do período escolhido. Sem diferenciar maiúsculas, acentos e espaços extras. Nome completo idêntico de dois jogadores preenche os dois.
- O chute é enviado com Enter (ou botão "Chutar" no celular).

### Posições
- Grupos exibidos: GOL, DEF, MEI, ATA. A posição de cada jogador numa temporada é a que ele mais ocupou como titular, segundo a ESPN.
- O site deve explicar (texto-base da página Sobre): "A posição de cada jogador é a que ele mais ocupou como titular naquele ano, segundo a escalação publicada pela ESPN em cada partida. Ela segue o desenho tático do jogo, não a posição de origem do jogador: um lateral que atuou como ala num 3-5-2 aparece como meio-campista. Por isso alguns nomes vão parecer fora de lugar, como Guilherme Arana no meio-campo em 2024 — ele de fato jogou muitas partidas por ali."

### Jogo
- Fluxo: escolha (clube + período) → partida → fim de jogo.
- Relógio: **45 segundos por temporada** escolhida (o GE dava ~47 s: 15 min para 19 temporadas). Acaba no tempo, ao desistir ou ao completar tudo.
- Partida: barra fixa com campo de chute, acertos e relógio; um cartão por temporada com 11 vagas por posição (GOL, DEF, MEI, ATA; dentro do grupo, por minutos), contador x/11, selo de dados parciais e lista das competições contadas. Acertar preenche todas as aparições e avisa quantas temporadas.
- Fim de jogo: placar e percentual; destaques (temporada mais lembrada, mais esquecida, esquecido de peso, o mais presente); acertos por temporada (gráfico de colunas); acertos por posição; os 6 esquecidos com mais minutos no período; curiosidades (maior sequência, mais minutos num só ano, maior reformulação, quantos passaram só uma temporada, elenco do período); recorde pessoal; compartilhar; gabarito com os esquecidos em vermelho.
- Compartilhar: texto com grade de quadrados por temporada e link que abre o mesmo desafio já escolhido, à espera do "Jogar" (`escalacoes/#clube=CAM&de=2017&ate=2026`); **imagem de resumo** desenhada no navegador nos formatos story (1080×1920) e post (1080×1350), como no Maiores do Brasil.
- Recorde: por clube e período, no `localStorage`; melhor = mais acertos, depois menos tempo.

### Site e operação
- Repositório e site próprios: `NathanXavier015/de-cabeca` → `nathanxavier015.github.io/de-cabeca`. Nome do hub: **De Cabeça**.
- O jogo mora em `/escalacoes/`; a raiz redireciona para ele mantendo o `#`. Quando o hub ganhar a tela inicial, a raiz vira o hub e os links já compartilhados continuam valendo.
- Identidade visual do Maiores do Brasil (Barlow e Barlow Condensed, paleta verde, escudos), com links entre os dois sites.
- Página "Sobre os dados" com: fonte, regra, cálculo dos minutos, posições, nomes, cada lacuna, atualização automática, créditos.
- Robô semanal no GitHub Actions (diário de 15 a 31/dez, para a temporada entrar logo que acaba): guarda os jogos novos, publica a temporada quando ela termina (a partir de 15/dez sem jogos pendentes do clube no ano, ou a partir de 1º/mar do ano seguinte em qualquer caso; publicada, não sai mais), roda os testes antes de salvar e faz um commit de registro a cada execução (repositórios públicos sem atividade por 60 dias têm os agendamentos desligados pelo GitHub).
- Os jogos já guardados nunca são apagados: se a ESPN falhar ou devolver vazio, o histórico continua; erro de rede ou resposta sem a lista de jogos faz a execução falhar sem gravar nada, e o GitHub avisa o dono por e-mail.

## O que fica com quem constrói
- Layout fino, textos de interface não fixados aqui, desenho exato da imagem de compartilhar, ícones, cores dos selos, comportamento em telas pequenas.
- Formato interno dos arquivos, desde que siga as interfaces do plano.
