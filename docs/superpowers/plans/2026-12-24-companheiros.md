# Companheiros (desafio diário) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pôr no ar o segundo jogo do hub: um jogador misterioso por dia, descoberto pelos companheiros de carreira, com os desafios preparados por um robô.

**Architecture:** O robô mensal de carreiras passa a publicar os jogos por temporada. Um robô semanal (`robo/preparar-desafios.js`), que só lê o repositório, sorteia os desafios e grava um arquivo por dia em `dados/companheiros/`. A página `/companheiros/` lê três arquivos pequenos; as regras da partida, do histórico e da busca são módulos puros, e as telas só desenham.

**Tech Stack:** HTML, CSS e JavaScript puros; Node 22 (`node:test`); Playwright já instalado, só nos testes de tela; GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-24-companheiros-design.md` e `docs/superpowers/specs/2026-12-24-criar-desafio-design.md`

## Global Constraints

- Sem pacotes npm e sem build. Tudo em português. Nada pago. Módulos de `js/` rodam no navegador e no Node.
- Pistas: 5 (ou 4), de times diferentes, só famosos (`lido-no-brasil`, `lido-recentemente`, `famoso-no-mundo`), **20** jogos juntos no clube ou **10** na seleção, nunca goleiro com goleiro. A última é a de mais jogos juntos.
- Misterioso: motivo `lido-no-brasil`; não se repete em **365** dias. Resposta única na pool.
- **60** dias prontos à frente. Nº 1 = **2026-12-01**. O dia vira à meia-noite de `America/Sao_Paulo`.
- Robô: rede e disco injetados, grava só no fim. Testes nunca usam a internet nem o relógio real.
- Commits no ramo `claude/eloquent-tesla-oyiaay`, com `npm test` verde.

## Contratos de dados

```text
dados/carreiras/jogos.json  { atualizado_em, jogadores: { [Q]: { [time]: Clube | Selecao } } }       todos os de jogadores.json
dados/carreiras/torneios.json { [codigo]: 'Copa do Mundo de 2002' }
  Clube    { [temporada]: 27.4 | "1f3a" }   número = estimativa; texto = hexadecimal, bit k = entrou na partida k daquele clube e ano
  Selecao  7.2                              jogos por ano
pool.json   ganha goleiro: true (só nos goleiros)       times.json  ganha calendario: 'ano' | 'europa'
Pessoa      { id, nome, nasc, detalhe? }    detalhe = nome completo, só quando outro da pool tem o mesmo nome e ano
Pista       Pessoa + { idTime, time, periodo: '2014/15', jogos: 32, exato: false }
Desafio     { n, data, resposta: Pessoa, pistas: Pista[] }
dados/companheiros/dias/AAAA-MM-DD.json  { "d": embaralhar(Desafio) }
dados/companheiros/indice.json           { primeiro, ultimo }
dados/companheiros/nomes.json            { jogadores: [[id, nome, nasc, outros[], detalhe|null]] }   por fama
localStorage 'decabeca:companheiros'     { [data]: Registro }
Registro    { resposta: Q, lances: (Q|null)[], resultado: Resultado|null, noDia: boolean }   null = pulou
Resultado   { acertou, pista: 1..5|null, ajuda: boolean, chutes: int }
dados/companheiros/times/Q….json         { nome, selecao, calendario, torneios: { [codigo]: nome }, jogadores: { [Q]: [nome, nasc, presenca, jogos|null, 0|1|2, detalhe?] } }
                                          0 = fora da pool, 1 = da pool, 2 = famoso; `jogos` como em jogos.json
dados/companheiros/carreiras.json        { [Q da pool]: [Q do time] }
codigo      base64url de: versão, modo, resposta, (pista, time)…, conferência; embaralhado
```

## Review Focus

1. **Recarregar no meio da partida, ou virar a meia-noite com a página aberta.** As chances gastas continuam gastas, e terminar na mesma aba conta para a sequência. Testes nas Tasks 7 e 10.
2. **Dois jogadores de mesmo nome e mesmo ano** (Paulinho 1988, Fernandinho 1985). Pista e lista mostram o nome completo, e Enter não escolhe por conta própria. Testes nas Tasks 5 e 8.
3. **Base corrigida depois de os dias futuros estarem prontos.** Dia futuro com pista que deixou de valer é refeito; dia que já chegou fica como está. Teste na Task 6.
4. **Desafio trocado depois de alguém jogar.** Quem terminou mantém o resultado e vê a resposta nova; quem estava no meio recomeça. Testes nas Tasks 7 e 9.
5. **Navegador sem armazenamento, ou com registro estragado.** A partida funciona e só o histórico se perde. Teste na Task 7.

---

### Task 1: Reconhecer mais gente na ESPN e guardar as partidas de cada um

**Files:** Modify `robo/carreiras/conferencia.js`, `robo/carreiras/pool.js`; Test `testes/robo/carreiras/{conferencia,pool}.test.js`

**Interfaces:** Produces: `provas.emCampo.get('Q time ano').partidas: number[]` (posições em `partidas`, crescentes, sem repetir).

- [ ] **Step 1: Testes que falham**

```js
test('nome de duas letras também identifica; partícula não', () => {
  const p = new Map([['Q1', { nomes: ['Jô'], nascimento: '1987-03-20' }], ['Q2', { nomes: ['Zé de Tal'], nascimento: '1990-01-01' }]]);
  assert.deepEqual([...ligarAtletas({ 1: ['Jo', '1987-03-20'], 2: ['Fulano de Souza', '1990-01-01'] }, p, new Map())], [['1', 'Q1']]);
});
// no cenário já usado pelos testes de somarEscalacoes, com o atleta '1' em campo só nas partidas pares de 20:
assert.deepEqual(provas.emCampo.get('A T1 2003').partidas, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18]);
```

  Em `pool.test.js`: atleta da ESPN `['Dodô', '1992-02-06']`, artigo e rótulos "José Rodolfo Pires Ribeiro", nome da ficha "Dodô" → os jogos dele na ESPN valem na conferência (a temporada sem jogo num elenco completo some da presença).
- [ ] **Step 2:** `node --test testes/robo/carreiras/conferencia.test.js testes/robo/carreiras/pool.test.js` → FAIL
- [ ] **Step 3: Implementar.** `palavras`: 2 letras ou mais, menos `de da do di du el la le al jr`. `montarPool`: o nome da ficha entra em `nomes` ao ligar atletas. `somarEscalacoes`: `partidas`.
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5: Commit** `Carreiras: nomes curtos e da ficha identificam o jogador na ESPN`

### Task 2: Jogos por temporada (`robo/carreiras/jogos.js`)

**Files:** Create `robo/carreiras/jogos.js`, `testes/robo/carreiras/jogos.test.js`; Modify `robo/carreiras/{pool,wikidata}.js`, `robo/atualizar-carreiras.js` e os testes deles, `docs/OPERACAO.md`

**Interfaces:**
- Consumes: Task 1; `lerPresenca` de `js/comum/companheiros.js`; `provas = { jogosDe, emCampo, reais }`.
- Produces: `jogosNoClube({ q, time, presenca, fichas: { en, pt }, brasileiro, provas, hoje }) → { [temporada]: number|string }` · `jogosPorAnoNaSelecao({ time, fichas, hoje }) → number|null` · `wikidata.goleiros(ids) → Promise<Set<Q>>` · `montarPool(d)` aceita `d.goleiros: Set` e devolve também `jogos` · arquivos conforme os contratos.

- [ ] **Step 1: Testes que falham** (`stint(ini, fim, jogos)` = passagem no time T)

```js
clube({ presenca: '2003-2004', en: [stint(2003, 2005, 60)] })                         // { 2003: 30, 2004: 30 }
clube({ presenca: '2003-2004,2005*', en: [stint(2003, 2006, 50)] })                   // { 2003: 20, 2004: 20, 2005: 10 }: parcial vale metade
clube({ presenca: '2003', brasileiro: true, pt: [stint(2003, 2003, 40)], en: [stint(2003, 2003, 30)] })   // { 2003: 28 }: 40 × 0,7
clube({ presenca: '2003-2004', en: [stint(2003, 2005, 60)], espn: { 2003: 12 } })     // { 2003: 12, 2004: 30 }
clube({ presenca: '2012', emCampo: { 2012: [0, 1, 4] } })                             // { 2012: '13' }
clube({ presenca: '2003', en: [] })                                                   // {}: sem número, sem estimativa
jogosPorAnoNaSelecao({ time: 'S', fichas: { en: [{ ...stint(1999, 2008, 90), time: 'S' }] }, hoje: 2026 })  // 9
```

  `docs/OPERACAO.md` cita `jogos.json` entre os resultados. E em `pool.test.js` / `robo.test.js`: `jogos.jogadores` cobre todos os publicados; `torneios.json` junta a mesma edição vinda da ESPN e do Wikidata no mesmo nome; `goleiro: true` só no goleiro; `times.T1.calendario === 'europa'`, `times.S.calendario === 'ano'`; `jogos.json` é gravado.
- [ ] **Step 2:** `node --test testes/robo/carreiras/*.test.js` → FAIL
- [ ] **Step 3: Implementar.** A conta de `jogosNoClube`:

```js
// A ficha em português soma todas as competições; a inglesa, só a liga. Medido: 0,7.
const lados = [[fichas.en, 1], [fichas.pt, 0.7]]; if (brasileiro) lados.reverse();
const [minhas, fator] = lados.map(([l, f]) => [(l ?? []).filter((s) => s.time === time && s.jogos !== null && s.ini !== null), f]).find(([l]) => l.length) ?? [[], 1];
// Para cada temporada da presença, nesta ordem:
// 1. provas.reais tem `${time} ${ano}` e emCampo tem o jogador → máscara hexadecimal (BigInt) de `partidas`
// 2. provas.jogosDe > 0 → esse número
// 3. a passagem s com ini <= ano <= fim (senão, com ini <= ano + 1 e fim >= ano): os jogos dela × fator, divididos pelas
//    temporadas da presença entre s.ini - 1 e s.fim, na proporção dos pesos (2, 1, 0.5); no máximo 45 por temporada
// Números com uma casa decimal. fim null = hoje.
```

  Seleção: soma dos jogos ÷ (último ano − primeiro + 1), da ficha em inglês; se ela não tiver, da em português. `montarPool` usa as fichas já corrigidas por `excecoes.times`. `goleiros`: `wdt:P413 wd:Q201330`, em lotes, consultado junto com `apelidos`.
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5: Commit** `Carreiras: jogos por temporada, goleiros e calendário dos times`

### Task 3: Jogos juntos e período (`js/comum/juntos.js`) e base republicada

**Files:** Create `js/comum/juntos.js`, `testes/juntos.test.js`; Modify `js/comum/formato.js`, `testes/formato.test.js`, `testes/carreiras-dados.test.js`, `dados/carreiras/*`

**Interfaces:** Produces: `criarJuntos({ base, jogos, times }) → (a, b, time) => { n: number|null, exato: boolean, temporadas: number[] }` (`n` sem arredondar) · `formatarTemporadas(temporadas, calendario) → string`.

- [ ] **Step 1: Testes que falham**

```js
// clube, os dois com texto: bits em comum
juntos({ 2012: 'f' }, { 2012: '3' })                       // { n: 2, exato: true, temporadas: [2012] }
juntos({ 2012: 'f' }, { 2012: 'f0' })                      // { n: null, temporadas: [] }: no elenco, nunca na mesma partida
juntos({ 2003: 38 }, { 2003: 19 })                         // n = 1.1 × 38 × 19 ÷ 38 = 20.9, exato false
juntos({ 2003: 'ff' }, { 2003: 19 })                       // o texto vira contagem (8): 1.1 × 8 × 19 ÷ 38
// '2003-2004' com '2003,2004?': só 2003 conta; '2003-2004' com '2003?,2004?': as duas
// falta número numa temporada que conta → n null
// seleção, 's2000-2010:' com 's2006-2014:', 9 e 6 jogos por ano: temporadas 2006..2010, n = 1.1 × 5 × 9 × 6 ÷ 13
formatarTemporadas([2011, 2012], 'ano') === '2011 e 2012'
formatarTemporadas([2011, 2012, 2013, 2014, 2015], 'ano') === '2011 a 2015'
formatarTemporadas([2013, 2015, 2016], 'europa') === '2013/14, 2015/16 e 2016/17'
formatarTemporadas([1999], 'europa') === '1999/00'
```

- [ ] **Step 2:** `node --test testes/juntos.test.js testes/formato.test.js` → FAIL
- [ ] **Step 3: Implementar.** Temporada certa: exata com `n > 0`, ou estimada com pesos `max >= 2` e `min >= 1`; as demais em comum são dúvida e só contam se não houver certa. Nenhuma temporada → `n: null`. Divisor do clube `max(38, a, b)`; da seleção, `max(13, a, b)`.
- [ ] **Step 4:** os mesmos testes → PASS
- [ ] **Step 5: Republicar a base** rodando o robô de verdade (as respostas da coleta de 24/12 estão guardadas no scratchpad; os goleiros são consultados na hora) e acrescentar os fatos:

```js
faixa(RONALDINHO, 'Victor', GALO, 60, 75, true); faixa('Neymar', 'Paulo Henrique Ganso', SANTOS, 110, 135, true);
faixa(RONALDINHO, 'Vágner Love', FLAMENGO, 10, 19, true); faixa(RONALDINHO, 'Xavi', BARCELONA, 110, 170, false);
// Dida e Rogério Ceni goleiros, Neymar não; Jô com jogos exatos no Galo
```

- [ ] **Step 6:** `npm test` → PASS; o número de jogadores na pool varia menos de 1%
- [ ] **Step 7: Commit** `Jogos juntos entre dois jogadores, com a base republicada`

### Task 4: Dias e embaralho

**Files:** Create `js/companheiros/dias.js`, `js/companheiros/embaralho.js`, `testes/companheiros/{dias,embaralho}.test.js`

**Interfaces:** Produces: `PRIMEIRO_DIA` · `hojeEmBrasilia(agora = new Date())` · `somarDias(data, n)` · `diasEntre(a, b)` · `dataValida(texto) → boolean` · `numeroDoDia(data)` · `dataPorExtenso(data)` · `embaralhar(valor) → string` · `desembaralhar(texto) → valor`. Datas são sempre texto `'AAAA-MM-DD'`.

- [ ] **Step 1: Testes que falham**

```js
hojeEmBrasilia(new Date('2027-01-05T02:59:00Z')) === '2027-01-04'; hojeEmBrasilia(new Date('2027-01-05T03:00:00Z')) === '2027-01-05'
numeroDoDia('2026-12-01') === 1; numeroDoDia('2027-01-05') === 36; somarDias('2027-02-28', 1) === '2027-03-01'
diasEntre('2026-12-31', '2027-01-02') === 2; dataValida('2027-02-30') === false; dataValida('2027-2-3') === false
dataPorExtenso('2027-01-05') === '5 de janeiro de 2027'
desembaralhar(embaralhar(desafio)) deepEqual desafio  // com "Zé Müller" e "Şükür"
// o texto embaralhado não contém 'Casemiro' nem btoa('Casemiro')
```

- [ ] **Step 2:** `node --test "testes/companheiros/*.test.js"` → FAIL
- [ ] **Step 3: Implementar.** `Intl.DateTimeFormat` com `timeZone: 'America/Sao_Paulo'`; contas de data em UTC. Embaralho: JSON em UTF-8, cada byte XOR com um valor que depende da posição, em base64.
- [ ] **Step 4:** → PASS
- [ ] **Step 5: Commit** `Companheiros: dias em Brasília e arquivo embaralhado`

### Task 5: Sorteio de um desafio (`robo/companheiros/sorteio.js`)

**Files:** Create `robo/companheiros/sorteio.js`, `testes/robo/companheiros/sorteio.test.js`

**Interfaces:**
- Consumes: `criarJuntos`, `formatarTemporadas`, `companheirosDe`, `criarElencos`.
- Produces: `criarAcaso(semente: string) → () => [0, 1)` · `criarSorteio({ pool, base, times, jogos }) → { misteriosos: Q[], pessoa(id) → Pessoa|null, montar(id, semente) → { resposta, pistas } | { erro: string }, vale({ resposta, pistas }) → boolean }`.

- [ ] **Step 1: Testes que falham**, num mundo de mentira com 7 times: cinco pistas de times diferentes e pessoas diferentes; `jogos` crescente e a última é o famoso de mais jogos de todos; nunca aparece quem não é famoso, quem tem 19 jogos (ou 9 na seleção), nem goleiro quando a resposta é goleiro; com 4 times possíveis, 4 pistas; com 3, `{ erro: 'só 3 times com pista possível' }`; se outro da pool jogou com todas as pistas de qualquer combinação, `{ erro: 'sem resposta única' }`; mesma semente, mesmo desafio; dois "Paulinho 1988" recebem `detalhe` com o nome completo, os demais não têm o campo; `vale` é falso quando uma pista cai para menos de 20 jogos ou quando surge uma segunda resposta.
- [ ] **Step 2:** `node --test testes/robo/companheiros/sorteio.test.js` → FAIL
- [ ] **Step 3: Implementar.** `criarAcaso`: FNV-1a da semente e mulberry32. `montar`: fixa a pista de mais jogos; em até 40 tentativas, embaralha os outros times e sorteia um candidato por time até 5 pistas; fica com a primeira de 5 pistas e resposta única, senão a melhor de 4 e única. Resposta única: cruza os companheiros (em qualquer time, só da pool) de todas as pistas e sobra só o misterioso. O corte compara `n` antes de arredondar; `jogos` publicado é arredondado.
- [ ] **Step 4:** → PASS
- [ ] **Step 5: Commit** `Companheiros: sorteio das pistas com resposta única`

### Task 6: Robô semanal (`robo/preparar-desafios.js`)

**Files:** Create `robo/preparar-desafios.js`, `robo/companheiros/{ajustes,planejar}.js`, `testes/robo/companheiros/{ajustes,planejar,robo}.test.js`, `testes/companheiros-dados.test.js`, `.github/workflows/preparar-desafios.yml`, `dados/companheiros/**`; Modify `package.json` (`"desafios"`), `docs/OPERACAO.md`

**Interfaces:**
- Consumes: Tasks 4 e 5.
- Produces: `lerAjustes(texto) → { marcar: Map<data, Q>, trocar: Map<data, Set<Q>> }` · `planejar({ existentes: Map<data, Desafio>, hoje, ajustes, sorteio, dias = 60 }) → Map<data, Desafio>` (só os novos ou refeitos) · `prepararDesafios({ raiz, hoje, avisar }) → { novos, ultimo }`.

- [ ] **Step 1: Testes que falham**
  - `ajustes`: cabeçalho `acao;data;jogador;motivo`, `#` e linha vazia são ignorados; ação, data ou id inválidos → `/ajustes.csv, linha 2 inválida/`.
  - `planejar`, com sorteio de mentira: do nº 1 até hoje + 60, sem buraco; com tudo pronto, devolve vazio; ninguém se repete em 365 dias; dia passado ou de hoje nunca muda sozinho; dia futuro com `vale` falso é refeito; `marcar` futuro substitui o pronto, e outro dia futuro com o mesmo jogador é refeito; `marcar` em dia que já chegou é ignorado; `marcar` impossível → `/Pelé em 2027-10-23: só 3 times com pista possível/`, mesmo além dos 60 dias; `trocar` refaz inclusive dia passado, sem sortear de novo o trocado, e não faz nada na segunda execução; sem ninguém livre → `/sem jogador livre para 2027/`.
  - `robo`: numa pasta temporária grava `dias/`, `indice.json` e `nomes.json` nos formatos dos contratos; a segunda execução não altera nenhum arquivo; resposta publicada que saiu da pool continua em `nomes.json`; erro no ajuste → nada é gravado.
- [ ] **Step 2:** `node --test "testes/robo/companheiros/*.test.js"` → FAIL
- [ ] **Step 3: Implementar.** Ordem em `planejar`: marcados, depois os dias que faltam ou serão refeitos, do mais antigo ao mais novo; cada um embaralha `misteriosos` livres com a semente da data (`data#Q` quando houve troca) e usa o primeiro que `montar` aceita. `dados/companheiros/ajustes.csv` nasce com cabeçalho e um exemplo comentado de cada ação.
- [ ] **Step 4:** → PASS
- [ ] **Step 5: Gerar os desafios** com `node robo/preparar-desafios.js` e conferir com `testes/companheiros-dados.test.js`, que olha só a estrutura (a base muda todo mês): dias sem buraco de `primeiro` a `ultimo`, número certo, 4 ou 5 pistas de times diferentes, jogos crescentes e nunca abaixo do mínimo, resposta fora das pistas e presente em `nomes.json`, sem repetição em 365 dias fora dos marcados, `nomes.json` até 500 KB.
- [ ] **Step 6: Ler uma amostra de 20 desafios** à procura de pista absurda. Erro da base vira linha em `dados/carreiras/excecoes.csv` e os dias são refeitos.
- [ ] **Step 7: Workflow** copiado de `atualizar-carreiras.yml`: cron `'37 8 * * 4'`, `workflow_dispatch`, 15 minutos, mesmo grupo de concorrência, `node robo/preparar-desafios.js`, `npm test`, `git add dados/companheiros`, commit `dados: desafios AAAA-MM-DD`. `docs/OPERACAO.md` ganha "Desafio diário": como marcar, como trocar, o que fazer em cada mensagem de erro.
- [ ] **Step 8:** `npm test` → PASS. **Commit** `Companheiros: robô que prepara os desafios, com os primeiros dias`

### Task 7: Partida, histórico e compartilhar

**Files:** Create `js/companheiros/{partida,historico,compartilhar}.js`, `testes/companheiros/{partida,historico,compartilhar}.test.js`; Modify `js/comum/armazenamento.js` (exporta `localStoragePadrao`)

**Interfaces:** Produces:
- `criarPartida(desafio, lances = []) → { total, lances(), visiveis(), ultimaChance(), encerrada(), chutar(id) → 'acerto'|'erro'|'repetido'|'pista'|'encerrada', pular() → boolean, resultado() → Resultado|null }`
- `criarHistorico(armazenamento = localStoragePadrao()) → { ler(data) → Registro|null, guardar(data, registro), todos() → { [data]: Registro } }`
- `resumir(registros, hoje) → { sequencia, melhor, porPista: { 1..5: n }, ajuda, erros }`
- `textoCompartilhar({ n, data, total, resultado }, endereco = ENDERECO) → string`

- [ ] **Step 1: Testes que falham**
  - Partida de 5: começa com 1 pista; cada erro ou pulo abre outra; após 5 perdas, `ultimaChance()`; a sexta encerra com `{ acertou: false, pista: null, ajuda: false }`. Acerto com 3 abertas → `{ acertou: true, pista: 3, ajuda: false }`; na última chance → `{ acertou: true, pista: null, ajuda: true }`. `'repetido'` e `'pista'` não gastam chance. Recriar com `lances()` dá o mesmo estado; lance repetido na lista salva é ignorado.
  - Histórico: JSON estragado ou registro de formato errado → `null`; armazenamento que lança em `getItem`/`setItem` → `guardar` e `ler` funcionam na memória.
  - Resumo: acertos em 3, 4 e 5 de janeiro com hoje = 5 → sequência 3; hoje = 6 sem jogar → 3; hoje = 6 com erro → 0; com `noDia: false` não conta na sequência, mas conta em `porPista`; acerto com ajuda conta na sequência.
  - Compartilhar, texto exato da spec para acerto na 3ª de 5; `Acertei com ajuda 🟥🟥🟥🟥🟥🟨`; `Não acertei 🟥🟥🟥🟥🟥🟥`; com 4 pistas, `Acertei na 1ª pista 🟩⬜⬜⬜`.
- [ ] **Step 2:** `node --test "testes/companheiros/*.test.js"` → FAIL
- [ ] **Step 3: Implementar** os três módulos, sem DOM.
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5: Commit** `Companheiros: regras da partida, histórico e texto de compartilhar`

### Task 8: Busca de jogador, endereço e leitura dos dados

**Files:** Create `js/companheiros/{busca,rota,dados}.js`, `testes/companheiros/{busca,rota,dados}.test.js`

**Interfaces:** Produces:
- `criarBusca(jogadores) → { sugerir(texto, limite = 8) → Pessoa[], resolver(texto) → { tipo: 'ok'|'ambiguo'|'nenhum'|'vazio', id: Q|null }, pessoa(id) }` (recebe o array de `nomes.json`)
- `lerRota(hash, { hoje, primeiro }) → { tela: 'dia'|'anteriores', data }` · `escreverRota({ tela, data }) → '#dia=2027-01-05' | '#anteriores'`
- `carregarIndice(buscar?, base = '../dados/companheiros/')`, `carregarNomes(...)`, `carregarDia(data, ...) → Desafio`

- [ ] **Step 1: Testes que falham**
  - Busca: "zé ro" e " ZE RO " acham Zé Roberto; começo de qualquer palavra vale, meio não ("aldinho" não acha Ronaldinho); apelido de `outros` acha; quem começa pelo nome exibido vem antes, e no empate vale a fama. `resolver('Fred')` é `ok` mesmo havendo "Frederico"; `resolver('Paulinho')` com dois é `ambiguo`; texto que só um combina é `ok`.
  - Rota: `#dia=2026-12-20` abre esse dia; futura, anterior ao primeiro, `2026-02-30`, vazia → hoje; `#anteriores`.
  - Dados: resposta sem `ok` → `Error('dados indisponíveis')`; `carregarDia` devolve o desafio já desembaralhado.
- [ ] **Step 2:** → FAIL
- [ ] **Step 3: Implementar** com `normalizar` de `js/comum/nomes.js`.
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5: Commit** `Companheiros: busca de jogador, endereço do dia e leitura dos dados`

### Task 9: Página do jogo

**Files:** Create `companheiros/index.html`, `css/companheiros.css`, `js/companheiros/{app,ui-busca,ui-partida,ui-fim}.js`, `testes/apoio/companheiros.js`, `testes/tela/companheiros.mjs` (porta 8787); Modify `testes/tela/apoio.mjs` (serve os dados de teste), `testes/tela/publicacao.mjs`

**Interfaces:**
- Consumes: Tasks 4, 7 e 8.
- Produces: `montarBusca(raiz, { busca, aoEscolher(id), aoFalhar(tipo) }) → { limpar, focar }` · `montarPartida(raiz, { desafio, partida, busca, aoMudar, aoTerminar })` · `montarFim(raiz, { desafio, registro, resumo, trocado, aoAbrirDia })` · dados de teste: desafio B da conversa (Casemiro; Martial, Quaresma, Pepe, Oscar, Cícero) em 2027-01-04 e 2027-01-05, e 12 nomes com dois Paulinho 1988.

Tela (celular primeiro, tokens de `css/base.css`, claro e escuro):

```text
De Cabeça  COMPANHEIROS                    Jogos · Anteriores · Sobre
JOGO 2 · 5 DE JANEIRO DE 2027 · Nº 36
QUEM JOGOU COM TODOS ELES?
1  Anthony Martial   1995
2  Ricardo Quaresma  1983        ← pista nova, destacada e anunciada
3  ···
[ Digite um jogador            ] [Chutar]
[ Pular e ver a próxima ]        última aberta: "Pular e ver os clubes"; última chance: "Desistir"
Seus chutes: ✗ Bruno Fernandes · pulou
```

- [ ] **Step 1: Testes de tela que falham** (relógio fixo com `page.clock`; a 390 px e a 1280 px)
  - Errar, pular, acertar na 3ª: recados, pistas abertas e fim com "Era o Casemiro!", tabela com clube, "2014/15" e "~32 jogos" ("53 jogos" sem ~ para o Cícero), sequência e melhor sequência 1, contagem de acertos por pista, link para o dia anterior e o texto exato copiado. A pista nova aparece numa região `aria-live`.
  - Seis perdas: na última chance os 5 clubes aparecem e o botão é "Desistir"; o fim diz "Era o Casemiro." e "Não foi dessa vez".
  - Recarregar após 2 erros mantém 3 pistas; recarregar depois do fim mostra o fim.
  - Registro com outra `resposta`: terminado → fim com o aviso "Este desafio foi corrigido depois que você jogou."; no meio → começa do zero.
  - Lista de sugestões: setas, Enter, Esc, toque; `role="combobox"`, `aria-expanded`, `aria-activedescendant`; dois Paulinho mostram o nome completo e Enter sem escolha avisa "Mais de um jogador com esse nome. Escolha na lista."
  - Sem rolagem lateral a 390 px; nenhum erro no console; dados com 500 → `#erro-dados`.
- [ ] **Step 2:** `node testes/tela/companheiros.mjs` → FALHOU
- [ ] **Step 3: Implementar.** Prévia de link com título e descrição próprios e o ícone (`apple-touch-icon.png`, cartão `summary`), porque `img/og.png` é do Escalações. Compartilhar: `navigator.share` no celular, copiar no resto, e caixa de texto se nenhum funcionar.
- [ ] **Step 4:** → `companheiros: OK`. Olhar as telas claro e escuro, celular e computador, e ajustar.
- [ ] **Step 5: Commit** `Companheiros: página do jogo`

### Task 10: Dias anteriores e virada do dia

**Files:** Create `js/companheiros/ui-anteriores.js`; Modify `js/companheiros/app.js`, `companheiros/index.html`, `css/companheiros.css`, `testes/tela/companheiros.mjs`

**Interfaces:** Produces: `montarAnteriores(raiz, { hoje, primeiro, ultimo, registros })`.

- [ ] **Step 1: Testes de tela que falham**
  - `#anteriores`: do dia de ontem ao nº 1, cada linha com número, data e "Acertou na 3ª pista", "Acertou com ajuda", "Não acertou", "Começou" ou "Não jogou"; clicar abre `#dia=…`, e Voltar retorna à lista.
  - Desafio de outro dia terminado: entra na lista, não mexe na sequência.
  - Página aberta às 23:58 com 1 erro; o relógio passa da meia-noite: aparece "Chegou o desafio novo." com botão, a partida continua, e acertar conta na sequência. Pelo botão, o desafio novo também conta.
  - `indice.ultimo` anterior a hoje: "O desafio de hoje ainda não saiu." com link para os anteriores.
- [ ] **Step 2:** → FALHOU
- [ ] **Step 3: Implementar.** `noDia` = o desafio era o de hoje no momento em que foi aberto na tela (por link, pela lista ou pelo botão do aviso). A virada é conferida a cada minuto e quando a aba volta a ficar visível.
- [ ] **Step 4:** → `companheiros: OK`
- [ ] **Step 5: Commit** `Companheiros: dias anteriores e aviso do desafio novo`

### Task 11: Dados e regras da criação

**Files:** Create `js/companheiros/{codigo,criacao}.js`, `robo/companheiros/elencos.js`, `testes/companheiros/{codigo,criacao}.test.js`, `testes/robo/companheiros/elencos.test.js`; Modify `robo/preparar-desafios.js`, `js/companheiros/{partida,historico,compartilhar,dados,rota}.js` e os testes deles

**Interfaces:** Produces:
- `montarElencos({ pool, base, times, jogos, torneios }) → { times: { [Q]: TimeJson }, carreiras }`, gravado por `prepararDesafios` só no que mudou (arquivo de time que sumiu é apagado).
- `escreverCodigo({ modo: 'uma'|'todas', resposta: Q, pistas: [{ id, time }] }) → string` · `lerCodigo(texto) → objeto | null` (aceita o link inteiro).
- `companheirosNoTime(misterioso, time: TimeJson & { id }) → { id, nome, nasc, detalhe?, n, exato, temporadas, torneios, nivel }[]` · `nivelDaPista({ n, selecao, conhecido }) → 0..5` · `montarDesafio(codigo, times: Map) → Desafio & { modo, codigo }` (ou `Error('fora da base')`) · `outrasRespostas(codigo, times) → Pessoa[]`.
- `criarPartida(desafio, lances, modo = 'uma')`: em `'todas'`, chute errado não encerra, `pular()` mostra os clubes e, na segunda vez, desiste; `clubesVisiveis()`.

- [ ] **Step 1: Testes que falham:** ida e volta do código com 3 e 5 pistas nos dois modos; uma letra trocada ou cortada → `null`; o texto não contém os ids; níveis nos limites 2/3, 19/20 e 39/40 (metade na seleção); só aparece quem jogou junto, com as temporadas certas; dupla que deixou de valer → pista sem período; `outrasRespostas` acha o segundo; modo `'todas'`: acerto no 4º chute → `{ acertou: true, pista: null, ajuda: false, chutes: 4 }` e o texto `Acertei no 4º chute 🟥🟥🟥🟩`.
- [ ] **Step 2:** → FAIL · **Step 3: Implementar** com `criarJuntos` e `conviveram` · **Step 4:** `npm test` → PASS
- [ ] **Step 5: Gerar os arquivos** e conferir: todo time de `carreiras.json` tem arquivo, e cada arquivo tem até 60 KB.
- [ ] **Step 6: Commit** `Companheiros: elencos por time e o código do desafio criado`

### Task 12: Telas de criar e de jogar o desafio criado

**Files:** Create `companheiros/criar.html`, `js/companheiros/{criar,ui-criar}.js`, `css/criar.css`, `testes/tela/criar.mjs` (porta 8789); Modify `js/companheiros/{app,ui-partida,ui-fim}.js`, `companheiros/index.html`

- [ ] **Step 1: Testes de tela que falham:** escolher o misterioso, abrir um time, trocar a temporada, escolher 3 pistas; o time usado fica bloqueado e volta quando a pista sai; mover pista; aviso de resposta dupla; "Copiar link" só com 3 pistas; o link abre a partida com as mesmas pistas, nos dois modos; no modo "todas", quatro chutes e o fim com "4º chute"; código colado no campo abre o desafio, e código estragado avisa "Esse código está incompleto ou errado."; nada disso muda a sequência do diário; 390 px sem rolagem lateral.
- [ ] **Step 2:** → FALHOU · **Step 3: Implementar** · **Step 4:** → `criar: OK`, olhando as telas claro e escuro · **Step 5: Commit** `Companheiros: criar o próprio desafio e mandar por link`

### Task 13: Página inicial, sobre os dados e fechamento

**Files:** Modify `index.html`, `404.html`, `escalacoes/{index,sobre}.html` (link "Jogos"), `ferramentas/conferir-ao-vivo.mjs`, `README.md`, `docs/OPERACAO.md`, `testes/tela/{publicacao,sobre}.mjs`; Create `css/inicio.css`, `js/inicio.js`, `companheiros/sobre.html`, `testes/tela/inicio.mjs` (porta 8788)

- [ ] **Step 1: Testes de tela que falham**
  - Raiz: dois cartões com links para `companheiros/` e `escalacoes/`; no do Companheiros, "Desafio de hoje: nº 36", ou "Você já acertou o de hoje", "Você já jogou o de hoje"; `/#clube=CAM` continua indo para `/escalacoes/#clube=CAM`; sem JavaScript os links funcionam.
  - `companheiros/sobre.html`: seções `fonte`, `pistas`, `jogos` (o que é "~", como a estimativa é feita e quanto erra), `erros` (como avisar, pelo GitHub do projeto) e `creditos` com Wikipédia e link da CC BY-SA 4.0, Wikidata, ESPN e fontes Barlow.
  - 404 leva a `/de-cabeca/`.
- [ ] **Step 2:** `node testes/tela/inicio.mjs` → FALHOU
- [ ] **Step 3: Implementar.** `conferir-ao-vivo.mjs` passa a conferir a raiz, os dois jogos e a primeira pista do dia.
- [ ] **Step 4:** `npm test` → PASS e `npm run tela` → todas `OK`
- [ ] **Step 5: Commit** `Página inicial com os dois jogos e a página sobre os dados do Companheiros`

### Task 14: Publicar (autorizado pelo dono em 24/12)

- [ ] Revisão do conjunto, `npm test` e `npm run tela` verdes no ramo.
- [ ] Juntar em `main` sem reescrever história, trazendo antes o que os robôs tiverem gravado lá.
- [ ] Esperar o GitHub Pages e rodar `node ferramentas/conferir-ao-vivo.mjs https://nathanxavier015.github.io/de-cabeca/`.
