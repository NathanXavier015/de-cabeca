# Base de carreiras Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar em `dados/carreiras/` a pool de jogadores conhecidos e quem jogou com quem, com um robô mensal que a mantém.

**Architecture:** `robo/atualizar-carreiras.js` coleta (dumps da Wikimedia, Wikidata, ESPN), transforma com módulos puros em `robo/carreiras/` e só grava no fim, se tudo deu certo. A regra "foram companheiros" mora em `js/comum/companheiros.js`, usada pelo robô e pelo site.

**Tech Stack:** Node 22 (`fetch`, `zlib`, `node:test`), `bzip2` do sistema, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-23-base-de-carreiras-design.md`

## Global Constraints

- Sem pacotes npm e sem build. Tudo em português. Nada pago.
- `User-Agent: robo-escalacoes/1.0`; nenhum dado do dono nas requisições.
- Rede e disco são injetados: os testes nunca consultam a internet.
- Números da spec: 1.000 lidos no Brasil, 500 nas 6 noites recentes, 400 no mundo, 10 jogos, 3 times, 3 anos em comum na seleção, queda máxima de 10%.

## Contratos de dados

```text
Passagem   { time: Q, ini: ano, fim: ano|null, mesIni, mesFim: 1..12|null, jogos: int|null }     // Wikidata, crua
Presenca   texto: "2003-2007,2010*,2009?"  inteira, parcial (*), dúvida (?); temporada = ano em que começa
Selecao    texto: "s1999-2013:Q47735,Q37285"  anos em campo e torneios; "s:Q47735" quando só há torneio
Jogador    { n: nome, a: ano de nascimento|null, f: posição na fama (1 = mais lido no Brasil), p: { [time]: Presenca|Selecao } }
jogadores.json { atualizado_em, separados: ["Qa|Qb"], jogadores: { [Q]: Jogador } }
pool.json  { atualizado_em, jogadores: [{ id, nome, nasc, outros: string[], motivos: string[], pistas: int }] }   // por fama
times.json { [Q]: { nome, selecao: boolean } }
leitura.json { noites: string[], jogadores: { [Q]: [somaDosLogs, ...últimas 6 noites] } }
espn/<liga>.json { [temporada]: { [idTime]: { n: nome, j: { [idAtleta]: jogos } } } }      espn/atletas.json { [id]: [nome, nascimento] }
```

## Review Focus

1. **Wikidata devolve lista vazia ou parcial** (tempo esgotado). Nada é gravado e a publicada continua. Teste na Task 7.
2. **Jogador com passagem sem data de saída** (aposentado com ficha incompleta). Não vira companheiro de quem chegou décadas depois. Teste na Task 2.
3. **Dois jogadores de mesmo nome** (três Júlio César). Cada um tem o próprio id, e a pool traz o ano de nascimento para diferenciar. Teste na Task 6.
4. **Página de prêmio renomeada ou que vira redirecionamento.** O redirecionamento é seguido; página ausente falha com o título na mensagem, sem perder os prêmios já guardados. Teste na Task 4.
5. **Vandalismo no Wikidata** (clube falso). Uma queda brusca da pool aborta, e `excecoes.csv` corrige casos isolados. Testes nas Tasks 6 e 7.

---

### Task 1: Regra dos companheiros (`js/comum/companheiros.js`)

**Files:** Create `js/comum/companheiros.js`; Test `testes/companheiros.test.js`

**Interfaces — Produces:** `lerPresenca(texto) -> Map<ano, 2|1|0.5>`; `lerSelecao(texto) -> { de, ate, torneios: Set }`; `conviveram(textoA, textoB) -> boolean`; `criarElencos(jogadores) -> Map<time, id[]>`; `companheirosDe(id, base, elencos?) -> [{ time, ids }]` (ids por fama); `maximoDePistas(porTime) -> int` (times distintos com pessoas distintas).

- [ ] Testes: `2003-2007` com `2008-2022` não convivem; `2003-2007` com `2007*` convivem; `2007*` com `2007*` não; `2008?,2009?` com `2008-2011` convivem e com `2009-2011` não; seleção com torneio comum convive, com 2 anos em comum não, com 3 sim; par em `separados` some; `maximoDePistas` não usa a mesma pessoa em dois times.
- [ ] Falha, implementa, passa, commit.

### Task 2: Passagens em presenças (`robo/carreiras/presenca.js`)

**Interfaces — Produces:** `calendarioDe({ pais, liga }) -> 'ano'|'europa'`; `presencasDoClube(passagens, time, { calendario, clubes, hoje, nascimento }) -> Map<temporada, { peso, jogos, continua }>`; `escreverPresenca(mapa) -> string`.

- [ ] Testes: Barcelona 2003–2008 europeu dá `2003-2007`; clube brasileiro 2012–2014 com outro começando em 2014 dá `2012-2013,2014*`; empréstimo 2003–2004 dentro de 1999–2005 tira a temporada 2003; Riquelme (Barcelona 2002–2005, Villarreal 2003–2007) dá só `2002`; mês conhecido (saída em 12/2010) dá `2010*`; sem data de saída termina quando o clube seguinte começa, e sem clube seguinte não passa dos 42 anos.
- [ ] Falha, implementa, passa, commit.

### Task 3: Wikidata (`robo/carreiras/wikidata.js`)

**Interfaces — Produces:** `criarWikidata({ buscar, esperar }) -> { universo(), perfis(ids), passagens(ids), torneios(ids), times(ids), porTitulos(wiki, titulos), convocados(), apelidos(ids) }`. Lotes de 250, 4 por vez, POST, 5 tentativas.

- [ ] Testes: valor desconhecido (`http...`) é descartado; 429 espera e tenta de novo; resposta cortada (JSON inválido) conta como falha; desiste com erro claro.
- [ ] Falha, implementa, passa, commit.

### Task 4: Dumps e prêmios (`robo/carreiras/dump.js`, `robo/carreiras/wikitexto.js`, `robo/carreiras/config.js`)

**Interfaces — Produces:** `criarDump({ wiki, pasta, buscar })` com `paginas(titulos) -> Map<titulo, texto>` (segue redirecionamentos), `apontamPara(titulos) -> Map<origem, destino>` e `resolver(titulos) -> Map<titulo, destino>`; `linksPremiados(texto, { secoes, ignorar }) -> string[]`; `PREMIOS`, `LIGAS_ESPN`, `TORNEIOS_ESPN`.

- [ ] Testes: link em tabela e em lista; `{{sortname|Paul|Scholes}}`; texto corrido, `<ref>` e arquivo não contam; `secoes` limita à seção e subseções; linha ou seção de técnico não conta; índice com deslocamentos vira faixas de bytes; redirecionamento em cadeia.
- [ ] Falha, implementa, passa, commit.

### Task 5: Leitura no Brasil (`robo/carreiras/leitura.js`)

**Interfaces — Produces:** `noitesAte(hoje) -> string[]`; `somarNoite(linhas, idPorTitulo) -> Map<Q, int>`; `acrescentar(leitura, noite, contagem)`; `ordenar(leitura) -> { geral: Q[], recente: Q[] }`.

- [ ] Testes: 3 noites por ano desde 2016, só as que já passaram; `pt` e `pt.m` somam, outros idiomas não; título antigo conta para o jogador; pico isolado perde para leitura constante; noite já somada não soma de novo.
- [ ] Falha, implementa, passa, commit.

### Task 6: ESPN e pool (`robo/carreiras/elencos.js`, `robo/carreiras/conferencia.js`, `robo/carreiras/pool.js`, `robo/carreiras/excecoes.js`)

**Interfaces — Produces:** `coletarElencos({ cliente, guardados, hoje })`; `ligarAtletas(atletas, perfis) -> Map<espn, Q>`; `ligarTimes(elencos, atletas, passagens) -> Map<espn, Q>`; `conferir(presencas, provas) -> presencas`; `montarPool({...}) -> { pool, jogadores, times }`; `nomeDeFutebol({ titulo, ptbr, pt, en })`; `lerExcecoes(texto)`.

- [ ] Testes: atleta casa por nascimento e nome, nunca só por um; time casa por votos; ausência derruba só se o jogador continuava; jogos confirmam passagem sem número; Fred, Dida e Ronaldinho Gaúcho com o nome certo; premiado com 2 times fica fora da pool e segue como companheiro; exceções incluem, excluem, renomeiam e separam.
- [ ] Falha, implementa, passa, commit.

### Task 7: Robô, coleta real, workflow e documentação

**Files:** Create `robo/atualizar-carreiras.js`, `.github/workflows/atualizar-carreiras.yml`, `testes/carreiras-dados.test.js`; Modify `package.json`, `README.md`, `docs/OPERACAO.md`, `testes/workflows.test.js`

- [ ] Testes do robô com fontes falsas: grava os arquivos; universo vazio aborta sem gravar; pool 10% menor aborta.
- [ ] Rodar de verdade. Fatos conferidos em `carreiras-dados.test.js`: Ronaldinho com Victor e Marcos Rocha no Atlético-MG e com Gilberto Silva na seleção; não com Busquets, Piqué ou Riquelme no Barcelona; Coutinho e Ibrahimović não na Inter; Aubameyang e Ronaldinho não no Milan.
- [ ] Comparar com as escalações reais dos 13 clubes do Escalações. Meta: 95% dos pares na mesma temporada.
- [ ] Workflow mensal, documentação, commit e push.

### Task 8: Ficha da Wikipédia como fonte das passagens (acrescentada durante a execução)

A comparação da Task 7 mostrou que o Wikidata não tem muitas passagens recentes do futebol brasileiro (201 de 325 presenças reais no Flamengo desde 2015). A ficha do artigo tem.

**Files:** `robo/carreiras/ficha.js` (lê a ficha e escolhe a fonte), `robo/carreiras/fichas.js` (coleta e troca títulos por ids), `robo/carreiras/dump.js` (blocos vizinhos num pedido só, extração na hora), `robo/carreiras/conferencia.js` (`somarEscalacoes`).

- [ ] Testes: campos numerados e listas com `<br>`; modelo `{{Futebol X}}`; empréstimo; time B, base e feminino ficam de fora; brasileiro usa a ficha em português; escalações reais mandam nos 13 clubes; nome usual dos times sem repetição.
- [ ] Refazer a comparação primeiro sem usar as escalações como prova, para medir a regra geral.
