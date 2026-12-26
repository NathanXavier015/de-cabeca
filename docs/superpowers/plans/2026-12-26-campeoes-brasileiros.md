# Campeões brasileiros Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um 14º time no Escalações, "Campeões brasileiros", em que cada ano traz os 11 do campeão brasileiro contando só os jogos do Brasileirão.

**Architecture:** O robô monta `dados/clubes/CBR.json` a partir dos brutos (já corrigidos) dos clubes campeões, filtrados para `bra.1`, e o põe no índice como mais um time. A lista de campeões fica em `dados/campeoes.csv`; o robô acrescenta o ano novo pela tabela da ESPN. O site trata `CBR` como os outros times e mostra o campeão em cada cartão.

**Tech Stack:** HTML/CSS/ES modules sem build; robô Node 22 sem dependências; `node:test` e verificações de tela com Playwright.

**Spec:** docs/superpowers/specs/2026-12-26-campeoes-brasileiros-design.md

## Global Constraints

- Sigla interna `CBR`, nome de exibição `Campeões brasileiros`, escudo `img/escudos/campeoes.svg` (troféu desenhado à mão; nada de marca da CBF ou do GE).
- Só partidas `bra.1` do clube campeão com `titulares === 11`; mínimo `MIN_JOGOS_VALIDOS` (20) jogos válidos.
- `CLUBES` continua com os 13 clubes (o robô coleta só eles); `CBR` não é coletado.
- Temporada publicada nunca some (também no `CBR`).
- User-Agent `robo-escalacoes/1.0`; falha da tabela da ESPN não para o robô.
- Textos em português do Brasil.

## Review Focus

- Campeão cujo Brasileirão ainda tem jogo `pre`/`in` nos brutos: o ano não é publicado (teste na Task 2).
- 1º da tabela fora dos 13 clubes: o ano não entra no CSV e o log avisa (Task 3).
- Tabela incompleta (algum time com menos de 2 × (n − 1) jogos): nada é acrescentado (Task 2).
- Mesmo nome em campeões diferentes: os dois ganham detalhe sem "no clube" (Task 2).
- Link de desafio `#clube=cbr&de=…`: abre o time dos campeões (Task 4, pela tela).

---

### Task 1: Configuração do time dos campeões

**Files:**
- Modify: `js/config.js`, `escalacoes/index.html` (lista `SIGLAS` do preload), `testes/config.test.js`, `testes/escolha.test.js`
- Create: `img/escudos/campeoes.svg`

**Interfaces:**
- Produces: `CAMPEOES` ({ sigla: 'CBR', nome: 'Campeões brasileiros', espn: null, estadual: null, cor, cor2, escudo: 'campeoes.svg', nota }), `TIMES = [...CLUBES, CAMPEOES]`, `timePorSigla(sigla) -> Clube|null` (procura em TIMES). `clubePorSigla` continua só nos 13.

- [ ] Teste: `timePorSigla('CBR').nome === 'Campeões brasileiros'`, `clubePorSigla('CBR') === null`, `TIMES.length === 14`, `TIMES.at(-1) === CAMPEOES`.
- [ ] Teste do preload: `SIGLAS` da página igual a `TIMES.map((c) => c.sigla)`.
- [ ] Implementar; nota: `'Só jogos do Brasileirão: cada ano traz o time do campeão daquele ano.'`.
- [ ] `npm test` verde; commit.

### Task 2: Montagem do time dos campeões no robô

**Files:**
- Create: `robo/campeoes.js`, `dados/campeoes.csv`, `testes/robo/campeoes.test.js`
- Modify: `robo/temporada.js` (`montarTemporada(clube, ano, brutos, correcoes = [], ligas = Object.keys(LIGAS))`), `robo/homonimos.js` (`anotarDetalhes(jogadores, temporadas, nascimentos, { noClube = ' no clube' } = {})`)

**Interfaces:**
- Consumes: `prepararBrutos` (robo/publicar.js), `montarTemporada`, `avisosDaTemporada`, `anoConfiavel`, `anotarDetalhes`, `CAMPEOES`, `clubePorSigla`.
- Produces:
  - `lerCampeoes(texto) -> Map<number, string>` (ano → sigla; ignora linhas vazias e `#`; erro com número da linha para ano inválido, sigla fora de CLUBES ou ano repetido).
  - `escreverCampeoes(mapa) -> string` (cabeçalho `ano;sigla`, anos em ordem).
  - `campeaoDaTabela(resposta) -> { completa: boolean, idEspn: string|null, nome: string|null }` (1º = entrada com `rank` 1; completa quando todos os times têm `gamesPlayed === 2 × (n − 1)`).
  - `publicarCampeoes({ campeoes, entradas, hoje, publicados, apelidos, wikidata, correcoes, nascimentos, primeiras }) -> ClubeDados|null`, onde `entradas` é `[{ clube, brutosPorAno }]` dos 13; cada temporada ganha `clube: <sigla do campeão>`; avisos calculados com `{ ...clube, estadual: null }`; ano só entra se a temporada `bra.1` do campeão não tem evento `pre`/`in` (ou já foi publicado).

- [ ] Testes (`testes/robo/campeoes.test.js`):
  - `lerCampeoes` lê, ignora comentário e recusa `2010;XYZ`, `20x0;FLA` e ano repetido com a linha no erro.
  - `campeaoDaTabela`: tabela 4 times com 6 jogos cada → completa, id do rank 1; um time com 5 → incompleta.
  - `publicarCampeoes`: jogador com muitos minutos só na Copa do Brasil não entra no XI; temporada tem `clube` e `competicoes` só com `bra.1`; sem aviso de estadual; ano com 19 jogos válidos fica de fora; ano com jogo `pre` no Brasileirão fica de fora; correção do CSV do clube campeão vale; homônimos em campeões diferentes recebem detalhe sem "no clube".
- [ ] `dados/campeoes.csv` com 2006–2025: SAO, SAO, SAO, FLA, FLU, COR, FLU, CRU, CRU, COR, PAL, COR, PAL, FLA, FLA, CAM, PAL, PAL, BOT, FLA.
- [ ] Implementar; `npm test` verde; commit.

### Task 3: Integração no robô

**Files:**
- Modify: `robo/espn.js` (`tabela(liga, ano)` → `https://site.api.espn.com/apis/v2/sports/soccer/${liga}/standings?season=${ano}`, 404 → null), `robo/atualizar.js`, `testes/robo/atualizar.test.js`, `testes/robo/espn.test.js`, `docs/OPERACAO.md`

**Interfaces:**
- Consumes: Task 2.
- Produces: `atualizarCampeoes({ dados, cliente, hoje, log }) -> Map` (lê o CSV; do ano seguinte ao último até o ano de `hoje`: pede a tabela; para no primeiro ano incompleto ou com falha; 1º fora dos 13 → log e para; grava o CSV só se mudou). Em `atualizar`: o `CBR` entra em `conferirTemporadas`, no Wikidata (ids do XI), nos nascimentos (`idsHomonimos`), na gravação de `dados/clubes/CBR.json` e no índice.

- [ ] Testes: cliente falso com `tabela` completa → CSV ganha o ano; tabela com o 1º fora dos clubes → CSV igual e log avisa; `tabela` lançando erro → robô termina; `CBR.json` gravado e `indice.json` com `CBR`; temporada publicada do `CBR` não some.
- [ ] Implementar; documentar `campeoes.csv` no OPERACAO.md; `npm test` verde; commit.

### Task 4: Site

**Files:**
- Modify: `js/escalacoes/ui-escolha.js` (botões de `TIMES`), `js/escalacoes/ui-partida.js` e `js/escalacoes/ui-fim.js` (escudo por `timePorSigla`; cartão e gabarito com o campeão quando `t.clube`), `js/escalacoes/imagem.js` (escudo por `timePorSigla`), `css/escalacoes.css`, `escalacoes/sobre.html`
- Create: `testes/tela/campeoes.mjs`

**Interfaces:**
- Consumes: `TIMES`, `timePorSigla`, temporadas com `clube`.
- Cartão: `<header>` ganha, depois do ano, `<span class="campeao"><img … alt=""> Flamengo</span>` (nome do clube via `clubePorSigla(t.clube).nome`).

- [ ] Tela (`testes/tela/campeoes.mjs`, dados de teste próprios): botão "Campeões brasileiros" aparece por último; `#clube=cbr&de=2019&ate=2020` abre; cartões mostram "Flamengo"; chutar um jogador presente em 2019 e 2020 acerta os dois; gabarito mostra o campeão; nada cortado a 375 px; sem erros no console.
- [ ] Sobre: parágrafo "Campeões brasileiros" com a regra.
- [ ] `npm test` e `npm run tela` verdes; commit.

### Task 5: Dados reais

- [ ] `node robo/atualizar.js --sem-coleta` (com rede, para a tabela e os nascimentos); conferir `dados/campeoes.csv` com 2026;FLA, `dados/clubes/CBR.json` (anos esperados: 2007, 2008, 2010–2026) e o índice.
- [ ] Conferir à mão três XIs (2019 FLA, 2024 BOT, 2010 FLU) contra a intuição e o arquivo do clube.
- [ ] `npm test`, `npm run tela`; commit dos dados.
