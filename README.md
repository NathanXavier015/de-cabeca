# De Cabeça

Jogos de memória sobre futebol brasileiro, direto no navegador. O primeiro é o **Escalações**: escolha um clube e um período e escreva, contra o relógio, os 11 jogadores que mais jogaram em cada temporada. Um nome certo preenche todas as temporadas em que o jogador aparece.

**Jogue em https://nathanxavier015.github.io/de-cabeca/**

O site é estático (HTML, CSS e JavaScript puros, sem build e sem dependências) e roda no GitHub Pages. O resultado de uma partida pode ser copiado como texto ou salvo como imagem, e o link com `#clube=...&de=...&ate=...` abre o mesmo desafio para outra pessoa.

## Como os dados funcionam

- Os jogos, as escalações e os minutos vêm da interface pública da ESPN, que é gratuita mas **não oficial** e pode mudar.
- Um robô em Node 22, sem dependências (`robo/`), roda no GitHub Actions toda semana e, de 15 a 31 de dezembro, todo dia. Ele consulta a ESPN, grava os dados brutos em `dados/brutos/`, recalcula `dados/clubes/*.json` e `dados/indice.json`, roda os testes e faz o commit.
- Uma temporada só entra depois de encerrada e com pelo menos 20 jogos válidos.
- A base de carreiras (`dados/carreiras/`), para o próximo jogo, reúne os jogadores mais conhecidos e premiados e quem jogou com cada um, por clube, seleção e temporada. Um segundo robô (`robo/atualizar-carreiras.js`) a refaz todo mês a partir da Wikipédia, do Wikidata e da ESPN.
- Como rodar à mão, o que fazer quando a coleta falha e como acrescentar clubes: [docs/OPERACAO.md](docs/OPERACAO.md).
- De onde vem cada número e quais são as lacunas conhecidas: página "Sobre os dados" do próprio site (`escalacoes/sobre.html`).

## Rodar e testar

Precisa de Node 22 ou mais novo. Nenhum `npm install` é necessário.

```
npm test         # testes unitários (node:test), inclusive os do robô
npm run tela     # verificações de tela com Playwright (cada uma imprime "nome: OK")
npm run atualizar  # roda o robô de dados (consulta a ESPN)
npm run carreiras  # roda o robô da base de carreiras (consulta Wikidata, Wikimedia e ESPN)
```

`npm run tela` usa o Playwright, que precisa estar instalado no ambiente. As verificações servem o site por um servidor local e usam dados de teste, nunca os de `dados/`.

Para servir o site localmente, qualquer servidor estático na raiz serve, por exemplo `python3 -m http.server`.

A prévia do link (`img/og.png`) e o ícone do iOS (`apple-touch-icon.png`) são gerados por `node ferramentas/og.mjs`. Depois de publicar, `node ferramentas/conferir-ao-vivo.mjs <url>` confere o site no ar.

## Documentação

- Especificação: [docs/superpowers/specs/2026-12-10-de-cabeca-design.md](docs/superpowers/specs/2026-12-10-de-cabeca-design.md)
- Plano de implementação: [docs/superpowers/plans/2026-12-10-de-cabeca.md](docs/superpowers/plans/2026-12-10-de-cabeca.md)
- Base de carreiras: [especificação](docs/superpowers/specs/2026-12-23-base-de-carreiras-design.md) e [plano](docs/superpowers/plans/2026-12-23-base-de-carreiras.md)
- Operação do robô de dados: [docs/OPERACAO.md](docs/OPERACAO.md)

## Créditos e licenças

- Jogos, escalações e minutos: ESPN.
- Carreiras e listas de premiados: Wikipédia em inglês e em português (CC BY-SA 4.0).
- Nomes em português e carreiras que faltam na Wikipédia: Wikidata (licença CC0). Leituras por página: Wikimedia (CC0).
- Fontes Barlow e Barlow Condensed (Barlow Project Authors): SIL Open Font License; o texto está em [fontes/OFL.txt](fontes/OFL.txt).
- Escudos e logos pertencem aos respectivos clubes; são os mesmos do projeto irmão [Maiores do Brasil](https://github.com/NathanXavier015/maiores-do-brasil), o ranking histórico dos clubes.

Projeto de fã, sem fins comerciais.
