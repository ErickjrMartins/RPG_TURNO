# Testes e simulações de balanceamento

Etapa 21 · Reinos da Aurora 0.26.0 · BalanceConfig 18.0.0.

## Diagnóstico

| Marco | Meta de tempo ativo | Medianas observadas nas rotinas | Leitura |
| --- | --- | --- | --- |
| Primeiro fortalecimento | 5–15 min | 2–3 min | Adiantado em todas as rotinas. |
| Primeira arma | 15–60 min | 5–7 min | Adiantada em todas as rotinas. A métrica acompanha o primeiro equipamento no slot de arma. |
| Raro intermediário | 60–180 min | Casual 130–147 min, intermediário 71–84 min, dedicado 50–64 min | Duas das três medianas do dedicado ficaram abaixo de 60 min. |
| Épico intermediário | 180–480 min | Casual 169–205 min, intermediário 96–105 min, dedicado 58–64 min | As três classes dos perfis intermediário e dedicado ficaram abaixo da meta. |
| Lendário intermediário | 480–1.200 min | Casual 0/18 em cerca de 7h20 por jornada, intermediário 107–125 min, dedicado 72–85 min | O primeiro lendário chega cedo nas dificuldades mais altas. O calendário casual terminou antes do mínimo da faixa. |

Os tempos de raridade contam a primeira peça de qualquer slot entre T2 e T4 com raridade igual ou maior. Para uma peça específica, a Lâmina T2 lendária teve mediana de **77 vitórias** após desbloquear o Abissal. Usando a hipótese de 4 min por vitória, são **5h08** de repetição, antes do tempo da campanha e do desbloqueio. A diferença entre o primeiro lendário e a arma escolhida é importante para calibrar as duas metas. Na Forja, após desbloquear a rota, os pares básicos T2 e T10 exigiram 9 e 11 vitórias respectivamente. No perfil dedicado, as medianas de chegada ao T10 ficaram entre o 11º e o 13º dia, com sessões de 130 minutos. O maior investimento observado no T10 está no acesso ao conteúdo. [Metas vigentes](RPG_PROGRESSION_PLAN.md#etapa-18--metas-de-progressão)

A Vanguarda começou com 3.683 de poder base, 66 acima do Canalizador, e a diferença permaneceu constante sem equipamentos. Na rotina casual, o Atirador chegou ao T3 nas **6/6** jornadas, enquanto Vanguarda e Canalizador chegaram em **1/6** cada. O resultado depende das escolhas automatizadas de habilidade, do custo por rodada e das sementes. Os testes verificaram os tetos de atributos percentuais por peça e em conjuntos completos, com gemas, encantamentos e fortalecimento. [Matriz de fórmulas](../tests/balance-matrix.test.ts)

As três rotinas terminaram todas as jornadas com a Tesouraria inicial cheia (**500 Créditos**). As vitórias do dedicado deixaram de creditar cerca de **67.270 Créditos** por jornada em média, devido às cotas diárias e à capacidade. Isso mede a perda de valor da recompensa em sessões longas. A análise de integridade verificou cotas, revenda de equipamentos fabricados, conversão de materiais, proteção contra reenvio e concorrência. O ensaio de 28 dias usou a Tesouraria inicial e priorizou equipamento e fortalecimento. A economia entre jogadores permanece fora da medição por falta de um mercado ativo. [Economia](../tests/economy.test.ts) · [Transações](../tests/server-progression.test.mjs)

## Reproduzir

Use `npm test` para as verificações automatizadas e `npm run --silent simulate:balance` para regenerar as tabelas a seguir. O relatório roda sobre a configuração padrão da build. Os testes estatísticos usam amostras determinísticas, com margem de seis desvios-padrão mais dois eventos para proporções binomiais e margem absoluta para a taxa sob proteção. Nos testes de loot, os mesmos cenários são sorteados separadamente com e sem proteção, totalizando **2.300.000 sorteios**. O fortalecimento usa **1.500.000 séries** completas, incluindo falhas, proteção e custos. O P90 indica o número de vitórias suficiente para 90% das séries. O tempo das jornadas é estimado pelo modelo de sessão e deve ser confrontado com sessões reais antes de recalibrar. [Simulador](../scripts/simulate-balance.mjs) · [Validação estatística](../tests/balance-statistics.test.ts)

## Resultados reproduzíveis

BalanceConfig **18.0.0** · semente **0x4155524f**.

### Loot e proteção contra azar

| Cenário | Vitórias por amostra | Queda bruta medida | Queda bruta prevista | Com proteção medida | Com proteção prevista | Maior sequência sem peça |
| --- | --- | --- | --- | --- | --- | --- |
| Posto inicial | 150.000 | 31,89% | 32% | 35,45% | 35,51% | 5 |
| Observatório com todas as raridades | 500.000 | 31,94% | 32% | 35,59% | 35,51% | 5 |
| Masmorra T10 Abissal | 500.000 | 60,02% | 60% | 60,16% | 60,25% | 5 |

| Cenário | Raridade | Peças | Entre as peças medidas | Entre as peças previstas |
| --- | --- | --- | --- | --- |
| Posto inicial | Comum | 23.711 | 49,567% | 49,451% |
| Posto inicial | Incomum | 15.748 | 32,921% | 32,967% |
| Posto inicial | Raro | 8.377 | 17,512% | 17,582% |
| Posto inicial | Épico | 0 | 0% | 0% |
| Posto inicial | Lendário | 0 | 0% | 0% |
| Posto inicial | Mítico | 0 | 0% | 0% |
| Posto inicial | Divino | 0 | 0% | 0% |
| Observatório com todas as raridades | Comum | 72.269 | 45,259% | 45% |
| Observatório com todas as raridades | Incomum | 47.759 | 29,909% | 30% |
| Observatório com todas as raridades | Raro | 25.419 | 15,919% | 16% |
| Observatório com todas as raridades | Épico | 11.052 | 6,921% | 7% |
| Observatório com todas as raridades | Lendário | 2.705 | 1,694% | 1,7% |
| Observatório com todas as raridades | Mítico | 397 | 0,249% | 0,25% |
| Observatório com todas as raridades | Divino | 79 | 0,049% | 0,05% |
| Masmorra T10 Abissal | Comum | 0 | 0% | 0% |
| Masmorra T10 Abissal | Incomum | 0 | 0% | 0% |
| Masmorra T10 Abissal | Raro | 191.971 | 63,964% | 64% |
| Masmorra T10 Abissal | Épico | 84.138 | 28,034% | 28% |
| Masmorra T10 Abissal | Lendário | 20.474 | 6,822% | 6,8% |
| Masmorra T10 Abissal | Mítico | 2.987 | 0,995% | 1% |
| Masmorra T10 Abissal | Divino | 555 | 0,185% | 0,2% |

### Fortalecimento

| Grau | Séries | Primeira tentativa medida | Primeira tentativa prevista | Tentativas médias | Créditos médios medidos | Créditos médios previstos |
| --- | --- | --- | --- | --- | --- | --- |
| +1 | 100.000 | 100% | 100% | 1 | 2 | 2 |
| +2 | 100.000 | 100% | 100% | 1 | 3 | 3 |
| +3 | 100.000 | 100% | 100% | 1 | 4 | 4 |
| +4 | 100.000 | 95,17% | 95% | 1,048 | 5,24 | 5,25 |
| +5 | 100.000 | 89,98% | 90% | 1,1 | 6,6 | 6,6 |
| +6 | 100.000 | 85,21% | 85% | 1,155 | 8,09 | 8,1 |
| +7 | 100.000 | 80,09% | 80% | 1,219 | 9,75 | 9,76 |
| +8 | 100.000 | 69,93% | 70% | 1,367 | 12,3 | 12,29 |
| +9 | 100.000 | 59,82% | 60% | 1,548 | 15,48 | 15,46 |
| +10 | 100.000 | 49,95% | 50% | 1,775 | 19,53 | 19,51 |
| +11 | 100.000 | 45,1% | 45% | 1,907 | 22,89 | 22,91 |
| +12 | 100.000 | 39,98% | 40% | 2,065 | 26,85 | 26,82 |
| +13 | 100.000 | 35% | 35% | 2,236 | 31,3 | 31,34 |
| +14 | 100.000 | 29,76% | 30% | 2,444 | 36,67 | 36,59 |
| +15 | 100.000 | 25% | 25% | 2,672 | 42,75 | 42,7 |

Custo acumulado médio de +0 a +15 · **246,44 Créditos**. Cada série começa com zero falhas no grau.

### Fabricação e alvo específico

| Tier / método | Créditos cobrados | Insumos | Média de vitórias | Mediana | P90 | Séries completas |
| --- | --- | --- | --- | --- | --- | --- |
| T2 / Básica | 36 | 17 Resíduo · Guardião, 34 Cinzas de Maldição, 8 Coágulos de Icor | 9 | 9 | 9 | 1.024/1.024 |
| T4 / Projeto | 100 | 14 Minério Abissal, 6 Essência Mágica · Abissal, 6 Fragmento de Alma · Abissal, 3 Núcleo de Monstro · Abissal, 3 Núcleo de Chefe · Abissal | 10,07 | 9 | 14 | 1.024/1.024 |
| T4 / Regional | 52 | 15 Minério Abissal, 5 Cristal · Abissal, 8 Catalisador · Abissal, 9 Couro · Abissal, 9 Tecido · Abissal | 10,1 | 10 | 13 | 1.024/1.024 |
| T10 / Básica | 100 | 20 Resíduo · Divino, 256 Cinzas de Maldição, 54 Coágulos de Icor | 11 | 11 | 11 | 1.024/1.024 |
| T10 / Regional | 100 | 13 Minério Divino, 4 Cristal · Divino, 8 Catalisador · Divino, 8 Couro · Divino, 8 Tecido · Divino | 9,65 | 9 | 13 | 1.024/1.024 |

Os custos cobrem arma e armadura, exceto o Projeto lendário do T4, que cobre uma arma. A rota da Forja usa o desafio do tier na Torre das Cinzas após o desbloqueio. O Projeto é obtido na primeira vitória elegível. A amostra conta o tempo para reunir os insumos e Créditos após a entrada na rota.

| Raridade mínima da arma T2 | Séries | Vitórias médias | Mediana | P90 | Garantia por encomenda | Concluídas pela encomenda |
| --- | --- | --- | --- | --- | --- | --- |
| Raro | 4.096 | 16,9 | 21 | 21 | 21 | 62,62% |
| Épico | 4.096 | 27,77 | 31 | 43 | 43 | 38,04% |
| Lendário | 4.096 | 61,54 | 77 | 77 | 77 | 62,84% |

O alvo é a Lâmina do T2. Cada série começa com a dificuldade selecionada disponível, sem selos anteriores e com o bônus da primeira vitória nessa dificuldade. Os números consideram a primeira peça elegível no saque principal ou o resgate da encomenda.

### Poder base por classe

| Classe | Nv. 1 | Nv. 10 | Nv. 20 | Nv. 40 | Nv. 70 | Nv. 100 |
| --- | --- | --- | --- | --- | --- | --- |
| Vanguarda | 3.683 | 4.115 | 4.595 | 5.555 | 6.995 | 8.435 |
| Atirador | 3.645 | 4.077 | 4.557 | 5.517 | 6.957 | 8.397 |
| Canalizador | 3.617 | 4.049 | 4.529 | 5.489 | 6.929 | 8.369 |

### Rotinas de 28 dias

| Rotina | Sessões por semana | Minutos por sessão | Limite de dificuldade | Segundos ativos por rodada | Meta de fortalecimento |
| --- | --- | --- | --- | --- | --- |
| Casual | 3 | 35 | Difícil | 28 | +2 |
| Intermediário | 5 | 70 | Pesadelo | 20 | +5 |
| Dedicado | 7 | 130 | Abissal | 14 | +8 |

Cada combinação tem seis sementes pareadas. O motor resolve cada luta. A política automatizada usa uma estimativa simples de dano, cura em emergência e Abismo para romper a barreira ou interromper o pulso. Conta-se 45 segundos de preparação por luta e 45 segundos por tentativa de fortalecimento. Uma luta iniciada pode passar do orçamento da sessão. A rotina escolhe a dificuldade mais alta liberada dentro do perfil, recua após duas derrotas e faz até um fortalecimento por sessão. O calendário, as vendas e o desmonte de duplicatas seguem as regras do jogo.

Combates iniciados na matriz de rotinas · **25.268**. O simulador encerrou como derrotas **0** lutas que excederam 40 ações do jogador. Os marcos mostram medianas em minutos ativos, com a fração que chegou ao marco entre parênteses. Para o T10 a unidade é o dia da jornada.

| Rotina | Classe | Nível final | Poder final | Total de min. | Vitórias | Primeiro +1 | Primeira arma | T2 | T3 | Raro T2–T4 | Épico T2–T4 | Lendário T2–T4 | Dia do T10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Casual | Vanguarda | 19 | 7.396 | 438 | 100% | 3 (6/6) | 7 (6/6) | 110 (6/6) | 443 (1/6) | 141 (6/6) | 205 (6/6) | — (0/6) | — (0/6) |
| Casual | Atirador | 20 | 7.356 | 436 | 100% | 2 (6/6) | 7 (6/6) | 106 (6/6) | 429 (6/6) | 130 (6/6) | 177 (6/6) | — (0/6) | — (0/6) |
| Casual | Canalizador | 19 | 7.351 | 438 | 100% | 3 (6/6) | 7 (6/6) | 122 (6/6) | 434 (1/6) | 147 (6/6) | 169 (6/6) | — (0/6) | — (0/6) |
| Intermediário | Vanguarda | 59 | 12.547 | 1.448 | 100% | 3 (6/6) | 6 (6/6) | 74 (6/6) | 249 (6/6) | 84 (6/6) | 105 (6/6) | 125 (6/6) | — (0/6) |
| Intermediário | Atirador | 63 | 12.262 | 1.440 | 99,7% | 2 (6/6) | 6 (6/6) | 64 (6/6) | 213 (6/6) | 71 (6/6) | 96 (6/6) | 107 (6/6) | — (0/6) |
| Intermediário | Canalizador | 57 | 11.688 | 1.447 | 99,3% | 3 (6/6) | 6 (6/6) | 77 (6/6) | 232 (6/6) | 84 (6/6) | 103 (6/6) | 122 (6/6) | — (0/6) |
| Dedicado | Vanguarda | 100 | 15.145 | 3.703 | 99,8% | 2 (6/6) | 5 (6/6) | 49 (6/6) | 148 (6/6) | 56 (6/6) | 63 (6/6) | 77 (6/6) | 11 (6/6) |
| Dedicado | Atirador | 100 | 15.153 | 3.689 | 99% | 2 (6/6) | 5 (6/6) | 44 (6/6) | 129 (6/6) | 50 (6/6) | 58 (6/6) | 72 (6/6) | 12 (6/6) |
| Dedicado | Canalizador | 100 | 14.717 | 3.695 | 98,7% | 2 (6/6) | 5 (6/6) | 53 (6/6) | 145 (6/6) | 64 (6/6) | 64 (6/6) | 85 (6/6) | 13 (6/6) |

| Rotina | Média recebida | Média gasta | Média no saldo final | Média de Créditos bloqueados | Dias médios terminando com cofres cheios |
| --- | --- | --- | --- | --- | --- |
| Casual | 596,06 | 96,06 | 500 | 3.555,33 | 11 |
| Intermediário | 945,67 | 445,67 | 500 | 14.852,56 | 18,11 |
| Dedicado | 899,06 | 399,06 | 500 | 67.270,17 | 27 |

Créditos bloqueados são os que uma vitória pagaria sem o teto diário ou a capacidade da Tesouraria. Saldo e capacidade indicam pressão sobre a moeda local. O jogo ainda não tem mercado com preços entre jogadores.
