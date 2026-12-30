# ValorCompanion

Extensão de Chrome para o [VALOR IDLE](https://valoridle.com.br). Mostra se um item é bom, aconselha a equipe e avisa de ofertas no mercado.

## O que faz

- **Itens**: qualidade, faixa de cada atributo e nota por função. Filtros destacam o que você procura.
- **Heróis**: Potencial nas telas em que o jogo não mostra.
- **Conselhos**: onde farmar, quem treinar e o que equipar, refinar ou vender. Usa as builds de mapa do jogo para as habilidades e testa os itens em batalha simulada.
- **Aplicar conselhos**: clica por você para trocar heróis, itens, pets e habilidades. O botão Desfazer volta a equipe para como estava.
- **Simular batalhas**: testa equipe, itens e habilidades no mapa, na Torre, nas masmorras e na Travessia.
- **Preços**: mostra quanto você pagou e estima o preço de itens, heróis e pets pelos anúncios do Mercado.
- **Sniper**: avisa quando um anúncio na tela do Mercado bate com o seu alvo, em ouro ou diamante.
- **Metas e avisos**: tempo até a meta, baú pronto, mochila cheia e boost acabando.

## Como instalar

1. Baixe o arquivo `ValorCompanion-….zip` na página de [Releases](https://github.com/fernandolirola/ValorCompanion/releases) e extraia em uma pasta.
2. Abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta extraída, a que tem o arquivo `manifest.json`.
4. Recarregue o jogo e clique na estrela no canto inferior esquerdo, ou aperte `Alt+Q`.

## Antes de usar

- Os termos do jogo proíbem robôs. Os botões **Aplicar** e **Desfazer** clicam no jogo por você, então o uso é por sua conta e risco. O resto só lê a tela e o save.
- Nenhum dado sai do navegador.
- Este projeto não é oficial do VALOR IDLE.

## Para desenvolver

```
npm install
npm run build
npm test
```

Carregue no Chrome a pasta `dist`, criada pelo build. `npm run check` compara as tabelas com o código atual do jogo.

made by zezaovlr
