# De Cabeça

Jogos de memória sobre futebol, direto no navegador:

- **Escalações**: escolha um clube e um período e escreva, contra o relógio, os 11 jogadores que mais jogaram em cada temporada. Um nome certo preenche todas as temporadas em que o jogador aparece.
- **Companheiros**: descubra o jogador misterioso do dia pelos companheiros de carreira dele, cada um de um clube ou seleção diferente. Os dias passados continuam abertos, e qualquer um pode criar o próprio desafio e mandar por link.
- **Mix de escudos**: um escudo por dia, montado com partes de escudos de vários times. Descubra todos, com uma dica só e sem saber quantos são. No fim, cada peça mostra de que escudo veio. Também dá para montar o seu mix com os escudos de mais de 550 clubes e mandar por link.

**Jogue em https://nathanxavier015.github.io/de-cabeca/**

O site é estático (HTML, CSS e JavaScript puros, sem build e sem dependências) e roda no GitHub Pages. Nos três jogos, o resultado vira um ingresso que pode ser copiado como texto, mandado pelo WhatsApp ou salvo como imagem (`js/comum/ui-resultado.js`), sem entregar a resposta. O botão "Com detalhes" faz outra imagem, com a resposta e os chutes na ordem (`detalhes.js` de cada jogo). No Escalações, o link com `#clube=...&de=...&ate=...` abre o mesmo desafio para outra pessoa. No Companheiros, `#dia=AAAA-MM-DD` abre um dia e `#desafio=...` abre um desafio criado: o código leva o desafio inteiro, sem servidor. O Mix de escudos funciona igual: `#dia=AAAA-MM-DD` abre um dia, e `#desafio=...`, um mix criado.

## Como os dados funcionam

- Os jogos, as escalações e os minutos vêm da interface pública da ESPN, que é gratuita mas **não oficial** e pode mudar.
- Um robô em Node 22, sem dependências (`robo/`), roda no GitHub Actions toda semana e, de 15 a 31 de dezembro, todo dia. Ele consulta a ESPN, grava os dados brutos em `dados/brutos/`, recalcula `dados/clubes/*.json` e `dados/indice.json`, roda os testes e faz o commit.
- Uma temporada só entra depois de encerrada e com pelo menos 20 jogos válidos.
- A base de carreiras (`dados/carreiras/`), usada pelo Companheiros, reúne os jogadores mais conhecidos e premiados e quem jogou com cada um, por clube, seleção e temporada. Um segundo robô (`robo/atualizar-carreiras.js`) a refaz todo mês a partir da Wikipédia, do Wikidata e da ESPN.
- Toda quinta, um terceiro robô (`robo/preparar-desafios.js`) prepara os próximos 60 desafios diários e os elencos que a tela de criar usa (`dados/companheiros/`), sem consultar a internet. Antes dele, `robo/atualizar-fotos.js` escolhe a foto de cada jogador entre as que o Wikidata indica no Wikimedia Commons; depois, `robo/atualizar-escudos.js` baixa em `img/times/` o escudo ou a bandeira dos times novos. As fotos não ficam no projeto: o navegador de quem joga as busca no Commons.
- Como rodar à mão, o que fazer quando a coleta falha e como acrescentar clubes: [docs/OPERACAO.md](docs/OPERACAO.md).
- De onde vem cada número e quais são as lacunas conhecidas: páginas "Sobre os dados" do próprio site (`escalacoes/sobre.html`, `companheiros/sobre.html` e `mix/sobre.html`).

## Rodar e testar

Precisa de Node 22 ou mais novo. Nenhum `npm install` é necessário.

```
npm test         # testes unitários (node:test), inclusive os do robô
npm run tela     # verificações de tela com Playwright (cada uma imprime "nome: OK")
npm run atualizar  # roda o robô de dados (consulta a ESPN)
npm run carreiras  # roda o robô da base de carreiras (consulta Wikidata, Wikimedia e ESPN)
npm run fotos      # escolhe a foto de cada jogador do Companheiros (consulta Wikidata e QLever)
npm run desafios   # prepara os próximos desafios do Companheiros (não consulta a internet)
npm run escudos    # baixa os escudos que faltam no Companheiros (consulta ESPN e Wikimedia Commons)
```

`npm run tela` usa o Playwright, que precisa estar instalado no ambiente. As verificações servem o site por um servidor local e usam dados de teste, nunca os de `dados/`.

Para servir o site localmente, qualquer servidor estático na raiz serve, por exemplo `python3 -m http.server`.

A prévia do link (`img/og.png`) e o ícone do iOS (`apple-touch-icon.png`) são gerados por `node ferramentas/og.mjs`. Depois de publicar, `node ferramentas/conferir-ao-vivo.mjs <url>` confere o site no ar.

## Documentação

- Especificação: [docs/superpowers/specs/2026-12-10-de-cabeca-design.md](docs/superpowers/specs/2026-12-10-de-cabeca-design.md)
- Plano de implementação: [docs/superpowers/plans/2026-12-10-de-cabeca.md](docs/superpowers/plans/2026-12-10-de-cabeca.md)
- Base de carreiras: [especificação](docs/superpowers/specs/2026-12-23-base-de-carreiras-design.md) e [plano](docs/superpowers/plans/2026-12-23-base-de-carreiras.md)
- Companheiros: [desafio diário](docs/superpowers/specs/2026-12-24-companheiros-design.md), [desafio criado](docs/superpowers/specs/2026-12-24-criar-desafio-design.md), [escudos e apelidos](docs/superpowers/specs/2026-12-24-visual-companheiros-design.md), [fotos](docs/superpowers/specs/2026-12-24-fotos-companheiros-design.md), [marcas nos chutes e ingresso](docs/superpowers/specs/2026-12-24-palpites-e-ingresso-design.md) e [plano](docs/superpowers/plans/2026-12-24-companheiros.md)
- Mix de escudos: [especificação](docs/superpowers/specs/2026-12-26-mix-de-escudos-design.md), [plano do diário](docs/superpowers/plans/2026-12-26-mix-de-escudos.md) e [plano da tela de criar](docs/superpowers/plans/2026-12-26-mix-criar.md)
- Operação dos robôs: [docs/OPERACAO.md](docs/OPERACAO.md)

## Créditos e licenças

- Jogos, escalações e minutos: ESPN.
- Carreiras e listas de premiados: Wikipédia em inglês e em português (CC BY-SA 4.0).
- Nomes em português e carreiras que faltam na Wikipédia: Wikidata (licença CC0). Leituras por página: Wikimedia (CC0).
- Fontes Barlow e Barlow Condensed (Barlow Project Authors): SIL Open Font License; o texto está em [fontes/OFL.txt](fontes/OFL.txt).
- Escudos e bandeiras do Companheiros: ESPN e Wikimedia Commons (origem de cada um em `dados/carreiras/escudos.csv`; sem linha lá, é da ESPN).
- Escudos do Mix de escudos: ESPN, Wikimedia Commons, TheSportsDB e arquivos do dono do projeto (os que não são da ESPN estão em `ferramentas/mix/escudos.csv` e em `dados/carreiras/escudos.csv`).
- Fotos dos jogadores: autores do Wikimedia Commons. Autor e licença de cada uma em `dados/carreiras/fotos.json` e, no jogo, ao ampliar a foto. Os dados delas vêm da cópia do Commons no [QLever](https://qlever.dev/) (Universidade de Freiburg).
- Escudos e logos pertencem aos respectivos clubes; os do Escalações são os mesmos do projeto irmão [Maiores do Brasil](https://github.com/NathanXavier015/maiores-do-brasil), o ranking histórico dos clubes.

Projeto de fã, sem fins comerciais.
