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

Tirado de 12 exemplos do dono e da explicação dele. Os recursos abaixo compõem a identidade; **nenhum é obrigatório nem está em todo mix**. O dono pediu equilíbrio.

**Recursos**
- **Trocar igual por igual:** bola por outra bola, leão por outro leão, letra pela mesma letra de outro escudo, no mesmo lugar.
- **Ideia:** a ave do México pousada na ponta da estrela do Chile.
- **Simetria:** dois touros olhando para a bola do Barcelona.
- **Tema:** só bichos, só seleções.
- **Palavra** formada com letras de times ("MIX").
- **Encaixe simples:** um símbolo que cabe bem em um espaço vazio da base.

**O que vale sempre**
1. **Toda peça tem um motivo para estar onde está.** Nada parece jogado em qualquer lugar.
2. **Um escudo é a base** e mantém contorno, cores e divisões. Ele também é resposta.
3. **A peça é um símbolo inteiro**, recortado pelo contorno e com a cor original. Pode espelhar, girar e mudar de tamanho.

**Equilíbrio (C)**
- Um mix costuma juntar dois ou três recursos, e nenhum recurso domina mais da metade de um lote.
- No máximo metade dos times de um mix depende só de letra, bola ou estrela; os outros têm um símbolo que quem conhece o escudo reconhece.
- De 5 a 16 times, a maioria entre 6 e 10. O da Caldense, do dono, tem 19, e o dos times chamados Inter, 4 (aprovado por ele).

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

**Ninguém sabe quantos times há** (decisão do dono). A tela não mostra casas vazias, total nem quanto falta, e nada mais no jogo entrega esse número.

1. A tela mostra a data, o número do dia, se o mix é de clubes ou de seleções, e o mix grande. Tocar nele amplia.
2. A pessoa digita um time e escolhe na lista, que traz **só nomes**, sem escudos. Valem acento, apelido e nome curto. Mix de seleções lista seleções; mix de clubes, clubes.
3. **Acertou:** as peças daquele time **acendem** por uns 2 segundos, com o resto do mix apagado, e o time entra na lista de achados com o escudo original (seleção sem escudo guardado mostra a bandeira, que o site já tem). O recado diz "Boa! E ainda tem mais.". Tocar em um time achado acende as peças dele de novo.
4. **Errou:** marca um erro. O **6º erro** encerra a partida, em qualquer mix (C): se o limite mudasse com o tamanho, entregaria o total. Repetir um chute não custa nada.
5. Achou todos: acaba na hora, com festa. Também acaba no 6º erro ou se a pessoa desistir. A partida fica salva no navegador.

**A dica** (decisão do dono: uma só por partida, sempre com a mesma informação: quantos times faltam e as peças de um time específico em destaque). Como funciona (C):

1. "Usar a dica" pede para **a pessoa tocar na peça que travou**. Ela decide onde gastar a única dica. O toque marca o ponto e um botão "Acender" confirma, para um dedo torto não gastar a dica. Dá para voltar sem gastar.
2. **Tudo o que é do mesmo time acende**, e o resto do mix fica apagado. Quem achava que o navio e as letras eram de times diferentes descobre que são de um só. Tocar no fundo acende a base.
3. **O contador aparece e fica até o fim:** "Faltam 4 times", com quatro casas vazias ao lado dos achados. Ele desce a cada acerto.
4. "Ver o mix inteiro" e "Ver a dica" alternam o destaque, que continua disponível até o fim.

Tocar em peça de um time já achado não gasta a dica: o jogo avisa de quem é. A dica não custa erro, mas o resultado conta se foi usada. Pelo teclado, as setas passam de peça em peça.

Outros caminhos para a dica: o jogo escolher o time (menos escolha, e pode cair em um que a pessoa já sabia, só não tinha digitado) ou girar uma roleta entre os que faltam (divertido uma vez, mas é sorte).

**Fim.** Os times que faltaram acendem um a um, com o nome. Depois vêm o ingresso, o gabarito, os números da pessoa e o link para o dia anterior.

**De onde veio cada peça** (pedido do dono). No gabarito, tocar em um time da lista **ou em uma peça do mix** abre o escudo original daquele time, grande, com a parte usada acesa e o resto apagado, e logo abaixo o mix com as mesmas peças acesas. "Escudo inteiro" mostra o original com todas as cores; "Anterior" e "Próximo" passam por todos os times. Na base, fica aceso o que restou dela, e o apagado é o que saiu.

Só existe depois do fim: durante a partida, o escudo original inteiro ajudaria a achar os outros por eliminação (C).

**Compartilhar**, sem revelar os times nem o total, porque o amigo ainda vai jogar:

```
De Cabeça · Mix de escudos nº 12
🟩🟩🟩🟩🟩🟩🟩🟩⬜⬜ 3 erros, sem dica
https://nathanxavier015.github.io/de-cabeca/mix/#dia=2027-01-20
```

A barra tem sempre 10 quadrados, na proporção do que a pessoa achou, e só fica cheia para quem achou todos ("Completei o mix!"). A imagem do ingresso traz a barra e **o próprio mix**, para dar vontade de jogar.

**Números da pessoa (C).** A sequência conta dias seguidos **jogados até o fim no próprio dia**, com pelo menos um chute, e não só os completos: achar os 14 de um mix difícil é raro. Ao lado: mixes completos, completos sem dica e média de acerto.

## Dias e fila

- Vira à meia-noite de Brasília. `#dia=AAAA-MM-DD` abre um dia. Dia que já chegou não muda, salvo erro no gabarito.
- **Estreia (C):** os 12 mixes do dono e um primeiro lote de 30, misturados. Começa com 7 dias anteriores abertos, então sobram cerca de 5 semanas à frente.
- **Aprovação:** Claude manda o lote em uma imagem numerada, com os gabaritos. O dono responde quais saem ou o que mudar. Só o aprovado ganha data.
- **Avisos** (decisão do dono): todo dia um robô confere a fila. Com menos de 15 dias, abre um aviso no GitHub, que chega por e-mail ao dono. Em janeiro e em agosto, outro aviso lembra de atualizar as ligas dos filtros.
- **Fila vazia:** a página diz que hoje não há mix novo e oferece um anterior que a pessoa não jogou.

## Criar

Página própria, no celular ou no computador:

1. **Base:** escolher um clube. O escudo aparece grande.
2. **Peças:** escolher outro clube e tocar na parte do escudo dele que interessa. Ela pode entrar solta, para a pessoa pôr onde quiser, ou **no lugar de um símbolo da base**, já na posição e no tamanho do que saiu. Também dá para só apagar um símbolo.
3. **Recorte:** um toque pega uma área, e outros toques somam ou tiram. "Com o que está dentro" pega também o miolo, como os gomos de uma bola.
4. **Ajuste:** arrastar, girar, mudar o tamanho, espelhar, **repetir do outro lado** (para os pares simétricos), pôr na frente ou atrás, desfazer. O teclado também move a peça.
5. **Mandar:** com 3 a 16 clubes e até 24 peças, saem o link e o código, e dá para testar antes.
6. **Continuar depois** (pedido do dono): o rascunho fica salvo no aparelho, e um segundo link leva a montagem para outro lugar, mesmo incompleta. Ele abre a tela de criar e mostra os times; por isso o link de jogar não abre a montagem, nem trocando o endereço à mão. Se já houver outra montagem no aparelho, pergunta antes de trocar.

- O link leva a receita: base, o que foi apagado, peças, recortes e posições. São cerca de 90 letras em um mix pequeno e 330 no maior. Como no Companheiros, o código é embaralhado e tem dígito de conferência; ninguém consegue pôr texto ou imagem própria no site por ele.
- Quem abre joga a mesma partida do diário, com a mesma dica única e "Mix de um amigo" no lugar da data. O gabarito também mostra de onde veio cada peça, só sem a descrição por escrito. Não conta na sequência.
- **Filtros** (pedido do dono: "é difícil lembrar elementos de cabeça"): por **liga** e pelo que há **no escudo** (pássaro, torre, arma, bola, coroa, listras…), sozinhos ou juntos, na escolha da base e na das peças. Cada opção diz quantos escudos tem; a que não teria nenhum fica apagada (C). Todo escudo está em uma liga só; país com poucos escudos se junta aos vizinhos ("Outros da Europa").
- Clubes: cerca de 500, os mais conhecidos e os que aparecem nos mixes do dono. Escudo cujo recorte sai ruim fica fora da lista.

## Dados e imagens

- **Escudos grandes** (`img/mix/escudos/`): 500 px, da mesma fonte dos atuais, no arquivo original: 51 KB cada em média, então 500 somam cerca de 25 MB. Cada visita baixa só os que usa.
- **Mapa de áreas:** um arquivo por escudo, feito por robô, que diz a que área cada ponto pertence e o que está dentro de quê. O navegador não lê os pontos da imagem, porque alguns navegadores embaralham essa leitura de propósito.
- **Link que não quebra:** o par escudo e mapa que já foi publicado nunca é trocado. Escudo novo do clube entra como outro item.
- **Mix do dia:** uma imagem pronta, um mapa que diz de que time é cada ponto (é ele que acende as peças e entende o toque da dica) e o gabarito embaralhado, com número no nome do arquivo e nunca o time. Assim os 12 mixes do dono, que só existem como imagem, funcionam igual aos novos; testado com o do Manchester United.
- **Origem das peças:** para cada time do mix, as partes do escudo original que foram usadas. Nos mixes feitos com o recorte do site, inclusive os criados, isso já está na receita. Nos 12 do dono, Claude marca à mão uma vez; testado com o Manchester City. Se a peça veio de uma versão antiga do escudo, é preciso o arquivo dela. Sem ele, o gabarito mostra o escudo atual sem destaque e avisa.
- O escudo grande do gabarito só é baixado quando a pessoa toca, para não aparecer antes do fim.
- **Lista de chutes:** os clubes que já têm escudo no site (1.218), com apelidos, e as seleções. Um teste garante que toda resposta está na lista.
- **Oficina** (`ferramentas/`): monta os mixes dos lotes com o mesmo código de recorte da tela de criar, pelo Playwright, que o projeto já usa.

## Site

- `/mix/`, `/mix/criar.html` e `/mix/sobre.html` (origem dos escudos, como avisar de um erro, marcas dos respectivos clubes). Terceiro cartão na página inicial, com a situação do dia.
- Datas, histórico, campo de busca e embaralho saem de `js/companheiros/` para `js/comum/` quando os dois jogos usarem. O Companheiros não muda de comportamento.
- Celular primeiro, claro e escuro. O mix fica sobre fundo claro nos dois temas, porque muitas peças são pretas ou azul-escuras.
- O jogo é visual por natureza. Para leitor de tela, acertos, erros e a dica são anunciados, e o texto do mix também não diz quantos times há.

## Ordem de construção

1. **Jogo e diário:** partida, dias, ingresso, os 12 do dono, a oficina e o primeiro lote. Já pode ir ao ar.
2. **Criar:** a tela, o link e a partida criada.

## Restrições

As do projeto: site estático, sem pacotes, sem build, Node 22, tudo em português, nada pago. Testes unitários e de tela com dados de teste, como nos outros jogos.

## O que depende do dono

- O gabarito dos 12 exemplos e, quando a peça veio de um escudo antigo ou que o site não tem, o arquivo dele.
- Aprovar cada lote.

## O que fica com quem constrói

Textos de interface não fixados aqui, layout fino, formato dos arquivos e do código, como o robô separa as áreas.
