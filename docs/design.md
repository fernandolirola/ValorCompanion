# ValorCompanion: design da versão 0.6

## Objetivo
Extensão de Chrome para valoridle.com.br que mostra se um item é bom sem precisar abrir a Forja.
Aprovado em 29/12/2026: ideias 1 a 4 (faixa dos atributos, nota por função, filtro de loot, faixas no mercado),
mais a qualidade que o jogo só mostra na tela de combinar.

## Regras
- Lê o save local e a tela, sem injetar código no escopo do jogo.
- Só age no jogo quando o jogador clica em Aplicar ou Desfazer. Usa os botões do próprio jogo e não altera o save. Os termos do jogo proíbem robôs, e o README avisa do risco.
- Única permissão: `storage`, para guardar filtros, preços vistos, metas, a equipe de antes da última mudança e a evolução por dia. Nenhum dado sai do navegador.
- Não inclui arte nem fontes do jogo; usa as que a página já carregou.
- Interface em português, sem travessões.
- Se um valor não couber na faixa conhecida, a extensão não mostra nota. Isso evita número errado depois de uma atualização.

## Comportamento
- **Qualidade**: mesma conta e mesmos nomes da Forja (`itemQual` e `POT_TIERS` do jogo).
- **Faixas no item**: cada atributo mostra a faixa já com o refino e uma barra com a posição do valor dentro dela.
- **Hidra, Infinito e Travessia**: as peças têm atributos e efeitos 20% maiores, então a faixa, a qualidade e a nota comparam com o melhor da própria coleção. No preço estimado, elas têm um peso próprio.
- **Dica**: aparece ao passar o mouse onde o jogo não lista os atributos, como na Forja e nos equipamentos do herói.
- **Nota por função**: 0 a 100, comparada ao melhor item possível da mesma raridade e do mesmo tipo, com os pesos do jogo.
- **Selo**: qualidade em cada item do inventário, Forja, equipamento, baús e mercado. Nos cartões, também a melhor função.
- **Filtro**: regras com raridade, tipo, atributos, qualidade e nota por função. O item que atende a uma regra ganha destaque; o resto pode ficar apagado.

- **Ganho**: o rodapé do cartão mostra o herói da equipe que mais aproveita o item solto e quanto o Poder da equipe sobe. Na troca de item, mostra o ganho ou a perda do herói que está na tela.
- **Sobras**: o rodapé mostra Vender, Combinar ou Anunciar quando o item não melhora nenhum herói das equipes salvas, nem com o mesmo refino do atual. Ficam sem marca os itens bloqueados, refinados, de conjunto exclusivo, usados na Torre ou com efeito que o Poder não conta. Combinar exige quatro sobras da mesma raridade. Anunciar vale para Supremo ou melhor e para Lendário e Mítico com qualidade 80 ou mais.
- **Aviso**: som e mensagem quando o baú Dourado ou o Vermelho fica pronto. O jogo grava o save a cada 30 segundos, então o aviso pode atrasar esse tempo. Com a aba em segundo plano, o nome dela também muda.
- **Mochila e boost**: avisa quando restam cinco espaços ou menos para itens ou heróis, quando não há mais espaço (o jogo vende o que chega) e dez minutos antes de um boost acabar.
- **Metas**: ouro, fragmentos e nível de herói usam o ritmo medido na fase atual. Poder e fase usam o crescimento do Poder na última semana e pedem dois dias de evolução.
- **Evolução**: guarda o último valor de cada dia, por conta, durante 120 dias. Ouro e EXP por minuto são os da fase atual.

## Caminhos considerados
1. Ler o save local e a tela por um content script isolado. Escolhido: não encosta no código do jogo.
2. Trocar o carregador para expor as variáveis do jogo. Descartado: altera o jogo.
3. Só o texto da tela. Usado como reserva quando o item não está no save, como no mercado.

## Partes
`rules` (tabelas), `item` (qualidade, faixas, notas), `parse` (texto para item), `save`, `filter`, `scan` (acha itens na tela), `gamedata` e `power` (Poder e fases), `team` (ganho, conjuntos e sobras), `advice` (conselhos), `apply` (lista de cliques para aplicar os conselhos), `goto` (cliques até uma equipe guardada ou simulada), `goals`, `future` (comparação de heróis no mesmo nível), `sim/*` (simulador), `prices` (preço normal), `history`, `alerts`, `ui/*`.
`tools/check-game.mjs` compara as tabelas, a qualidade e o Poder com o código atual do site.

## Conselhos
O botão Ver destaca no jogo o próximo lugar a clicar: aba, item e herói. Os ganhos são a variação do Poder da equipe, com a mesma conta do jogo (`power`).
- **Farmar**: melhor ouro e EXP por minuto entre as fases medidas pelo Registro do jogo, comparadas com a fase atual. Sugere testar a fase mais alta liberada cujo poder recomendado a equipe alcança. Faz o mesmo com os andares da Torre e o próximo nível de cada masmorra. A Travessia não tem poder recomendado no jogo.
- **Treinar para o futuro**: até três heróis da reserva que seriam mais fortes que o titular da mesma função no mesmo nível, com pelo menos 5% a mais de Poder. A conta é sem itens nem pet, porque eles trocam de dono e mudariam o resultado. Mostra o nível em que cada um passa o titular de hoje e o tempo, pela EXP da fase atual. Some quando levaria mais de 30 dias. O jogador é quem põe o herói na equipe, porque o Poder cai até lá.
- **Equipe**: a troca com o herói melhor no mesmo nível e sem itens (descontando que o Poder dá até 65% a mais a certas funções), entre as que já aumentam o Poder hoje, mantendo tanque, DPS e curandeiro. Quem só ganha por estar em nível mais alto não é sugerido, e trocar por um herói de outra função exige 5% a mais. O jogo não dá bônus por composição que eu tenha achado no código: o botão dele escolhe os cinco de maior Poder, com tanque, DPS e curandeiro garantidos, e o Poder recomendado supõe 1 tanque, 2 DPS, 1 curandeiro e 1 amplificador. O teste de Equipe no simulador segue a mesma regra.
- **Equipar**: até dois conjuntos, cinco itens soltos e três pets. O conjunto só aparece quando rende mais do que trocar uma peça por vez. Não mexe em item fixado nem no que outro herói usa.
- **Habilidades**: a build de mapa que o jogo recomenda para cada herói da equipe. Não aparece para quem usa a build de chefes ou de PvP, nem troca um par que o jogador aplicou pelo simulador. As builds de chefes e de PvP não entram nos conselhos.
- **Refinar**: ordena por ganho de Poder por fragmento, contando a chance de falha.
O Poder não conta golpes extras nem efeitos especiais de conjunto, então o conselho também não conta.

### Aplicar conselhos
O botão troca heróis, itens, pets e habilidades. Refinar, vender, combinar, anunciar e mudar de fase continuam com o jogador.
- A lista de cliques é calculada antes, em uma cópia do save, porque o jogo leva até 30 segundos para salvar. A conta se repete até não sobrar conselho desses quatro tipos.
- Cada espaço de cada herói recebe só o item final de cada ciclo.
- Parar interrompe entre dois cliques. Se o jogo não responder em 8 segundos, a extensão para e mostra em qual conselho.
- No fim, compara a equipe com o save seguinte e só então diz que aplicou.
- Caminhos considerados: clicar pelo jogador (escolhido) ou um guia que destaca os conselhos em sequência, mais lento e sem agir no jogo.

### Desfazer
Guarda a equipe, os itens, os pets e as habilidades dos heróis que a mudança vai alterar, só com os ids. O botão aparece por até 24 horas, enquanto a equipe estiver diferente da guardada, e desfaz só a última mudança. Itens vendidos ou combinados nesse tempo são pulados e contados na mensagem.

### Simular batalhas
Os botões Fases, Itens, Equipe, Habilidades, Torre, Masmorras e Travessia lutam com o motor do próprio jogo. Equipe e Habilidades têm um botão para aplicar o resultado.
- A extensão baixa os arquivos públicos que o site já carregou e os executa em uma página isolada (`sandbox` do manifesto), com uma cópia do save. Essa página não tem rede, não alcança o jogo aberto e é descartada ao parar ou depois de dois minutos sem uso.
- A Chrome Web Store proíbe código baixado da rede, então a extensão com o simulador só pode ser instalada pela pasta.
- Cada mudança passa por poucas lutas, as melhores passam por mais, e o resultado é conferido com lutas novas. Só vira sugestão quando o ganho passa do dobro do erro da medida.
- No mapa, a medida é a força que a equipe precisa para vencer a próxima fase. Contar fases empatava, porque o fim de cada dificuldade é uma barreira.
- Na Torre e nas masmorras, a medida é o andar ou nível alcançado, mais a vida tirada do chefe seguinte.
- Na Travessia, testa os trios da rodada atual e ajusta kit e habilidades. Não conta bênçãos nem a ajuda dos outros jogadores.

### Teste de itens em batalha
O grupo Equipar só mostra itens que venceram os atuais em lutas simuladas no mapa. O teste compara a escolha do Equipar melhores itens do jogo, a da conta do Poder e, em cada espaço, os dois itens soltos que mais prometem. Aplicar conselhos roda o teste antes de clicar, quando há troca ainda não testada. Item novo ou outra equipe pedem um teste novo.

### Medidas de itens, conjuntos e heróis
`node tools/test-roles.mjs notas|conjuntos|herois` mede cada um na batalha simulada. São heróis Lendários de nível 90, um por função, nas fases 150 e 156 do Normal.
- **Itens 100 Perfeito** tiveram nota de função entre 39 e 92. O melhor kit venceu o pior por 7,5% (Amplificador) a 28,1% (Tanque) de força da equipe. A qualidade mede a sorte no sorteio, e a nota de função mede se os atributos servem para o herói.
- **Conjuntos de 6 peças** mudaram a força de -13,7% a +20,6% com os mesmos atributos. Os melhores foram Colosso e Bastião no Tanque, Sagrado no Curandeiro, no Amplificador e no DPS, e Hidra no Supressor.
- **Herói**: o selo mostra o Potencial só onde o jogo não mostra, na equipe da aba Heróis e na Forja. Os cinco sorteios de Potencial mais alto venceram os cinco mais baixos por 0,6% a 5,5%.
- São 14 sorteios e 8 lutas por medida, então diferenças de poucos pontos podem ser acaso.

### Conferência com contas sorteadas
`node tools/simulate.mjs` sorteia contas, aplica os conselhos e mede o resultado com o simulador de fases do jogo (`campSim`).
Em 32 contas sorteadas em 29/12/2026, aplicar tudo subiu a maior fase vencida em 87 fases, em média. O Equipar melhores itens do jogo, que não troca heróis, subiu 60. Nenhuma conta piorou.
Aceitar só trocas de herói com a mesma função foi testado nas mesmas contas e descartado: a média caiu para 83.

Com as habilidades da build de mapa, 22 contas sorteadas em 30/12/2026 chegaram em média à fase 89, contra 75 sem elas. Em 5 delas a equipe venceu menos lutas.

`SO_ITENS=1` compara só a escolha de itens, com os mesmos heróis e habilidades. Em 37 contas, o Equipar melhores itens do jogo venceu mais lutas que os nossos conselhos em 20, menos em 14 e empatou em 3. O botão do jogo também troca itens entre os cinco heróis, e os conselhos não. Dar peso à build na escolha dos itens foi testado e descartado, porque não aumentou as vitórias.

## Sniper de mercado
Cada alvo aceita ouro, diamante ou os dois.
O jogo busca os anúncios só quando o jogador abre a aba ou clica em Atualizar. O sniper confere cada lista carregada e avisa dos anúncios até o preço definido.
A porcentagem do alvo compara o anúncio com o preço estimado.

## Preços do Mercado
**Preço estimado**: regressão (ridge) do logaritmo do preço sobre os anúncios vistos nos últimos 14 dias, com moeda, raridade, peça, conjunto, nota, força na melhor função e refino. Em herói contam função, Potencial, nível e Brilhante, e em pet, as linhas. Item, herói e pet têm contas separadas.
- Anúncio recente pesa mais, e preço absurdo pesa menos a cada passada. Leilões e anúncios próprios não entram.
- Exige 30 anúncios na moeda e 5 da mesma raridade. Cada anúncio é previsto por uma conta que não o viu, e a estimativa some quando o erro do meio passa do dobro.
- São preços pedidos, que podem ser maiores do que os de venda. Quando a janela Anunciar do jogo mostra o Preço sugerido, que vem de vendas, a extensão guarda a distância entre ele e a estimativa por 14 dias e corrige os itens ou heróis da mesma moeda. A mesma raridade pesa mais, e poucas vendas corrigem só uma parte. Pets não têm essa sugestão no jogo. Nada é consultado além do que o jogador abre.
- Em um mercado inventado em que pedem 2,5 vezes o valor, o erro do meio caiu de 145% para 95% com uma venda vista, 48% com três e 20% com dez.
- Em um mercado inventado, com 10% de preços absurdos, o erro do meio foi de 20% com 120 anúncios e 13% com 1000. O preço do meio, usado até a 0.6.2, errava 79% e 64%. Não foi medido com preços reais.
- O botão Carregar até estimar usa o Ver mais anúncios do jogo, até 8 páginas, depois de um clique do jogador.

**Quanto pagou**: o clique em Comprar guarda o preço, e a compra só conta quando o objeto chega ao save. O Histórico do jogo, quando aberto, completa as compras antigas. A ligação usa o número do objeto, que não muda no refino, e os atributos quando o objeto está anunciado.
