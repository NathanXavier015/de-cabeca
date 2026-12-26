# Mix de escudos · Design

Data: 2026-12-26 · Ideia, estilo e decisões: Nathan (dono do projeto) · Redação: Claude, a partir da conversa de brainstorming. O que Claude decidiu está marcado com (C).

## Intenção

Terceiro jogo do hub. A pessoa vê um escudo montado com partes de escudos de vários times e tenta listar todos. Nasceu de uma brincadeira que o dono faz com os amigos, montando os escudos à mão. Sucesso: os mixes parecerem feitos por ele, e os amigos voltarem todo dia e criarem os próprios.

## Objetivos

- Um mix por dia, igual para todo mundo, com os dias anteriores abertos.
- Mixes no estilo do dono (abaixo), aprovados por ele.
- Qualquer um monta o próprio mix no site e manda por link.
- Mesma família do Companheiros: dias, histórico, ingresso, visual.

## Antiobjetivos

- Peça jogada em qualquer lugar, só para encher o escudo.
- Mix feio ou com sobra de recorte publicado sem ninguém ter olhado.
- Lista de sugestões que entregue a resposta.
- Link criado que para de abrir, ou que muda de aparência, depois de uma atualização.

## Fora do escopo (agora)

- Enviar imagem pronta por link: sem servidor, a imagem não cabe no endereço.
- Seleções na tela de criar: só temos 8 escudos de federação (C). No diário elas entram.
- Recorte à mão livre, sala ao vivo e ranking entre pessoas.

## O estilo

Tirado de 12 exemplos do dono e da explicação dele. Vale para todo mix do diário.

1. **Trocar igual por igual.** É a marca dele: bola por outra bola, leão por outro leão, letra pela mesma letra de outro escudo, no mesmo lugar e tamanho.
2. **O que não é troca precisa de um motivo.** Uma ideia (a ave do México pousada na ponta da estrela do Chile), um par simétrico (dois touros olhando para a bola do Barcelona), um tema (só bichos, só seleções) ou uma palavra formada com letras.
3. **Um escudo é a base** e mantém contorno, cores e divisões. Ele também é resposta.
4. **A peça é um símbolo inteiro**, recortado pelo contorno e com a cor original. Pode espelhar, girar e mudar de tamanho.
5. **Dificuldade equilibrada (C):** no máximo metade dos times depende só de letra, bola ou estrela; os outros têm um símbolo que quem conhece o escudo reconhece.
6. **Tamanho (C):** de 5 a 16 times, a maioria entre 6 e 10.

## Abordagens

**De onde vêm os mixes do dia**

1. **Lotes que o dono aprova (escolhida por ele).** Claude monta dezenas de uma vez, o dono descarta os ruins e o resto entra na fila, junto com os que ele mesmo fizer. Custo: a fila precisa ser reabastecida.
2. Robô sorteia sozinho. Nunca acaba, mas não entende ideia nem simetria, e no teste saíram recortes com defeito que só apareceram olhando.
3. Só o dono monta. A melhor qualidade, mas o jogo para quando ele não tiver tempo.

**Como a pessoa recorta na tela de criar (C)**

1. **Tocar no símbolo e ele se soltar (escolhida).** Cada escudo já vem com um mapa das áreas dele. Funciona no dedo, recorta pelo contorno e cabe em um link curto.
2. Retângulo ou círculo. Simples, mas leva o fundo junto, e o resultado não parece um mix.
3. Contorno à mão livre. Aceita qualquer forma, mas é difícil no celular e alonga muito o link.

## Partida

1. A tela mostra a data, o número, o mix grande e uma casa vazia por time, com a da base marcada. A pessoa sabe quantos faltam. Tocar no mix amplia.
2. Ela digita um time e escolhe na lista, que traz **só nomes**, sem escudos. Valem acento, apelido e nome curto. Mix de seleções lista seleções; mix de clubes, clubes.
3. **Acertou:** a casa ganha o escudo original e o nome, e todas as peças daquele time se destacam no mix. Seleção sem escudo guardado mostra a bandeira, que o site já tem.
4. **Errou:** perde uma chance. O **5º erro** encerra a partida em mix de até 8 times; acima disso, o **8º** (C). Repetir um chute não custa nada.
5. **Dica (C):** custa um erro e mostra o país de um time que falta; no mix de seleções, o continente. Não dá para pedir quando o próximo erro encerra a partida.
6. Acaba quando a pessoa acha todos, gasta os erros ou desiste. A partida fica salva no navegador.

**Fim.** O gabarito: cada time com o escudo e o que veio dele ("a coroa", "a letra L"). Tocar em um time destaca as peças. Depois, o ingresso, os números da pessoa e o link para o dia anterior.

**Compartilhar**, sem revelar nada:

```
De Cabeça · Mix de escudos nº 12
9 de 11 times, 3 erros 🟩🟩🟩🟩🟩🟩🟩🟩🟩⬜⬜
https://nathanxavier015.github.io/de-cabeca/mix/#dia=2027-01-20
```

A imagem do ingresso traz o placar e **o próprio mix**, para dar vontade de jogar.

**Números da pessoa (C).** A sequência conta dias seguidos **jogados até o fim no próprio dia**, e não só os completos: achar os 14 de um mix difícil é raro. Ao lado: mixes completos e média de acerto.

## Dias e fila

- Vira à meia-noite de Brasília. `#dia=AAAA-MM-DD` abre um dia. Dia que já chegou não muda, salvo erro no gabarito.
- **Estreia (C):** os 12 mixes do dono e um primeiro lote de 30, misturados. Começa com 7 dias anteriores abertos, então sobram cerca de 5 semanas à frente.
- **Aprovação:** Claude manda o lote em uma imagem numerada, com os gabaritos. O dono responde quais saem ou o que mudar. Só o aprovado ganha data.
- **Aviso:** toda semana um robô confere a fila. Com menos de 15 dias, abre um aviso no GitHub, que chega por e-mail ao dono.
- **Fila vazia:** a página diz que hoje não há mix novo e oferece um anterior que a pessoa não jogou.

## Criar

Página própria, no celular ou no computador, em torno da ideia de **trocar**:

1. **Base:** escolher um clube. O escudo aparece grande.
2. **Trocar:** tocar em um símbolo da base e escolher outro clube. O escudo dele abre; a pessoa toca na parte que quer, e ela entra **no mesmo lugar e tamanho** do que saiu. Também dá para só apagar ou só acrescentar.
3. **Recorte:** um toque pega uma área, e outros toques somam ou tiram. "Com o que está dentro" pega também o miolo, como os gomos de uma bola.
4. **Ajuste:** arrastar, girar, mudar o tamanho, espelhar, **repetir do outro lado** (para os pares simétricos), pôr na frente ou atrás, desfazer. O teclado também move a peça.
5. **Mandar:** com 3 a 16 clubes e até 24 peças, saem o link e o código, e dá para testar antes. O rascunho fica salvo.

- O link leva a receita: base, o que foi apagado, peças, recortes e posições. São cerca de 90 letras em um mix pequeno e 330 no maior. Como no Companheiros, o código é embaralhado e tem dígito de conferência; ninguém consegue pôr texto ou imagem própria no site por ele.
- Quem abre joga a mesma partida do diário, com "Mix de um amigo" no lugar da data. O gabarito não traz a descrição das peças. Não conta na sequência.
- Clubes: cerca de 500, os mais conhecidos e os que aparecem nos mixes do dono. Escudo cujo recorte sai ruim fica fora da lista.

## Dados e imagens

- **Escudos grandes** (`img/mix/escudos/`): 500 px, da mesma fonte dos atuais. Medidos 202, dão 34 KB cada em WebP sem perda, então 500 somam cerca de 17 MB. Cada visita baixa só os que usa.
- **Mapa de áreas:** um arquivo por escudo, feito por robô, que diz a que área cada ponto pertence e o que está dentro de quê. O navegador não lê os pontos da imagem, porque alguns navegadores embaralham essa leitura de propósito.
- **Link que não quebra:** o par escudo e mapa que já foi publicado nunca é trocado. Escudo novo do clube entra como outro item.
- **Mix do dia:** uma imagem pronta, um mapa de qual peça está em cada ponto e o gabarito embaralhado, com número no nome do arquivo e nunca o time. Assim os 12 mixes do dono, que só existem como imagem, funcionam igual aos novos.
- **Lista de chutes:** os clubes que já têm escudo no site (1.218), com país e apelidos, e as seleções. O país vem do Wikidata. Um teste garante que toda resposta está na lista.
- **Oficina** (`ferramentas/`): monta os mixes dos lotes com o mesmo código de recorte da tela de criar, pelo Playwright, que o projeto já usa.

## Site

- `/mix/`, `/mix/criar.html` e `/mix/sobre.html` (origem dos escudos, como avisar de um erro, marcas dos respectivos clubes). Terceiro cartão na página inicial, com a situação do dia.
- Datas, histórico, campo de busca e embaralho saem de `js/companheiros/` para `js/comum/` quando os dois jogos usarem. O Companheiros não muda de comportamento.
- Celular primeiro, claro e escuro. O mix fica sobre fundo claro nos dois temas, porque muitas peças são pretas ou azul-escuras.
- O jogo é visual por natureza. Para leitor de tela, o texto do mix diz só quantos times há, e acertos, erros e dicas são anunciados.

## Ordem de construção

1. **Jogo e diário:** partida, dias, ingresso, os 12 do dono, a oficina e o primeiro lote. Já pode ir ao ar.
2. **Criar:** a tela, o link e a partida criada.

## Restrições

As do projeto: site estático, sem pacotes, sem build, Node 22, tudo em português, nada pago. Testes unitários e de tela com dados de teste, como nos outros jogos.

## O que depende do dono

- O gabarito dos 12 exemplos: Claude manda uma lista para corrigir.
- Aprovar cada lote.

## O que fica com quem constrói

Textos de interface não fixados aqui, layout fino, formato dos arquivos e do código, como o robô separa as áreas.
