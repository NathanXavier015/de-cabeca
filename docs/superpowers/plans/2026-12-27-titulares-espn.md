# Correção dos titulares da ESPN — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** contar como titular só quem jogou (`starter && active`), tirar o minuto das trocas dos lances do jogo e refazer os jogos guardados de 2006–2013, sem que nenhum jogo válido hoje deixe de valer.

**Architecture:** `robo/extrair.js` ganha a regra nova (com a antiga como reserva) e a leitura do `keyEvents`. `robo/coleta.js` ganha o modo `refazer`, que baixa de novo o resumo de jogos já guardados e só troca quando não piora. `robo/atualizar.js` ganha a opção `--refazer-jogos`. A execução real gera os dados, e uma comparação descartável (fora do repositório) faz a lista do antes e depois para o dono.

**Tech Stack:** Node 22 sem dependências; `node --test`; Playwright para as telas (`npm run tela`).

**Spec:** `docs/superpowers/specs/2026-12-27-titulares-espn-design.md`

## Global Constraints

- User-Agent honesto `robo-escalacoes/1.0` e o cliente de sempre (`criarCliente`, pausa de 150 ms); nada pago; só a ESPN.
- Nenhum jogo que hoje vale (11 titulares) pode deixar de valer; nenhuma temporada publicada pode sumir (`conferirTemporadas`).
- Nada vai ao ar (merge na `main`, envio) antes do sim do dono à lista do antes e depois.
- Commits terminam com o trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01FttqJtmB4FqN358E81Rqa6`.

## Review Focus

- O mesmo atleta duas vezes no roster (titular inativo e reserva que entrou): conta uma vez, a partir da entrada.
- Reserva que entra e depois sai: entrada e saída vêm de dois lances diferentes.
- Lance de troca de outro time, sem `participants` ou sem relógio: ignorado; vale o `plays` do roster.
- Jogo de 2006 em que os ativos dão 10 e os titulares 12: segue inválido como hoje, sem quebrar nada.
- Execução real interrompida no meio: anos já gravados ficam; rodar de novo refaz tudo sem estragar.

---

### Task 1: Titulares que jogaram e trocas dos lances (`robo/extrair.js`)

**Files:**
- Modify: `robo/extrair.js`
- Test: `testes/robo/extrair.test.js`

**Interfaces:**
- Produces: `extrairPartida(resumo, idTime, liga, padrao)` com a mesma forma de saída `{ id, liga, data, titulares, jogadores: [{ id, nome, pos, tit, ent, sai }] }`; nova `export function trocasDosLances(resumo, idTime): Map<string, { ent?: number, sai?: number }>`.

- [ ] **Step 1: testes que falham.** Ajustar `titulares contados por time`: o Cruzeiro de `sum_240876.json` (`'2022'`) passa de 14 para **11** titulares, com 14 jogadores e sem `95031` (Jaja), `98988` (Guilherme) e `94480` (Jonathas). Novos testes:
  - `trocas do jogo de 2008 vêm dos lances`: em `sum_240876.json`/`'2022'`, `120219` (Wendon) `sai: 39`, `74902` (Rômulo) `ent: 39`, `75464` (Fabinho) `sai: 55`, `121040` (Gerson Magrão) `ent: 55`, `77776` (Jádilson) `sai: 64`, `82401` (Jonathan) `ent: 64`; `82399` (Fábio) `{ ent: 0, sai: 90 }`.
  - `regra antiga quando os ativos não fecham 11`: roster sintético de 11 linhas `starter: true` com uma `active: false` → `titulares: 11` e os 11 em `jogadores`; o mesmo roster sem o campo `active` → `titulares: 11`; 12 linhas `starter` das quais 10 `active` → `titulares: 12`.
  - `mesmo atleta duas vezes: vale a entrada` (Review Focus 1): 11 titulares ativos + o atleta `x` como `starter: true, active: false` e de novo como `starter: false, active: true, subbedIn: true` com lance `Substitution` em `"54'"` (participants `[x, um titular]`) → `x` aparece uma vez, `{ tit: false, ent: 54, sai: 90 }`.
  - `lance vence o roster; reserva que entra e sai` (Review Focus 2 e 3): `plays` do roster diz `"70'"`, o lance diz `"62'"` → `62`; reserva com dois lances (entra `"30'"`, sai `"80'"`) → `{ ent: 30, sai: 80 }`; lance do outro time, lance sem `participants` e lance sem `clock` são ignorados (vale o `plays`).
- [ ] **Step 2:** `node --test testes/robo/extrair.test.js` — Expected: FAIL (14 ≠ 11; `trocasDosLances` não existe).
- [ ] **Step 3: implementar.** `trocasDosLances`: percorre `resumo.keyEvents` com `type.text === 'Substitution'`, `team.id === idTime`, `minutoDe(clock.displayValue) !== null`; `participants[0].athlete.id` ganha `ent`, `participants[1].athlete.id` ganha `sai` (o primeiro lance de cada um). Em `extrairPartida`: se as linhas `starter && active === true` somam 11, `titulares = 11` e as linhas com `active === false` saem da lista; senão, `titulares` = linhas `starter`, como hoje. Minuto: lance → `plays` do roster → padrão de hoje (titular até 90; reserva sem minuto entra aos 90).
- [ ] **Step 4:** `node --test testes/robo/extrair.test.js` — Expected: PASS; `npm test` — Expected: 0 fail (testes que dependiam dos 14 titulares do Cruzeiro, se houver, viram rulings).
- [ ] **Step 5: commit** `Robô: titular é quem jogou (starter e ativo) e o minuto das trocas vem dos lances do jogo`.

### Task 2: Refazer os jogos guardados (`robo/coleta.js`, `robo/atualizar.js`)

**Files:**
- Modify: `robo/coleta.js`, `robo/atualizar.js`, `docs/OPERACAO.md`
- Test: `testes/robo/coleta.test.js`, `testes/robo/atualizar.test.js`

**Interfaces:**
- Consumes: `extrairPartida` (Task 1).
- Produces: `coletarAno({ ..., refazer = false })`; `atualizar({ ..., refazer = false })`; `lerArgumentos(argv, hoje, ambiente)` devolve `{ siglas, anos, hoje, refazer }`.

- [ ] **Step 1: testes que falham.**
  - `coleta.test.js` / `refazer: baixa de novo o jogo guardado e troca pela extração nova`: brutos do Cruzeiro 2008 com a partida `240876` guardada com `titulares: 14`; agenda `bra.1 2008` lista `240876`; resumo devolve `sum_240876.json`; com `refazer: true` → `pedidos` inclui `resumo 240876` e a partida passa a `titulares: 11`. Sem `refazer` → nenhum pedido de resumo.
  - `refazer: não troca jogo válido por inválido; sem resumo, fica o antigo`: partida guardada com `titulares: 11` e `jogadores: [{ id: 'velho', … }]`; resumo novo com 12 titulares → fica a guardada; resumo `null` → fica a guardada.
  - `atualizar.test.js` / `lerArgumentos`: os `deepEqual` existentes ganham `refazer: false`; `['--refazer-jogos', '--desde', '2006', '--ate', '2013']` → `refazer: true`, `anos` 2006…2013; `['--refazer-jogos', '--sem-coleta']` → erro `--refazer-jogos não combina com --sem-coleta`.
  - `atualizar.test.js` / `--refazer-jogos baixa de novo os resumos guardados`: com o ajudante `rodar`, conta os pedidos de resumo do `clienteFalso`; segunda execução sem `refazer` → 0 pedidos; com `refazer: true` → um pedido por jogo concluído guardado (20, já que 2 dos 22 não têm resumo e foram gravados vazios).
- [ ] **Step 2:** `node --test testes/robo/coleta.test.js testes/robo/atualizar.test.js` — Expected: FAIL.
- [ ] **Step 3: implementar.** `coletarAno`: com `refazer`, jogo concluído já guardado também pede o resumo; `null` mantém o antigo; o novo entra se `novo.titulares === 11 || antigo.titulares !== 11`. `atualizar` repassa `refazer` a `coletarAno`; `lerArgumentos` aceita `--refazer-jogos`; a linha de comando repassa `refazer`. `docs/OPERACAO.md`: parágrafo curto sobre `--refazer-jogos` (para que serve, que só troca jogo quando não piora, exemplo `node robo/atualizar.js --desde 2006 --ate 2013 --refazer-jogos`).
- [ ] **Step 4:** os dois arquivos — Expected: PASS; `npm test` — Expected: 0 fail.
- [ ] **Step 5: commit** `Robô: opção --refazer-jogos baixa de novo os jogos guardados e só troca quando não piora`.

### Task 3: Dados reais e lista do antes e depois

**Files:**
- Modify: `dados/brutos/*/2006…2013.json`, `dados/clubes/*.json`, `dados/indice.json` e o que mais o robô alterar; `escalacoes/sobre.html`
- Fora do repositório: comparação e lista no scratchpad.

- [ ] **Step 1:** `node robo/atualizar.js --desde 2006 --ate 2013 --refazer-jogos` em segundo plano, com log no scratchpad. Expected: termina com `Alterados: …`, sem `temporada publicada sem dados brutos`.
- [ ] **Step 2:** devolver `dados/ultima-execucao.json` ao estado do commit (a data de conferência é do robô agendado).
- [ ] **Step 3: comparação.** Script descartável compara `git show HEAD:dados/clubes/X.json` com o novo, para os 14 times: por ano, jogos usados antes → depois, quem entra e quem sai do time, temporadas novas; e conta, nos brutos, jogos válidos antes → depois por ano. Expected: nenhum ano com menos jogos usados do que antes; FLA 2009 nos campeões se passar de 20 jogos.
- [ ] **Step 4:** `escalacoes/sobre.html`: o trecho dos anos que faltam nos campeões passa a dizer o que faltar de fato (ou some, se nada faltar).
- [ ] **Step 5:** `npm test` e `npm run tela` — Expected: 0 fail, todas as telas OK.
- [ ] **Step 6: commit** `Dados: jogos de 2006 a 2013 refeitos com os titulares que jogaram`.
