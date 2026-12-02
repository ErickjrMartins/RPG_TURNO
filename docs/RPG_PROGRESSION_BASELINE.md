# Linha de base de progressão — Etapa 1

**Base do motor** · `feb7516` (0.6.6).

**Recorte** · Três classes, três encontros e cinco condições de entrada. Foram **960 tentativas**, com **909 vitórias, 51 derrotas** e nenhuma interrupção por limite de rodadas. A medição roda fora do jogo e usa o motor e o salvamento de campanha existentes. [Plano aprovado](https://github.com/ErickjrMartins/RPG_TURNO/blob/2eb0ee05b1f6ce18ef6a60bcbdd66d176a050658/docs/RPG_PROGRESSION_PLAN.md)

## Como a comparação foi feita

- **Estação Aurora, entrada.** Herói novo e o agente do tutorial. O equipamento ainda não está disponível nessa sequência.
- **Bloqueio, entrada e preparado.** Os dois casos partem da vitória na Estação com 60 XP. O preparado equipa o Broche do Alvorecer, recruta Sentinela e Besteiro e vincula o Braseiro. Compra das tropas deixa **9 créditos e 1 provisão** antes do combate.
- **Posto, entrada e preparado.** Os dois casos partem da vitória no Bloqueio preparado com 140 XP, mantendo o preparo anterior. O segundo equipa a Credencial da Linha 7 e aplica um refino, restando **28 Cinzas e 8 Icores** antes da expedição.
- Cada condição usa as mesmas 64 sementes para todas as classes. O Posto exige a vitória no Bloqueio preparado. Todas as sementes chegaram ao Posto nesta medição. A política prioriza a habilidade de dano principal quando disponível e o ataque básico no restante. O Canalizador usa Renovação em si mesmo com pelo menos 40 de Vida faltando, se disponível. O alvo é o primeiro elegível, com prioridade ao inimigo que não seja o reforço. A política deixa Juras, Abismos, Muralha e Marca da Caça fora deste recorte. Os números descrevem essas escolhas em modo normal. [Fixtures e política](../tests/progression-baseline.test.ts)

## Resultado

A Vida final é o percentual médio da Vida máxima do herói antes de receber XP, inclusive derrotas. Baixas contam os integrantes aliados que chegaram a zero de Vida, inclusive o herói. Rodadas incluem todos os resultados. Recompensas abaixo são por vitória.

| Encontro | Preparo | Classe | Vitórias | Rodadas mediana (mín–máx) | Vida final média | Baixas médias |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Estação Aurora | Entrada | Vanguarda | 64/64 (100%) | 3 (2–3) | 100,00% | 0,00 |
| Estação Aurora | Entrada | Atirador | 64/64 (100%) | 2 (2–3) | 100,00% | 0,00 |
| Estação Aurora | Entrada | Canalizador | 64/64 (100%) | 3 (2–3) | 100,00% | 0,00 |
| Bloqueio da Linha 7 | Entrada | Vanguarda | 64/64 (100%) | 7 (5–8) | 39,55% | 0,00 |
| Bloqueio da Linha 7 | Entrada | Atirador | 58/64 (90,6%) | 5 (4–7) | 15,19% | 0,09 |
| Bloqueio da Linha 7 | Entrada | Canalizador | 19/64 (29,7%) | 7 (5–8) | 1,79% | 0,70 |
| Bloqueio da Linha 7 | Preparado | Vanguarda | 64/64 (100%) | 3 (2–3) | 97,57% | 0,00 |
| Bloqueio da Linha 7 | Preparado | Atirador | 64/64 (100%) | 3 (2–3) | 97,11% | 0,00 |
| Bloqueio da Linha 7 | Preparado | Canalizador | 64/64 (100%) | 3 (3–3) | 87,43% | 0,00 |
| Posto da Quarentena | Entrada | Vanguarda | 64/64 (100%) | 3 (2–3) | 100,00% | 0,00 |
| Posto da Quarentena | Entrada | Atirador | 64/64 (100%) | 3 (3–3) | 100,00% | 0,00 |
| Posto da Quarentena | Entrada | Canalizador | 64/64 (100%) | 3 (3–3) | 100,00% | 0,00 |
| Posto da Quarentena | Preparado | Vanguarda | 64/64 (100%) | 3 (2–3) | 100,00% | 0,00 |
| Posto da Quarentena | Preparado | Atirador | 64/64 (100%) | 3 (2–3) | 100,00% | 0,00 |
| Posto da Quarentena | Preparado | Canalizador | 64/64 (100%) | 3 (2–3) | 100,00% | 0,00 |

### Recompensas por vitória

| Encontro | XP | Créditos | Provisões | Materiais garantidos | Relíquias |
| --- | ---: | ---: | ---: | --- | --- |
| Estação Aurora | 60 | 60 | 5 | 12 Cinzas, 3 Icores, 1 Prego de Ataque, 1 Selo de Enxerto | Broche do Alvorecer |
| Bloqueio da Linha 7 | 80 | 85 | 3 | 18 Cinzas, 6 Icores, 1 Núcleo de Maldição, 1 Prego de Defesa | Credencial da Linha 7 |
| Posto da Quarentena | 40 | 22 | 2 | 9 Cinzas, 5 Icores, 2 Marcas, 1 Núcleo de Maldição, 1 Glifo da Peste, 1 Prego de Vida, 1 Selo de Enxerto e 2 Fios Profanos | Lâmina do Limiar e Elo da Brasa |

No Posto, o mesmo conjunto de sementes produziu uma média de **0,09 Núcleo da Peste** por vitória e **0 Núcleo do Vazio**. As condições compartilham o sorteio por semente. Esses resultados são uma amostra de 64 rolagens por condição, com taxa configurada de **15%** para núcleo de linhagem nesse encontro. Derrotas renderam zero XP, créditos, provisões, materiais e relíquias. [Recompensas](../src/domain/profile.ts) · [Sorteio](../src/domain/campaign.ts)

## Leitura e metas propostas

- **Estação Aurora.** As três classes venceram todas as tentativas, com Vida cheia na saída. Proposta para a próxima medição · manter pelo menos **95% de vitórias** e mediana de **2–4 rodadas** enquanto o tutorial ensina a formação e as habilidades.
- **Bloqueio da Linha 7.** O Canalizador venceu **19/64** sem preparo e o Atirador **58/64**. O pacote inicial elevou todas as classes a **64/64** com mediana de **3 rodadas**. Testar Broche, tropas e Braseiro isoladamente antes de atribuir a diferença a um componente. Proposta para o chefe preparado · **≥ 90% de vitórias** e mediana de **5–7 rodadas**, a partir da faixa de miniboss do GDD.
- **Posto da Quarentena.** As duas condições tiveram **64/64** para cada classe, com três rodadas de mediana e Vida cheia. Equipar e refinar a Credencial antecipou algumas vitórias sem mudar a mediana. Proposta para o início das expedições · **≥ 90% de vitórias** e mediana de **3–6 rodadas**. Aprofundar essa medida em zonas posteriores antes de recomendar mudanças de dificuldade ou recompensas. [Referências de ritmo](../GAME_DESIGN.md)

## Reprodução e conferência

```sh
VITE_AURORA_BASELINE_REPORT=1 npm exec -- vitest run tests/progression-baseline.test.ts --disableConsoleIntercept
```

Acrescente `VITE_AURORA_BASELINE_SEED=9` para incluir a sequência de ações, Vida final e recompensa da semente 9. O teste repete a matriz e compara cada registro, confere o orçamento dos dois preparos e valida as recompensas nominais e o pagamento único. A amostra usa uma política de ação e um caminho de campanha. Metas de ritmo, curvas e custos continuam como propostas de balanceamento.
