# Mix de escudos (jogo e diário) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pôr no ar o terceiro jogo do hub: um escudo misturado por dia, em que a pessoa descobre os times, com uma dica única por toque e, no fim, a origem de cada peça.

**Architecture:** Cada dia é uma imagem pronta mais um arquivo com o gabarito embaralhado e uma grade que diz de que time é cada ponto; a mesma grade acende as peças, entende o toque da dica e mostra a origem no escudo. A página `/mix/` reaproveita o que hoje é do Companheiros, que passa para `js/comum/`. Uma oficina local (`ferramentas/mix/`) transforma receitas em dias publicados.

**Tech Stack:** HTML, CSS e JavaScript puros; Node 22 (`node:test`); Playwright já instalado, só na oficina e nos testes de tela; GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-26-mix-de-escudos-design.md`. Este plano cobre a etapa 1. A tela de criar (etapa 2) terá plano próprio.

## Global Constraints

- Sem pacotes npm e sem build. Tudo em português. Nada pago. Módulos de `js/` rodam no navegador e no Node.
- O total de times não aparece antes do fim ou da dica: nem na tela, nem no texto alternativo, nem no nome dos arquivos, nem no que se compartilha (este, nunca).
- **6** erros encerram, em qualquer mix. **Uma** dica por partida. Barra de compartilhar sempre com **10** quadrados.
- O navegador nunca lê pontos de imagem (`getImageData`); só desenha a partir da grade.
- O mix fica sobre fundo claro nos dois temas. Celular a partir de 320 px, sem rolagem lateral.
- O dia vira à meia-noite de `America/Sao_Paulo`. Dia que já chegou só muda com correção explícita.
- O Companheiros não muda de comportamento.
- Testes nunca usam a internet nem o relógio real. Commits no ramo `claude/affectionate-pascal-3jyzie`, com `npm test` verde. Nada vai para `main` sem o sim do dono.

## Contratos de dados

```text
Grade      { l, a, r }   l×a pontos, linha a linha; r = base64 de pares (valor: 1 byte, repetições: LEB128). 0 = vazio
dados/mix/indice.json              { primeiro, ultimo }            nº do dia = diasEntre(primeiro, data) + 1
dados/mix/dias/AAAA-MM-DD.json     { n, tipo: 'clubes'|'selecoes', imagem: '0012.webp', d: embaralhar(Gabarito) }
  Gabarito   { times: TimeDoMix[], grade: Grade }                  times[0] = base; valor k da grade = times[k - 1]
  TimeDoMix  { id: Q, nome, pecas: 'o navio e “Manchester”', escudo: 'Q50602.png'|null, origem: Grade|null }
             origem: 1 = parte usada. null = sem destaque (escudo de outra época ou que não temos)
img/mix/dias/0012.webp · img/mix/escudos/Q50602.png (arquivo original da fonte; versão nova entra como Q50602-2.png)
dados/mix/times.json               { clubes: [[Q, nome, apelidos[]]], selecoes: [...] }   por fama
dados/mix/apelidos.csv             time;apelidos;nome              apelidos separados por vírgula
dados/mix/selecoes.csv             time;pais;apelidos              "Seleção Mexicana" vira "México"
dados/mix/calendario.csv           data;receita                    fonte da verdade da fila
ferramentas/mix/receitas/NNN.json  Receita (Task 8)                só códigos Q, nunca nomes de times
localStorage 'decabeca:mix'        { [data]: Registro }
Registro   { mix: 'Q1+Q2+…' (em ordem alfabética), chutes: Q[], dica: Q|null, desistiu, resultado: Resultado|null, noDia }
Resultado  { achados, total, erros, dica: boolean, completo: boolean, desistiu: boolean }
```

Medido: a grade de um mix de 500 px dá no máximo 70 KB (22 KB na rede). Escudo no arquivo original, 51 KB em média; converter para WebP pelo Chromium deu os mesmos 51 KB, então não convertemos.

## Review Focus

1. **Recarregar depois de usar a dica.** A dica continua gasta, e o contador e o destaque voltam. Teste na Task 5.
2. **Dedo impreciso na hora da dica** (fora do mix, na borda, em peça já achada). Nada disso gasta a dica: o toque marca o ponto e só "Acender" confirma. Testes nas Tasks 2 e 5.
3. **Nome que serve para vários** ("Atlético", "América"). Abre a lista e não conta erro. Teste na Task 5.
4. **Gabarito corrigido depois de alguém jogar.** Quem terminou mantém o resultado e vê o gabarito novo; quem estava no meio tem os chutes recontados. Testes nas Tasks 3 e 6.
5. **Imagem do mix que não carrega.** Aparece o erro com "Tentar de novo", e não um jogo vazio. Teste na Task 5.

---

### Task 1: O que os dois jogos usam vai para `js/comum/`

**Files:**
- Move: `js/companheiros/{embaralho,rota,busca,ui-busca,ui-anteriores}.js` → `js/comum/`; `testes/companheiros/{embaralho,rota,busca}.test.js` → `testes/comum/`
- Create: `js/comum/dias.js`, `js/comum/historico.js`, `js/comum/virada.js`
- Modify: `js/companheiros/{dias,historico,app,ui-partida,ui-criar}.js`, todos os que importam os movidos, `companheiros/index.html` (`modulepreload`)

**Interfaces — Produces:**
- `js/comum/dias.js`: `hojeEmBrasilia, somarDias, diasEntre, dataValida, dataPorExtenso` (como hoje). `js/companheiros/dias.js` fica com `PRIMEIRO_DIA` e `numeroDoDia` e reexporta o resto.
- `js/comum/historico.js`: `criarHistorico(armazenamento, chave, registroValido) → { todos, ler, guardar }`. O de `js/companheiros/historico.js` mantém a assinatura atual e chama este.
- `js/comum/ui-busca.js`: `montarBusca(raiz, { busca, fotos?, rotulo, botao, exemplo = 'Digite um jogador', lista = 'Jogadores', aoEscolher, aoFalhar })`. Sem `fotos`, a linha traz só o nome. Os ids `#jogador` e `#sugestoes` não mudam.
- `js/comum/ui-anteriores.js`: `montarAnteriores(raiz, { jogo, titulo, intro, hoje, primeiro, ultimo, registros, situacao: (registro|undefined) => [texto, tipo] })`; nº = `diasEntre(primeiro, data) + 1`.
- `js/comum/virada.js`: `acompanharDia({ aviso: HTMLElement, botao: HTMLElement, irParaHoje: () => void }) → { hoje: () => string }` (confere a cada 60 s e quando a página volta a aparecer).

- [ ] **Step 1:** Rode `npm test && npm run tela` e anote que tudo passa antes de mexer.
- [ ] **Step 2: Teste do histórico comum** em `testes/comum/historico.test.js`

```js
test('só entra registro que o jogo reconhece', () => {
  const guardado = JSON.stringify({ a: { ok: true }, b: { ok: false }, c: null });
  const h = criarHistorico({ getItem: () => guardado, setItem() {} }, 'x', (r) => r?.ok === true);
  assert.deepEqual(h.todos(), { a: { ok: true } });
});
```

- [ ] **Step 3:** Rode `node --test testes/comum/historico.test.js`. Esperado: FAIL, módulo não existe.
- [ ] **Step 4:** Mova com `git mv`, crie os três módulos e atualize os imports.
- [ ] **Step 5:** Rode `npm test && npm run tela`. Esperado: tudo passa, **sem alterar nenhuma asserção** dos testes do Companheiros (só caminhos de import).
- [ ] **Step 6:** Commit `refatora: partes do Companheiros que o novo jogo também usa`.

### Task 2: A grade

**Files:** Create `js/mix/grade.js`; Test `testes/mix/grade.test.js`

**Interfaces — Produces:**
- `codificar(l, a, valores: Uint8Array) → Grade` · `decodificar(grade) → Uint8Array` (lança `Error('grade estragada')` se a soma não der `l * a`)
- `noPonto(valores, l, a, x, y, raio = 12) → { k, x, y }|null`: o ponto não vazio mais próximo dentro do raio
- `manchas(valores, l, a, minimo = 40) → { k, x, y }[]`: regiões ligadas do mesmo valor com pelo menos `minimo` pontos, de cima para baixo e da esquerda para a direita; `x, y` é um ponto que pertence à região

- [ ] **Step 1: Testes**

```js
test('ida e volta, com o formato fixado', () => {
  assert.deepEqual(codificar(3, 2, Uint8Array.of(0, 0, 1, 1, 1, 2)), { l: 3, a: 2, r: 'AAIBAwIB' });
  const grande = new Uint8Array(500 * 300).fill(1, 200, 90000); // repetições acima de 127
  assert.deepEqual(decodificar(codificar(500, 300, grande)), grande);
  assert.throws(() => decodificar({ l: 3, a: 3, r: 'AAIBAwIB' }), /grade estragada/);
});
test('toque: vale o ponto mais próximo, até o raio', () => {
  const v = new Uint8Array(100 * 100); v[50 * 100 + 50] = 3;
  assert.deepEqual(noPonto(v, 100, 100, 50, 50), { k: 3, x: 50, y: 50 });
  assert.equal(noPonto(v, 100, 100, 58, 50).k, 3);
  assert.equal(noPonto(v, 100, 100, 70, 50), null);
  assert.equal(noPonto(v, 100, 100, -5, 200), null);
});
test('manchas: duas peças do mesmo time são duas paradas; sujeira não é', () => {
  const v = new Uint8Array(40 * 20);
  for (let y = 2; y < 12; y++) for (const x0 of [2, 28]) v.fill(2, y * 40 + x0, y * 40 + x0 + 10);
  v[19 * 40 + 20] = 5;
  const m = manchas(v, 40, 20);
  assert.deepEqual(m.map((p) => p.k), [2, 2]);
  assert.ok(m[0].x < m[1].x && m.every((p) => v[p.y * 40 + p.x] === 2));
});
```

- [ ] **Step 2:** Rode. FAIL. **Step 3:** Implemente. **Step 4:** Rode. PASS. **Step 5:** Commit `mix: a grade que diz de que time é cada ponto`.

### Task 3: A partida

**Files:** Create `js/mix/partida.js`; Test `testes/mix/partida.test.js`

**Interfaces — Produces:** `MAX_ERROS = 6`; `criarPartida(times: Q[], antes?: { chutes, dica, desistiu }) → Partida`

```text
chutar(id)   'certo' | 'errado' | 'repetido' | 'encerrada'
usarDica(id) 'ok' | 'achado' | 'usada' | 'encerrada'     dica() Q|null
faltam()     number|null    null enquanto a dica não foi usada e a partida não acabou: a tela não tem como mostrar o total
achados() Q[]   erros() number   encerrada() boolean   desistir()   resultado() Resultado|null   estado() { chutes, dica, desistiu }
```

- [ ] **Step 1: Testes** (times `['A','B','C']`)

```js
test('achar todos encerra na hora', () => {
  const p = criarPartida(['A', 'B', 'C']);
  assert.deepEqual(['B', 'X', 'X', 'B', 'A', 'C', 'Y'].map((t) => p.chutar(t)), ['certo', 'errado', 'repetido', 'repetido', 'certo', 'certo', 'encerrada']);
  assert.deepEqual(p.achados(), ['B', 'A', 'C']);
  assert.deepEqual(p.resultado(), { achados: 3, total: 3, erros: 1, dica: false, completo: true, desistiu: false });
});
test('o 6º erro encerra; desistir também', () => {
  const p = criarPartida(['A', 'B', 'C']);
  for (const t of ['1', '2', '3', '4', '5']) p.chutar(t);
  assert.equal(p.encerrada(), false);
  p.chutar('6');
  assert.deepEqual([p.encerrada(), p.resultado().completo, p.resultado().desistiu], [true, false, false]);
  const q = criarPartida(['A', 'B', 'C']); q.desistir();
  assert.equal(q.resultado().desistiu, true);
});
test('o total só existe depois da dica', () => {
  const p = criarPartida(['A', 'B', 'C']); p.chutar('A');
  assert.equal(p.faltam(), null);
  assert.equal(p.usarDica('A'), 'achado');
  assert.equal(p.faltam(), null, 'peça de time já achado não gasta');
  assert.equal(p.usarDica('B'), 'ok');
  assert.deepEqual([p.dica(), p.faltam()], ['B', 2]);
  assert.equal(p.usarDica('C'), 'usada');
  p.chutar('B'); assert.equal(p.faltam(), 1);
});
test('volta de onde parou, e o gabarito corrigido reconta os chutes', () => {
  const p = criarPartida(['A', 'B', 'C']); p.chutar('A'); p.chutar('D'); p.usarDica('B');
  assert.deepEqual(criarPartida(['A', 'B', 'C'], p.estado()).estado(), p.estado());
  const corrigida = criarPartida(['A', 'D', 'E'], p.estado());
  assert.deepEqual([corrigida.achados(), corrigida.erros(), corrigida.dica()], [['A', 'D'], 0, null], 'dica de um time que saiu é devolvida');
});
```

- [ ] **Step 2:** FAIL. **Step 3:** Implemente (o estado é só `chutes`, `dica` e `desistiu`; o resto se calcula). **Step 4:** PASS. **Step 5:** Commit `mix: regras da partida`.

### Task 4: Histórico, compartilhar e leitura dos dados

**Files:** Create `js/mix/historico.js`, `js/mix/compartilhar.js`, `js/mix/dados.js`; Test `testes/mix/{historico,compartilhar,dados}.test.js`

**Interfaces — Produces:**
- `CHAVE = 'decabeca:mix'`, `criarHistoricoDoMix(armazenamento?)`, `assinatura(times: Q[]) → string`
- `resumir(registros, hoje) → { sequencia, melhor, completos, semDica, media }`: `media` em %, arredondada; `semDica` = completos sem dica
- `barra(achados, total) → 0..10` · `comoFui(resultado) → '3 erros, sem dica'` · `textoCompartilhar({ n, data, resultado }, endereco = ENDERECO) → string`
- `carregarIndice, carregarTimes, carregarEscudosPequenos(buscar?, base?)`; `carregarDia(data, buscar?, base?) → { n, tipo, imagem, times, valores, l, a }`

- [ ] **Step 1: Testes**

```js
test('barra: proporção, e cheia só para quem achou todos', () => {
  assert.deepEqual([[9, 11], [11, 11], [15, 16], [1, 16], [0, 8]].map(([a, t]) => barra(a, t)), [8, 10, 9, 1, 0]);
});
test('texto não entrega times nem total', () => {
  const r = { achados: 9, total: 11, erros: 3, dica: false, completo: false, desistiu: false };
  assert.equal(textoCompartilhar({ n: 12, data: '2027-01-20', resultado: r }),
    'De Cabeça · Mix de escudos nº 12\n🟩🟩🟩🟩🟩🟩🟩🟩⬜⬜ 3 erros, sem dica\nhttps://nathanxavier015.github.io/de-cabeca/mix/#dia=2027-01-20');
  assert.match(textoCompartilhar({ n: 1, data: '2027-01-09', resultado: { ...r, achados: 11, erros: 0, dica: true, completo: true } }),
    /\nCompletei o mix! 🟩{10} nenhum erro, com dica\n/u);
  assert.equal(comoFui({ ...r, erros: 1 }), '1 erro, sem dica');
});
test('sequência: jogado até o fim no próprio dia, com pelo menos um chute', () => {
  const reg = (o = {}, r = {}) => ({ mix: 'A+B', chutes: ['A'], dica: null, desistiu: false, noDia: true, ...o,
    resultado: { achados: 1, total: 2, erros: 6, dica: false, completo: false, desistiu: false, ...r } });
  const dias = { '2027-01-03': reg(), '2027-01-04': reg({}, { achados: 2, completo: true }), '2027-01-05': reg({}, { achados: 2, completo: true, dica: true }) };
  assert.deepEqual(resumir(dias, '2027-01-05'), { sequencia: 3, melhor: 3, completos: 2, semDica: 1, media: 83 });
  assert.equal(resumir({ ...dias, '2027-01-05': reg({ chutes: [] }) }, '2027-01-05').sequencia, 0, 'desistir sem tentar');
  assert.equal(resumir({ ...dias, '2027-01-04': reg({ noDia: false }) }, '2027-01-05').sequencia, 1);
  assert.equal(resumir(dias, '2027-01-06').sequencia, 3, 'ainda dá tempo hoje');
});
```

  Em `dados.test.js`: `carregarDia` desembaralha e entrega `valores.length === l * a`; resposta 404 lança; `carregarEscudosPequenos` com erro devolve `[]`. Em `historico.test.js`: registro sem `chutes` em lista, ou com `resultado` sem `total` numérico, é ignorado.
- [ ] **Step 2:** FAIL. **Step 3:** Implemente. **Step 4:** PASS. **Step 5:** Commit `mix: histórico, texto de compartilhar e dados`.

### Task 5: A tela da partida, com a dica

**Files:**
- Create: `mix/index.html` (mesma estrutura de `companheiros/index.html`, sem o bloco "Desafie os amigos"), `css/mix.css`, `js/mix/{app,ui-partida,ui-mix}.js`, `testes/apoio/mix.js`, `testes/tela/mix.mjs` (porta 8792)
- Modify: `testes/tela/apoio.mjs` (serve `/dados/mix/` de `testes/apoio/mix.js` e `/img/mix/` com `apple-touch-icon.png`)

**Interfaces:**
- Consumes: Tasks 1 a 4.
- Produces: `montarMix(raiz, { src, valores, l, a, texto }) → { acender(ks: number[]|null), piscar(k) → Promise, escolher({ aoConfirmar(k), aoVoltar }), parar() }`. `montarPartida(raiz, { olho, mix, partida, busca, escudo: (time) => html, aoMudar, aoTerminar })`.

**Como funciona:**
- `montarMix`: `<img>` embaixo e um `<canvas>` por cima, do mesmo tamanho. `acender` apaga a imagem (`opacity: .16; filter: grayscale(1)`), desenha a máscara com `putImageData` em um canvas do tamanho da grade, amplia com suavização e usa `source-in` com a imagem. `piscar` dura 2000 ms; com `prefers-reduced-motion`, sem transição.
- `escolher`: um toque põe um anel no ponto dado por `noPonto`, sem acender nada (acender já entregaria onde a peça acaba). O botão "Acender" confirma. Setas percorrem `manchas`, anunciadas pela posição ("Peça no alto, à esquerda"), e Enter confirma.
- Fora do modo de escolha, tocar no mix abre um `<dialog>` com a imagem ampliada e rolável. Tocar em um time achado chama `piscar` com as peças dele.
- "Desistir" pede confirmação ("Desistir e ver os times?"). Toda mudança chama `aoMudar`, que guarda o registro na hora.
- Textos fixos: título "Quais times estão aqui?" ("Quais seleções estão aqui?"); intro "Este escudo mistura partes de vários, e ninguém sabe quantos. Digite um de cada vez: no 6º erro, acaba."; "Usar a dica"; modo da dica: olho "Sua única dica", título "Toque em uma peça", texto "Escolha uma que você não reconhece. Tudo o que for do mesmo time acende, e você fica sabendo quantos faltam.", botões "Acender" e "Guardar para depois"; depois dela, título "Faltam 4 times" / "Falta 1 time" (ou seleções) e botão "Ver o mix inteiro" / "Ver a dica".
- Recados: "Boa! E ainda tem mais."; "As peças acesas são do mesmo time."; "{nome} não está aqui. {n}º erro de 6."; "{nome} você já chutou."; "Essa peça é do {nome}, que você já achou. Escolha outra."; "Mais de um time com esse nome. Escolha na lista."; "Não achei “{texto}”. Confira o nome e escolha na lista.". Texto alternativo do mix: "Escudo misturado".
- Miniatura do achado: `img/times/` se houver; senão, `img/mix/escudos/`; senão, só o nome.

**Dados de teste** (`testes/apoio/mix.js`), 180×180, 5 pontos de borda vazia: base `Q101` Manchester United (1); `Q102` Porto (2) em x 10–50 e 130–170, y 10–50; `Q103` Real Madrid (3) em x e y 70–110; `Q105` São Paulo (4) em x 70–110, y 130–170. A lista de clubes traz ainda "Atlético de Madrid", "Atlético-MG" e "Benfica". Índice de 2026-12-30 a 2027-01-06; hoje é 2027-01-05.

- [ ] **Step 1: Verificações de tela** em `testes/tela/mix.mjs`, cada uma em 390×844 e 1280×900:

```js
// jogar
assert.equal(await texto(page, 'h1'), 'QUAIS TIMES ESTÃO AQUI?');
assert.equal(await page.locator('.vago').count(), 0);
assert.ok(!/\b4\b|quatro/i.test(await page.locator('#tela').innerText()), 'nada entrega o total');
await chutar(page, 'porto');     // recado 'Boa! E ainda tem mais.'; canvas visível; 1 achado
await chutar(page, 'benfica');   // 'Benfica não está aqui. 1º erro de 6.'
await chutar(page, 'atlético');  // lista aberta com 2 opções; continua 1 erro
// dica
await page.locator('#dica').click();
await tocarNoMix(page, 0.5, 0.5);                       // Real Madrid: aparece o anel, nada acende
assert.equal(await page.locator('#mix canvas').isVisible(), false);
await tocarNoMix(page, 0.17, 0.17); await page.locator('#acender').click();
await recado(page, 'Essa peça é do Porto, que você já achou. Escolha outra.');
assert.equal(await page.locator('.vago').count(), 0, 'não gastou');
await tocarNoMix(page, 0.5, 0.5); await page.locator('#acender').click();
assert.equal(await texto(page, 'h1'), 'FALTAM 3 TIMES');
assert.equal(await page.locator('.vago').count(), 3);
await page.reload();                                      // Review Focus 1
assert.equal(await texto(page, 'h1'), 'FALTAM 3 TIMES');
assert.equal(await page.locator('#dica').innerText(), 'Ver o mix inteiro');
```

  Outras verificações: "Guardar para depois" volta sem gastar; toque a mais de 12 pontos de qualquer peça não põe anel; pelo teclado (Tab até o mix, setas, Enter) dá para usar a dica; imagem com 404 mostra `#erro-dados` e "Tentar de novo"; 320 px sem rolagem lateral; tema escuro com fundo claro atrás do mix; sem `localStorage` a partida funciona; virada da meia-noite mostra o aviso sem perder a partida; hoje depois de `ultimo` mostra "Hoje não há mix novo" e um botão para o mais recente que a pessoa não terminou.
- [ ] **Step 2:** Rode `node testes/tela/mix.mjs`. FAIL. **Step 3:** Implemente. **Step 4:** Rode de novo e `npm test`. PASS. **Step 5:** Olhe capturas nos dois tamanhos e temas. **Step 6:** Commit `mix: tela da partida e dica por toque`.

### Task 6: O fim, a origem das peças e os anteriores

**Files:** Create `js/mix/{ui-fim,ui-origem,imagem}.js`; Modify `js/mix/app.js`, `css/mix.css`, `testes/tela/mix.mjs`

**Interfaces:**
- Consumes: `montarMix`, `ingresso`, `acoesDoResultado`, `ligarResultado`, `montarAnteriores`.
- Produces: `montarFim(raiz, { olho, mix, resultado, achados, chutes, resumo, trocado, n, data, ligacoes, focar })`; `abrirOrigem(k)` em um `<dialog>`; `desenhar(canvas, formato, { selo, canhoto, destaque, barra, src })`.

**Como funciona:**
- Título: "Você achou todos!" ou "Você achou 9 de 11". Com `focar`, os que faltaram acendem um a um, 900 ms cada, com o nome embaixo e um botão "Pular"; com `prefers-reduced-motion` ou ao reabrir, vai direto. Quem completou vê as peças de cada time acenderem em sequência, 120 ms cada.
- Números da pessoa: sequência, melhor sequência, mixes completos, completos sem dica e média de acerto.
- Gabarito: uma linha por time (escudo, nome, `pecas`, marca de achado ou não). Tocar na linha ou em uma peça do mix chama `abrirOrigem`.
- Origem, como no esboço aprovado: olho = `pecas`, título = nome, "No escudo original" (escudo com `origem` acesa), seta, "No mix" (mix com o time aceso), botões "Anterior", "Escudo inteiro" / "Só a parte usada", "Próximo". Sem `origem`: escudo inteiro e "O destaque não existe para este escudo: a peça veio de outra versão dele." Sem `escudo`: a imagem de `img/times/`. O escudo grande só é pedido ao abrir.
- Trocado depois de jogado: "Este gabarito foi corrigido depois que você jogou. Seu resultado continua valendo."
- Imagem de compartilhar: o mix em um cartão branco, a barra de 10 casas e `comoFui`; nunca nomes nem total.

- [ ] **Step 1: Verificações de tela**

```js
// 6 erros: título, ingresso e origem
assert.equal(await texto(page, 'h1'), 'VOCÊ ACHOU 1 DE 4');
assert.equal(pedidos.filter((u) => u.includes('/img/mix/escudos/')).length, 0, 'escudo grande só depois do toque');
await page.locator('.gabarito button', { hasText: 'Porto' }).click();
assert.equal(await texto(page, '#origem h2'), 'PORTO');
assert.equal(await page.locator('#origem canvas').count(), 2);
await page.locator('#origem').getByText('Próximo').click();
assert.equal(await texto(page, '#origem h2'), 'REAL MADRID');
await page.keyboard.press('Escape');
await tocarNoMix(page, 0.5, 0.78);                        // peça do São Paulo
assert.equal(await texto(page, '#origem h2'), 'SÃO PAULO');
assert.ok(!/ 4\b|de 4/.test(await page.locator('.ingresso').innerText()), 'o ingresso não traz o total');
```

  E: completo mostra "VOCÊ ACHOU TODOS!"; time com `origem: null` mostra o aviso; registro terminado com outra `mix` mostra a correção e mantém o placar; reabrir não anima; anteriores mostram "Completo", "Achou 1 de 4", "Começou" e "Não jogou"; copiar põe na área de transferência o texto da Task 4; a janela "Imagem" gera um PNG e, com `CanvasRenderingContext2D.prototype.fillText` trocado por um que anota os textos, nenhum deles traz nome de time nem o total.
- [ ] **Step 2:** FAIL. **Step 3:** Implemente. **Step 4:** PASS, e `npm test`. **Step 5:** Capturas. **Step 6:** Commit `mix: fim de jogo e origem de cada peça`.

### Task 7: O jogo dentro do site

**Files:** Create `mix/sobre.html`; Modify `index.html`, `js/inicio.js`, `css/inicio.css`, `testes/tela/{inicio,publicacao,sobre}.mjs`, `README.md`

- [ ] **Step 1: Testes.** Em `publicacao.mjs`, acrescente a `PAGINAS`: `['mix/', 'De Cabeça · Mix de escudos', ICONE]` e `['mix/sobre.html', 'Sobre os escudos · Mix de escudos', ICONE]`. Em `inicio.mjs`: três cartões, o terceiro "Mix de escudos" levando a `mix/`; `#hoje-mix` diz "Mix de hoje: nº 7", "Continue o de hoje: nº 7" ou "Você já jogou o de hoje"; sem os dados, fica "Um mix por dia".
- [ ] **Step 2:** FAIL. **Step 3:** Implemente. O cartão não promete a tela de criar, que é da etapa 2. `sobre.html` conta de onde vêm os escudos (ESPN, federações e arquivos do dono), que as marcas são dos respectivos clubes, que o projeto é de fã e sem fins comerciais, e como avisar de um erro (abrir um aviso no GitHub do projeto). **Step 4:** `npm run tela` e `npm test`. PASS. **Step 5:** Commit `mix: cartão na página inicial e página sobre`.

### Task 8: A oficina: de uma receita a um mix

**Files:** Create `ferramentas/mix/{recorte,imagens,receita}.mjs`, `ferramentas/mix/receitas/` ; Test `testes/ferramentas/mix/{recorte,receita}.test.js`

**Interfaces — Produces:**

```text
Imagem   { l, a, dados: Uint8ClampedArray RGBA }
Forma    { toque: [x, y], tolerancia = 60, dentro = false }       região ligada da mesma cor; dentro: e tudo o que ela cerca
       | { cor: [x, y], em: [x0, y0, x1, y1], tolerancia = 60 }   todos os pontos dessa cor na caixa (letras)
       | { poligono: [[x, y], …] } | { tudo: true }               só pontos com alfa ≥ 128; qualquer forma aceita fora: true (tira)
Receita montada { tipo, base: Q, margem = 0, apagar: [{ formas, cor: [x, y] }], pecas: [{ time: Q, nome, formas, x, y, tamanho, giro = 0, espelho = false }] }
                  x, y = centro da peça no mix; tamanho = maior lado, em pontos; a ordem da lista é a da frente
Receita pronta  { tipo, imagem: 'originais/03.png', times: [{ time: Q, nome, noMix: Forma[], noEscudo: Forma[]|null, escudo? }] }   times[0] = base
recorte.mjs     selecionar(imagem, formas) → Uint8Array (0|1) · pintar(imagem, mascara, [r, g, b]) → Imagem · maiorPedaco(mascara, l, a) → Uint8Array
imagens.mjs     abrirImagens() → { ler(caminho) → Imagem, gravar(caminho, imagem), compor(l, a, camadas) → { imagem, grade }, fechar() }   Playwright; WebP com qualidade 1
receita.mjs     executar(receita, { imagens, nomes, escudo: (Q) => caminho }) → { imagem, gabarito: Gabarito }
```

- [ ] **Step 1: Testes** com imagens sintéticas de 20×20 e um `imagens` falso:

```js
test('toque pega a região ligada; dentro pega o miolo; fora tira', () => {
  // anel vermelho de 10×10 com miolo azul, sobre branco, e um ponto vermelho solto
  assert.equal(soma(selecionar(anel, [{ toque: [5, 5] }])), 36);
  assert.equal(soma(selecionar(anel, [{ toque: [5, 5], dentro: true }])), 100);
  assert.equal(soma(selecionar(anel, [{ toque: [5, 5], dentro: true }, { toque: [9, 9], fora: true }])), 36);
  assert.equal(soma(selecionar(anel, [{ cor: [5, 5], em: [0, 0, 19, 19] }])), 37, 'o ponto solto entra');
});
test('receita pronta: a peça tira do que é da base', async () => {
  const { gabarito } = await executar(pronta, apoio);
  assert.deepEqual(gabarito.times.map((t) => t.id), ['Q1', 'Q2']);
  assert.deepEqual(contar(decodificar(gabarito.grade)), { 1: 300, 2: 100 });
  assert.equal(gabarito.times[1].origem, null, 'noEscudo null');
});
test('receita montada: duas peças do mesmo time viram um time só', async () => {
  const { gabarito } = await executar(montada, apoio);
  assert.equal(gabarito.times.length, 2);
  assert.equal(gabarito.times[1].pecas, 'a bola e a letra A');
  assert.equal(decodificar(gabarito.times[0].origem)[apagado], 0, 'o que saiu da base fica apagado');
});
test('receita ruim para com o motivo', async () => {
  await assert.rejects(executar({ ...montada, pecas: [{ ...montada.pecas[0], formas: [{ toque: [0, 0] }] }] }, apoio), /peça 1 \(a bola\): nada selecionado/);
  await assert.rejects(executar(comPecaEscondida, apoio), /a letra A: ficou escondida/);
});
```

- [ ] **Step 2:** FAIL. **Step 3:** Implemente. "Escondida" = menos de 40 pontos visíveis na grade. **Step 4:** PASS. **Step 5:** Confira `imagens.mjs` de verdade: refaça o Manchester City do esboço por receita e olhe o resultado. **Step 6:** Commit `mix: oficina`.

### Task 9: Publicar, folha de aprovação e conferência dos dados

**Files:** Create `ferramentas/mix/{escudos,publicar,folha}.mjs`, `ferramentas/mix/times.mjs`, `dados/mix/{apelidos,selecoes,calendario}.csv`; Test `testes/ferramentas/mix/{publicar,times}.test.js`, `testes/mix-dados.test.js`

**Interfaces — Produces:**
- `node ferramentas/mix/escudos.mjs Q1 Q2 …`: baixa em `img/mix/escudos/` o arquivo de 500 px da ESPN pelo código de `times.json` ou `escudos.csv`; nunca troca um que já existe.
- `node ferramentas/mix/folha.mjs 013 014 … --saida folha.png`: imagem numerada com cada mix e o gabarito embaixo, com as peças de cada time.
- `node ferramentas/mix/publicar.mjs [--corrigir AAAA-MM-DD]`: refaz `times.json`, `indice.json` e os dias do calendário.
- `montarTimes({ times, comEscudo, carreiras, apelidos, selecoes, respostas }) → { clubes, selecoes }`; `planejar({ calendario, publicados, hoje, corrigir }) → { gravar: string[], recusados: string[] }`

- [ ] **Step 1: Testes**

```js
test('dia que já chegou não muda sem --corrigir', () => {
  const o = { calendario: [['2027-01-09', '001'], ['2027-01-10', '014'], ['2027-01-11', '002']], publicados: { '2027-01-09': '001', '2027-01-10': '013' }, hoje: '2027-01-10' };
  assert.deepEqual(planejar(o), { gravar: ['2027-01-11'], recusados: ['2027-01-10'] });
  assert.deepEqual(planejar({ ...o, corrigir: '2027-01-10' }), { gravar: ['2027-01-10', '2027-01-11'], recusados: [] });
});
test('calendário com buraco, data repetida ou receita repetida é recusado', () => {
  const plano = (...calendario) => () => planejar({ calendario, publicados: {}, hoje: '2027-01-01' });
  assert.throws(plano(['2027-01-09', '001'], ['2027-01-11', '002']), /falta 2027-01-10/);
  assert.throws(plano(['2027-01-09', '001'], ['2027-01-09', '002']), /data repetida: 2027-01-09/);
  assert.throws(plano(['2027-01-09', '014'], ['2027-01-10', '014']), /receita repetida: 014/);
});
test('lista de chutes: todos com escudo, mais as respostas, por fama, seleções com nome de país', () => {
  const r = montarTimes(base);
  assert.deepEqual(r.clubes.map(([id]) => id), ['Q2', 'Q1', 'Q9'], 'Q9 não tem escudo, mas é resposta');
  assert.deepEqual(r.selecoes[0], ['Q164089', 'México', ['Seleção Mexicana']]);
});
```

  `testes/mix-dados.test.js` lê o que está publicado (e passa com a fila vazia): existe um dia para cada data do índice; `n` em ordem; toda resposta está na lista do seu tipo; nomes da lista sem repetição depois de `normalizar`; 5 a 16 times; cada valor de 1 a N aparece na grade com pelo menos 40 pontos; `imagem` é `NNNN.webp` e existe; todo `escudo` citado existe; `origem` tem as medidas do escudo.
- [ ] **Step 2:** FAIL. **Step 3:** Implemente e escreva `selecoes.csv` (as 115 da base) e `apelidos.csv` (os clubes brasileiros e europeus mais conhecidos: "Man City", "Barça", "Spurs", "Galo"…; e nomes atuais, como Shandong Taishan). **Step 4:** PASS. **Step 5:** Commit `mix: publicação e folha de aprovação`.

### Task 10: O aviso de fila curta

**Files:** Create `robo/conferir-fila-do-mix.js`, `.github/workflows/conferir-mix.yml`; Modify `testes/workflows.test.js`, `docs/OPERACAO.md`; Test `testes/robo/fila-do-mix.test.js`

**Interfaces — Produces:** `MINIMO = 15`; `avisoDaFila({ ultimo, hoje, abertos: string[] }) → { titulo, corpo }|null`; `conferir({ ler, gh, hoje })`

- [ ] **Step 1: Testes**

```js
test('avisa com menos de 15 dias, uma vez só', () => {
  assert.equal(avisoDaFila({ ultimo: '2027-01-25', hoje: '2027-01-10', abertos: [] }), null, '15 dias à frente');
  const a = avisoDaFila({ ultimo: '2027-01-24', hoje: '2027-01-10', abertos: [] });
  assert.equal(a.titulo, 'Mix de escudos: a fila está acabando');
  assert.match(a.corpo, /14 dias.*24 de janeiro de 2027/s);
  assert.equal(avisoDaFila({ ultimo: '2027-01-24', hoje: '2027-01-10', abertos: [a.titulo] }), null);
  assert.match(avisoDaFila({ ultimo: '2027-01-08', hoje: '2027-01-10', abertos: [] }).corpo, /acabou/);
});
```

  Em `workflows.test.js`: `cron: '23 9 * * 5'`, `workflow_dispatch`, `issues: write`, `contents: read`, `node-version: 22`, `node robo/conferir-fila-do-mix.js`.
- [ ] **Step 2:** FAIL. **Step 3:** Implemente; `gh` é uma função injetada, e o workflow passa `GH_TOKEN: ${{ github.token }}`. Em `OPERACAO.md`: como a fila funciona, como corrigir um dia e o que fazer quando o aviso chegar. **Step 4:** PASS. **Step 5:** Commit `mix: aviso de fila curta`.

### Task 11: Os 12 mixes do dono

**Depende de:** o gabarito dele. As Tasks 1 a 10 não dependem.

**Files:** Create `ferramentas/mix/originais/`, `ferramentas/mix/receitas/001.json` a `012.json`, `img/mix/escudos/*`

- [ ] **Step 1:** Compare o gabarito dele com `gabarito-dos-12-mixes.md` do rascunho e pergunte, de uma vez só, o que não bater.
- [ ] **Step 2:** Baixe os escudos. Seleções: os 8 arquivos que ele mandou fecham o do Paraguai. Para o do Chile, procure os escudos das federações; o que não aparecer fica com a bandeira e `origem: null`.
- [ ] **Step 3:** Uma receita pronta por mix, com `noMix` e `noEscudo` de cada time.
- [ ] **Step 4:** Para cada mix, gere uma folha de conferência com cada time aceso, no mix e no escudo, e olhe uma por uma: nenhuma peça sem dono, nenhuma sobra de outra peça.
- [ ] **Step 5:** Mande ao dono a folha com os 12 gabaritos e espere o sim. **Step 6:** Commit `mix: os 12 primeiros`.

### Task 12: O primeiro lote

- [ ] **Step 1:** Escreva 36 ideias antes de recortar, uma linha cada: base, times, recurso principal e motivo de cada peça. Nenhum recurso passa de metade do lote; 5 a 16 times, a maioria entre 6 e 10; até metade dos times de um mix depende só de letra, bola ou estrela; bases sem repetir e com clubes brasileiros em pelo menos um terço.
- [ ] **Step 2:** Monte em grupos de 6 (`013.json` em diante). Olhe cada um ampliado e refaça o que tiver sobra de recorte, peça ilegível em 320 px ou peça sem motivo.
- [ ] **Step 3:** Mande o primeiro grupo de 6 ao dono e ajuste o estilo pela resposta **antes** de montar os outros 30.
- [ ] **Step 4:** Mande o resto em folhas numeradas. Entram na fila só os aprovados, até completar 30. **Step 5:** Commit `mix: primeiro lote aprovado`.

### Task 13: Estreia

- [ ] **Step 1:** Combine a data com o dono. `calendario.csv` começa 7 dias antes dela, com os 12 dele e os do lote alternados e os dois de seleções separados por pelo menos 10 dias. Rode `node ferramentas/mix/publicar.mjs`.
- [ ] **Step 2:** Rode `npm test && npm run tela`. Jogue três dias do começo ao fim com os dados de verdade, no tamanho de celular, e olhe as capturas.
- [ ] **Step 3:** Revisão do ramo inteiro (superpowers:requesting-code-review).
- [ ] **Step 4:** Traga `main` para o ramo, rode os testes de novo e peça ao dono o sim para publicar. **Step 5:** Depois de publicado, abra o site, jogue o dia e confira o cartão da página inicial.
