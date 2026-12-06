# Plano de progressão e balanceamento — Reinos da Aurora

**Situação da versão 0.27.0** · Diagnóstico vigente, fórmulas e nova ordem de execução na [auditoria da arquitetura](RPG_ARCHITECTURE_AUDIT.md).

**Linha de base histórica** · As primeiras seções, incluindo o diagnóstico e as fórmulas originais, descrevem as mecânicas de `feb7516` e o cálculo no HUD da prévia 0.7.0, em `a32bec8`. As etapas de implementação registram a evolução posterior.

A estrutura proposta é **expedição → saque → escolha de equipamento ou melhoria → próxima expedição**. A inspiração em Wartune está na conexão entre progressão, equipamento, fabricação e leitura de força. A identidade de Alvor vem do Relicário, das maldições, das Juras Profanas e das decisões de formação.

## Diagnóstico

### Personagens, atributos e experiência

| Sistema | Implementação atual |
| --- | --- |
| Classes | Valores base em ordem **Vida, Poder, Defesa, Velocidade**. Vanguarda **138, 25, 12, 7**, Atirador **105, 28, 7, 13**, Canalizador **112, 27, 5, 10**. |
| Nível do herói | `N = 1 + floor(XP / 100)`, com XP total salvo e curva linear. O HUD mostra `XP % 100` sobre 100 para o próximo nível. Estação Aurora concede 60 XP, Bloqueio da Linha 7 concede 80 e expedições concedem de 40 a 65 por vitória, inclusive nas repetições. |
| Atributos do herói | Com `g = N − 1`, Vida recebe `8 × g`, Poder recebe `2 × g` e Defesa recebe `g`. Os três somam bônus dos equipamentos e das Indumentárias. Peste soma **3 Poder** e Vazio soma **10 Resistência**. Precisão vem dos equipamentos, e a Afinidade soma equipamento e bônus da árvore no combate. Velocidade do herói usa o valor base. |
| Tropas e vínculos | Tropas treinam até o nível do Quartel, com custo de `8 × nível atual` em créditos e `2 × nível atual` em provisões. Ganham **+10 Vida, +3 Poder, +1 Defesa** por avanço, além do equipamento. O vínculo ativo recebe **24 XP por vitória de campanha**, sobe a cada **30 XP** até o nível 5 e ganha **+7 Vida, +2 Poder, +1 Defesa** por nível acima do primeiro. |
| Progressão de habilidades | O Canalizador tem árvore, pré-requisitos e seleção de habilidades e passivas. Seu orçamento é `2 + 2 × floor(XP / 100)` menos os pontos investidos. As classes compartilham Maestria por habilidade e os sistemas de Glifos, Linhagens e Abismos. |

**A desenvolver.** Curva calibrada por capítulo, pontos de chegada para builds iniciais e veteranas e uma regra explícita para preservar o nível e o progresso dos saves se a curva mudar. Vanguarda e Atirador têm Maestria e habilidades próprias, com árvore específica reservada para avaliação posterior. [Classes](../src/content/classes.ts) · [Perfil](../src/domain/profile.ts) · [Canalizador](../src/domain/mage.ts) · [Vínculos](../src/domain/bindings.ts) · [Indumentárias](../src/domain/wardrobe.ts) · [HUD](../src/ui/player-hud.ts)

### Equipamentos, inventário, Poder Total e Ferreiro

| Sistema | Implementação atual | Lacuna |
| --- | --- | --- |
| Relicário | Oito modelos de relíquia, seis slots do herói, peças compatíveis com tropas, instâncias por chave, três raridades, peças bloqueáveis, organização e desmontagem. Capacidade inicial **48**, expansão de **6 por 25 créditos** até **120**. O excedente fica na reserva por posição na lista e a apresentação do estoque agrupa até **999 por pilha**. | Definir comportamento estável da reserva ao ordenar, mover e receber saques. A posição na lista hoje determina a disponibilidade para equipar. |
| Fórmula dos equipamentos | `bônus = base × grau + refino + Pregos`, com contribuições de refino diferentes por atributo. Cada ponto dá **+2 Vida** e **+1 Poder**, cada dois dão **+1 Defesa**. Precisão e Resistência vêm de base × grau e Pregos. Afinidade vem da peça no grau ≥ 2 e de cada Prego da Jura encaixado. | Medir a contribuição de cada slot e o peso dos ganhos universais de refino antes de acrescentar novos graus ou raridades. |
| Poder Total | O HUD e o Relicário compartilham o **Índice de Calamidade**: Vida máxima + 3 × Ataque + 2 × Defesa + Precisão + Resistência. O combate usa o atributo ofensivo da ficha para o dano. | Calibrar pesos com exemplos das três classes, preservando a pontuação atual até a aprovação de novos valores. |
| Forja e fabricação | O atalho **Forja / Enxerto Rápido** abre os detalhes no Relicário. Refino vai até **+10**, por `2 + refino atual` Cinzas e **1 Icor** por nível. Grau vai de **1 a 3**, com **1 Núcleo de Maldição** e **2 Icores** na primeira subida ou **2 Matérias de Despertar** na segunda. Transferir refino gasta **1 Selo de Enxerto** e exige destino +0. Encaixe aceita até `grau + 1` Pregos e devolve o Prego ao remover. Desmontagem retorna **2 Cinzas por peça** e os Pregos, com proteção para raras, equipadas e bloqueadas. | Desenvolver catálogo de receitas, prévia de custos e resultado, requisito de desbloqueio e fabricação de uma peça nova em transação única. Reusar estoque, chaves e operações existentes do Relicário. |

Um refino do +0 ao +10 consome **65 Cinzas e 10 Icores**. As duas primeiras vitórias entregam juntas **30 Cinzas e 9 Icores**, antes das expedições, eventos e desmontagem. Esse é um primeiro ponto de comparação entre receita e gasto. [Catálogo](../src/content/relics.ts) · [Relicário](../src/domain/relicary.ts) · [Custos e recompensas](../src/domain/profile.ts) · [Atalho da Forja](../src/main.ts)

### Combate, monstros e chefes

- **Ciclo.** O herói abre a rodada. Os demais vivos agem por Velocidade efetiva e desempate pelo ID. O combate usa a semente da tentativa e resolve efeitos periódicos ao fim da rodada. Recurso inicial **20**, ou **30** com três Glifos da Peste, mais bônus. Ataque básico gera **12**, fim da rodada gera **5**, com teto **100**. A queda do herói encerra a batalha. [Motor](../src/domain/battle.ts) · [Habilidades](../src/content/adventure.ts)
- **Dano direto.** `bruto = Poder × coeficiente da habilidade × potência da ação × desafio × (1 − Fraqueza) × rolagem`. Desafio aplica **1,35** ao dano direto inimigo. A chance de crítico é `min(35%, 10% + Precisão/500)`, com multiplicador **1,45**. A mesma rolagem `r` é usada na variação `0,91 + 0,18 × r` dos golpes comuns. Dano calculado é `max(1, round((bruto − 0,55 × Defesa) × (1 + Marca) × fator do Círculo))`. O Círculo dá **1,20** para golpes do Canalizador na fileira afetada. O Bastião reduz dano antes do escudo, que é consumido antes da Vida. [Motor](../src/domain/battle.ts)
- **Cura, efeitos e Juras.** A cura soma valor fixo e percentual da Vida máxima, aplica a potência e é limitada à Vida faltante. Efeitos do mesmo tipo se substituem. A duração de efeitos hostis usa `max(1, duração − floor(Resistência/10))`, com **+1 rodada** para efeitos do herói com três Glifos do Vazio. A Maestria soma **2% por nível acima do primeiro** e **6% por ramificação aplicável**. A Jura acrescenta **30%**, cobra `max(1, ceil(0,1 × Vida máxima) − Afinidade − 2 × ramificações da Jura)` e gera Corrosão de **2 de dano por acúmulo por rodada**, até três. Ações de recurso normal geram **24 Mácula**, ou **38** com Jura. [Motor](../src/domain/battle.ts) · [Maestria](../src/domain/relicary.ts)
- **Maldições e chefes.** Encontros iniciais e núcleos têm atributos fixos. Há quatro monstros catalogados e focos genéricos com `Vida = 29 + 8i`, `Poder = 10 + i`, `Defesa = 5` e `Velocidade = 6 + i` para índice `i` a partir de zero. O Custódio chama reforço abaixo de **50%** de Vida e muda ataques. Nas expedições, o núcleo surge após os focos. O Ninho exige um Abismo para romper a barreira. Parte da IA usa a chave de arte para escolher comportamento. [Monstros](../src/content/monsters.ts) · [Zonas](../src/content/campaign.ts) · [Motor](../src/domain/battle.ts)
- **Nível e fases de chefe.** Nove perfis de HUD exibem níveis fixos entre **2 e 9** e até quatro camadas visuais. As camadas restantes são `ceil(Vida atual × camadas máximas / Vida máxima)`. O HUD lê reforço, selo ou última camada para indicar fase. As mudanças de comportamento dependem das condições do motor, com variações por espécie e encontro. Falta uma definição compartilhada que vincule nível de referência, atributos, regras de fase e dificuldade. [Catálogo de chefes](../src/content/bosses.ts) · [HUD de chefes](../src/ui/boss-hud.ts)

### Drop de itens e materiais

- **Fontes.** As duas vitórias da história concedem acessórios e estoques fixos. Expedições distribuem materiais por zona e um espólio por assento no Ninho local. O saldo recebe o espólio do jogador, enquanto os demais são exibidos. O catálogo prevê **2 a 8 Marcas** por vitória, dobradas no Desafio. Primeira Purificação fora do Ninho acrescenta **3 Icores e 1 Núcleo de Maldição**. A primeira vitória garante a relíquia da zona. Vigília e Túnel também entregam seus anéis adicionais na primeira conclusão. [Recompensas base](../src/content/adventure.ts) · [Zonas](../src/content/campaign.ts) · [Espólio](../src/domain/campaign.ts)
- **Sorteio.** Um valor de `0 ≤ r < 1` é calculado por semente e assento. A chance total de núcleo de linhagem é `min(1, taxa da zona + bônus do Desafio)`, com taxas de **15% a 35%** e bônus de **22 pontos percentuais**. Vazio ocupa os primeiros **24%** dessa faixa e Peste ocupa o restante. Em repetições, `r < 0,32` concede um anel, escolhido pela paridade do assento. A mesma rolagem vincula os resultados de núcleo e anel. [Espólio](../src/domain/campaign.ts)
- **Gastos e garantias.** Varredura rende **6 Cinzas** por **1 de 5 energias diárias**, exigindo três estrelas e ficando fora do Ninho. As estrelas vêm da vitória, do limite de rodadas e do limite de baixas com Corrosão ≤ 1. Após vencer o Ninho, **10 Marcas** compram um núcleo de linhagem. A vitória de expedição também concede **2 Fios Profanos e 1 giro gratuito**, sujeito ao teto de giros. Derrotas e o Simulador ficam fora das recompensas. Os créditos de combate respeitam o limite do Cofre. [Campanha](../src/domain/campaign.ts) · [Eventos](../src/domain/events.ts) · [Perfil](../src/domain/profile.ts) · [Limites do Cofre](../src/content/city.ts)
- **A desenvolver.** Uma tabela rastreável de fontes, probabilidades e destinos, com alvos de obtenção por capítulo. Preservar a semente, os IDs por tentativa e a liquidação única ao ajustar os drops. Medir separadamente materiais garantidos, sorteados e retornados pela desmontagem. [Campanha](../src/domain/campaign.ts) · [Salvamento](../src/persistence/save.ts)

## Etapas propostas para aprovação

Cada linha é uma entrega revisável. A extração de regras preserva os números atuais. As mudanças de balanceamento entram depois da medição e da aprovação dos valores. Relicário, Forja e Poder Total continuam usando a ficha e o save existentes.

| Etapa | Entrega e reaproveitamento | Critério de conclusão | Testes de aceitação |
| --- | --- | --- | --- |
| **1. Linha de base** | Rodar cenários determinísticos pelo motor atual, das três classes na Estação, no Bloqueio e em uma expedição. Registrar rodadas, taxa de vitória, baixas, Vida restante, XP e materiais por vitória. Comparar equipamento inicial e uma preparação por capítulo. | Resultados reproduzíveis por semente e cenários registrados, com alvos de ritmo e dificuldade propostos por capítulo. | Repetir as mesmas sementes e ações. Conferir os totais de XP, recompensa e orçamento inicial com os fixtures existentes. |
| **2. XP e atributos** | Centralizar limiares de nível, XP do nível e pontos de habilidade no domínio. Reusar `levelFor`, `attributesFor` e o HUD. Começar pela compatibilidade linear e submeter uma curva por capítulo em ajuste separado. | Um cálculo compartilhado pela ficha, HUD, Canalizador e painel de testes. Qualquer curva nova tem política de migração aprovada. | XP **0/99/100/199/200**, vitória de **60/80 XP**, salto de múltiplos níveis, save v9 e retomada, pontos investidos válidos após eventual migração. |
| **3. Inventário e equipamento** | Estabilizar disponibilidade de peças na bolsa e reserva. Reusar `Relicary`, `equipRelic`, `relicBonuses` e `addStock`. Conservar catálogo e custos nesta entrega. | Ordenar respeita a política de reserva definida. Transferência, descarte e equipamento preservam a chave e o destino da peça. | Bolsa cheia ao receber saque, ordenar com peças na reserva, troca herói/tropa, relíquia bloqueada ou equipada, pilhas 999/1000, reabertura do save. |
| **4. Poder Total** | Criar uma função derivada da ficha do herói. Propor soma ponderada dos atributos permanentes em escalas comparáveis. Calibrar pesos com as três classes e exemplos da etapa 1. | Mesmo save produz o mesmo número em todas as telas. O cálculo é explicável por atributo e fica fora da fórmula de dano. | Build sem relíquias, equipar e desequipar, refino, nível e Linhagem. Comparar builds de ataque, proteção e suporte. Vida atual, escudos e buffs de turno ficam fora do cálculo. |
| **5. Cálculo de combate** | Extrair cálculo de dano, cura e efeitos com entradas explícitas, consumindo o RNG e a ordem de eventos atuais. Reusar `playerAction`, `advanceBattle` e as definições das habilidades. | As sementes de referência mantêm dano, turnos e resultados. Coeficientes ficam localizáveis para ajustes futuros. | Mínimo de dano, limiar e teto de crítico, defesa alta, escudo, resistência, cura, recargas, condições das Juras e Abismos, reprodução de uma tentativa salva. |
| **6. Monstros e chefes** | Dar identidade de regras à criatura. Reusar catálogo, `BossId`, Zonas e HUD, ligando habilidades, fases e atributos por dados. Migrar primeiro Custódio e Ninho. | Regras de fase e indicador do HUD compartilham o mesmo estado. As demais criaturas podem migrar uma por vez. | Custódio a 50% e abaixo, reforço único, golpe letal antes do reforço, surgimento dos núcleos, selo do Ninho quebrado pelo Abismo, IA preservada ao trocar arte. |
| **7. Tabelas de saque** | Reusar `expeditionSpoils` e a liquidação da tentativa para expor fontes por zona. Preservar taxas e correlação na primeira entrega. Avaliar separar futuras rolagens se a análise de economia justificar. | Catálogo informa origem, garantias e taxas. A mesma tentativa concede um conjunto de recompensas uma vez. | Primeira Purificação e repetição, chance zero e máxima, limites de núcleo e anel, assentos do Ninho, taxas em lote com sementes fixas, duplicidade e bolsa cheia. |
| **8. Ferreiro inicial** | Abrir uma receita da Forja de Selamento usando materiais existentes e uma relíquia do catálogo. Integrar ao Relicário. Definir produto, custo e marco de acesso na aprovação desta etapa. | O jogador vê requisitos, saldo e resultado. O consumo e a criação ocorrem juntos na gravação. Refinar e transferir continuam pelo Relicário. | Materiais exatos e insuficientes, receita bloqueada, reserva cheia pela política da etapa 3, falha de save, clique repetido ou revisão concorrente, retomada e equipamento da peça criada. |
| **9. Ajustes por capítulo** | Comparar o resultado à linha de base. Ajustar poucos valores por entrega. Priorizar HP e composição inimiga, XP e recompensas antes de mexer na identidade de cada classe. | Cada ajuste tem objetivo numérico e comparação antes/depois. As três classes conseguem progredir com escolhas viáveis de equipamento e formação. | Repetir a matriz da etapa 1. Testar ausência de bloqueios entre capítulos, taxa de vitória e duração dentro das metas aprovadas e caminho previsível para a primeira fabricação. |

**Ordem sugerida.** A linha de base e a Fase 1 de configuração vêm antes das alterações de regras. Após a revisão da Fase 1, XP, inventário, Poder Total, cálculo de combate, chefes e saque podem ser revisados em entregas próprias. A primeira receita precisa da política de reserva e de fontes conhecidas. Os ajustes por capítulo usam a linha de base e os alvos aprovados. Reutilizar os testes existentes de [combate](../tests/battle.test.ts), [campanha](../tests/campaign.test.ts), [Relicário](../tests/relicary.test.ts), [chefes](../tests/boss-hud.test.ts), [habilidades](../tests/mage.test.ts), [vínculos](../tests/bindings.test.ts) e [salvamento](../tests/foundation.test.ts).

## Fase 1 — Central de Balanceamento

A configuração ativa é uma cópia validada e imutável de `balanceDefaults`. `schemaVersion: 1` identifica o formato e `revision: "1.0.0"` identifica os números. `parseBalanceConfig(unknown)` valida e retorna uma configuração desacoplada. Os valores pendentes aparecem como `null`. As regras em `domain` aplicam as fórmulas e continuam escolhendo o arredondamento original. [Configuração](../src/content/balance/index.ts) · [Validação](../src/content/balance/schema.ts) · [Parâmetros](../src/content/balance/defaults.ts)

| Componente | Responsabilidade e contrato | Caminho atual ou proposto |
| --- | --- | --- |
| BalanceConfig | Validar dados e entregar uma revisão somente para leitura a conteúdo e fórmulas. | `content/balance` |
| ExperienceSystem | Receber XP total e resolver nível, faixa e progresso. O contrato futuro usa limites e limiares da configuração. | `levelFor` e `xpPerLevel` de `domain/profile`; a árvore lê o mesmo passo de XP. |
| CharacterProgression | Compor classe, nível, equipamentos e bônus permanentes. Recebe atributos derivados de XP e equipamento. | `attributesFor`, `recruitAttributes` e `bindingAttributes`. |
| EquipmentScaling | Transformar a instância da relíquia em bônus com grau, refino e encaixes. Escalas de nível e tier têm campos próprios. | `relicBonuses` e `gearBonuses` de `domain/relicary`. |
| ItemRaritySystem | Fornecer a raridade do catálogo e, quando calibrado, o multiplicador por raridade. | `content/relics`; pesos por raridade pendentes. |
| LootTableSystem | Receber encontro, tentativa e assento. Retornar espólio determinístico para a liquidação. | `expeditionSpoils` de `domain/campaign`. |
| CraftingSystem | Futuramente, validar receita e saldo e retornar custo e produto para gravação conjunta. | Campo `crafting.recipes`, com estoque e Relicário como dependências. |
| EnhancementSystem | Calcular custos e promover refino, grau e encaixes por meio das operações existentes. | `refinementCost`, `refineRelic`, `gradeRelic` e encaixes de `domain/relicary`. |
| MaterialSystem | Reconhecer IDs, validar quantidades e consultar o saldo de suprimentos. | `content/materials`, `addStock` e `stockContents`. |
| CombatPowerCalculator | Futuramente, derivar Poder Total da ficha com pesos aprovados. Recebe atributos permanentes. | `combatPower` preserva os pesos legados do Índice de Calamidade. |
| EnemyScaling | Fornecer parâmetros de dificuldade ao combate. Os escalamentos futuros recebem encontro e atributos base. | `enemies`, catálogos atuais e fator de dano inimigo no Desafio. |
| DungeonRewardSystem | Combinar recompensa nominal e espólio e registrar uma concessão por tentativa. | `settleAttempt`, `rewardExpedition` e `dungeonRewards`. |
| EconomySystem | Fornecer custos, capacidades de estoque, limites de créditos, produção e melhorias às regras de cidade e inventário. | `economy`, `domain/city`, Relicário e Perfil. |

**Dependências e arredondamento.** A configuração lê o catálogo de materiais, que é independente. Conteúdo, domínio e UI consomem a versão validada. As fórmulas mantêm o piso no nível e na Defesa por refino, o arredondamento para cima no custo de Vida da Jura e o arredondamento final de dano e cura nas mesmas operações. Inventário, pesos legados e textos de custo usam os mesmos valores da regra.

**Contrato para o Balance Studio.** Uma futura interface pode serializar rascunhos e usar o parser para mostrar erros por caminho. Simulações receberão uma revisão candidata explicitamente. A publicação de uma revisão ativa deverá ter autorização, histórico e fixação da revisão por tentativa. O Pátio online atual sincroniza presença. Para combate ou economia multiplayer, o servidor deverá selecionar a revisão, validar os comandos e calcular os resultados e o saque. O cliente receberá os resultados.

**Validação.** Os 80 testes, lint, build e campanha no Chromium desktop e móvel, incluindo offline, passaram. Os 960 registros completos da linha de base coincidiram antes e depois. [Linha de base](RPG_PROGRESSION_BASELINE.md) · [Testes de configuração](../tests/balance-config.test.ts)

**Próxima etapa proposta.** Consolidar o cálculo de nível, faixa de XP e pontos do Canalizador, com casos de save antigo e limiares de nível. Curvas, limites, pesos definitivos, receitas e ajustes quantitativos ficam para suas etapas de revisão. [Registro da fase e arquivos](DEVELOPMENT_LOG.md)

## Fase 2 — Nível e XP

`domain/experience` concentra a conversão de XP total em nível, o limiar de entrada de cada nível e a faixa exibida no HUD. O Perfil mantém o contrato `levelFor` e usa o nível para derivar atributos. O Canalizador usa esse nível para calcular e validar seu orçamento de pontos. O painel de testes mantém o XP parcial quando o nível fica igual e usa o limiar ao mudar de nível. [Domínio de XP](../src/domain/experience.ts) · [HUD](../src/ui/player-hud.ts)

A consolidação inicial manteve a curva linear de **100 XP por nível** do save v9. [Testes de XP](../tests/experience.test.ts) · [Registro da fase](DEVELOPMENT_LOG.md)

## Etapa 3 — Curva progressiva e bolsa

- A revisão `2.0.0` de `BalanceConfig` define os coeficientes, o teto de nível, as recompensas por fonte e os multiplicadores de diferença de nível. Os limiares acumulados permitem carregar o excedente e resolver vários avanços de uma vez. [BalanceConfig](../src/content/balance/defaults.ts)
- O save v10 converte XP linear preservando o nível e a fração já concluída da faixa, arredondada para baixo no novo custo. Personagens legados acima do novo teto começam no nível máximo. Perfis no teto não acumulam excedente. [Migração](../src/domain/experience.ts)
- Missões e vitórias concedem XP na mesma gravação do progresso. Comuns, elites, chefes, conclusões de masmorra e bônus de Desafio usam diferença de nível. Missões principais, primeiras purificações, marcos da campanha e login diário têm concessão própria. O Desafio do Observatório escala inimigos e rende no mínimo 5% da faixa ao enfrentar o nível equivalente. [Recompensas de XP](../src/domain/experience-rewards.ts)
- A bolsa permite prévia por mouse ou teclado e equipar rápido com dois cliques. O seletor de slot continua disponível nos detalhes. [Relicário](../src/ui/relicary.ts)

## Etapa 4 — Escalamento de equipamentos

- Os oito modelos definem categoria, slots, classes compatíveis, raridade, atributos principais, secundários e especiais, conjunto, valor de venda e vinculação. As instâncias guardam chave, tier, refino, encaixes e, nas novas recompensas, nível requerido e origem. Heróis e tropas respeitam esses requisitos ao equipar. [Catálogo](../src/content/relics.ts) · [Equipamento](../src/domain/relicary.ts)
- O multiplicador dos atributos planos combina nível, raridade, tier e refino e para em 4×. Gemas somam depois. Os percentuais usam progressão linear e tetos separados. O Relicário, o Poder Total e o combate consomem os mesmos bônus. Os saves sem edição usam grau e refino originais. [Cálculo](../src/domain/equipment-scaling.ts) · [Balanceamento](../src/content/balance/defaults.ts)
- A ficha exibe as receitas e os valores de referência de venda. A execução das transações de fabricação e venda segue no planejamento desses sistemas.

## Etapa 5 — Raridades

- A revisão 4.0.0 centraliza sete multiplicadores, cores, encaixes extras, sintonias e ressonâncias, além dos pesos de saque normal e de Desafio. Instâncias e espólios persistem a raridade sorteada. Saves sem a informação usam a base do modelo. [Configuração](../src/content/balance/defaults.ts)
- O cálculo mantém o teto plano de 4× e os limites percentuais. Tier, nível, refino e gemas continuam compondo os atributos. A comparação do Relicário usa atributos efetivos. [Escalamento](../src/domain/equipment-scaling.ts)
- Relíquias raras têm mais encaixes. Épicas podem escolher sintonia. Duas peças diferentes do mesmo conjunto, uma lendária ou superior, ativam o bônus no combate e no Poder Total. [Relicário](../src/domain/relicary.ts)
- As primeiras conclusões mantêm o modelo e a raridade base da recompensa. Repetições usam uma rolagem determinística de raridade. O Desafio padrão da Torre das Cinzas tem acesso a todos os modelos de Recruta e às sete raridades. [Espólios](../src/domain/campaign.ts)

## Etapa 6 — Famílias de equipamentos

- A revisão 5.0.0 define dez faixas contíguas com nomes editáveis, orçamento de atributos e especialização do conjunto. Novas famílias são acrescentadas ao fim da lista com o ajuste correspondente do teto de nível. Os IDs derivam da posição da família e são independentes do nome. [Configuração](../src/content/balance/defaults.ts) · [Catálogo](../src/content/equipment-tiers.ts)
- T1 reutiliza o equipamento, os materiais e as expedições existentes. T2 a T10 acrescentam um resíduo, duas receitas, uma arma, uma armadura e um conjunto por família. Os desafios da Torre exigem o desbloqueio da zona e o nível mínimo da faixa. Cada vitória dá dois resíduos. As repetições podem conceder equipamento do tier escolhido. [Expedições](../src/domain/campaign.ts)
- A Forja desconta créditos e materiais na mesma gravação que inclui a peça. A fabricação e o uso conferem o nível requerido. O acervo existente conserva atributos e grau. O orçamento da família multiplica a base, com o fator de qualidade limitado a 4× e gemas adicionadas no fim. O refino da família anterior pode superar uma peça nova e permanece transferível. [Forja](../src/domain/crafting.ts) · [Escalamento](../src/domain/equipment-scaling.ts)

## Etapa 7 — Tabelas de espólio

- O BalanceConfig 6.0.0 valida tabelas para inimigos, chefes, regiões, masmorras, dificuldades e eventos. As linhas aceitam chance entre 0 e 1, intervalo inteiro inclusivo e pisos de nível. Os troféus só podem ser configurados em tabelas de chefe. [Configuração](../src/content/balance/defaults.ts)
- A chance padrão de equipamento do chefe é 32% por vitória repetida, com regras por chefe, dificuldade e tier. Cada inimigo elegível usa a própria chance. A raridade é condicional ao acerto. Os pesos completos são 45%, 30%, 16%, 7%, 1,7%, 0,25% e 0,05% de Comum a Divino. A massa das raridades bloqueadas é redistribuída proporcionalmente. [Sorteio](../src/domain/loot.ts)
- A garantia do chefe é individual e conta cinco vitórias sem peça do mesmo chefe, modo e tier. Primeiro espólio, inimigos comuns, derrota e varredura não alteram a contagem. O recibo registra revisão, semente, nível, proteção acionada e prêmios líquidos por fonte. [Liquidação](../src/domain/campaign.ts) · [Persistência](../src/persistence/save.ts)
- O jogo atual resolve combate e inventário em modo local. A presença online do Pátio não concede recompensas. Em um PvE multiplayer futuro, o servidor deverá fixar a revisão e a semente ao criar a tentativa, validar o resultado, sortear por jogador e gravar inventário e recibo na mesma transação com chave única por tentativa e jogador. [Contrato de cálculo](../src/domain/loot.ts)

## Etapa 8 — Famílias de materiais e Oficina

- A revisão 7.0.0 define onze famílias para cada tier. O catálogo gera nomes, IDs estáveis, raridade e valor econômico. T1 usa rotas da zona e da dificuldade. T2 a T10 usam os desafios correspondentes da Torre. As probabilidades e os intervalos de quantidade entram nas tabelas e nos recibos existentes. [Catálogo](../src/content/materials.ts) · [Configuração](../src/content/balance/defaults.ts) · [Loot](../src/domain/loot.ts)
- A Oficina valida a troca de tier, as conversões e a venda pelo estoque atual. A raridade segue o tier. O valor de venda cresce linearmente e o parser verifica que vender depois de refinar não multiplica créditos. A Tesouraria precisa comportar o valor integral da venda. [Oficina](../src/domain/materials.ts)
- As essências produzem Frascos de Energia, os resíduos produzem minério e outros materiais podem virar componentes de refino, promoção, enxerto ou fabricação. A Forja aceita uma receita alternativa de materiais em armas e armaduras com o mesmo nível requerido da receita existente. Os saves conservam os estoques antigos. [Forja](../src/domain/crafting.ts) · [Testes](../tests/materials.test.ts)

## Etapa 9 — Ferreiro de Selamento

- O BalanceConfig 8.0.0 adiciona custos de refino, encantamento, ascensão e projeto especial. A descrição da receita reúne origens, nível, tier, raridade, desbloqueios, saldo e faltas. O cálculo da prévia e a fabricação usam a mesma criação de relíquia, com débito de estoque e créditos na gravação da peça. [Receitas](../src/domain/crafting.ts) · [Interface](../src/ui/smithing.ts)
- O Ferreiro reaproveita fortalecimento, evolução, gemas, transferência de refino, desmonte em massa e fundição. Adiciona refino por atributo, um encantamento ativo, ascensão de raridade e desmonte individual com confirmação. Os novos campos das relíquias são opcionais no save. [Regras](../src/domain/smithing.ts) · [Relicário](../src/domain/relicary.ts)
- A vitória T4 entrega o projeto reutilizável quando o jogador ainda não o possui. Em 512 sequências simuladas com o saque atual a partir de estoque vazio, a mediana para reunir os ingredientes foi de 9 vitórias e os percentis 10 e 90 foram 6 e 14 vitórias. [Validação](../tests/smithing.test.ts)

## Etapa 10 — Escalamento das receitas

- O BalanceConfig 9.0.0 define base exponencial 1,30, pesos próprios de raridade de fabricação, categorias de peça, classes de material e orçamento por receita. O teto de cada ingrediente usa o rendimento esperado da melhor fonte repetível por unidade de esforço. A rota normal tem peso 1. O desafio começa em 1,25, com acréscimo de 0,03 a cada tier após o T2. As alternativas de Oficina são estimadas sem somar as fontes. Projetos, primeiras vitórias e bônus diários ficam fora do rendimento recorrente. [Configuração](../src/content/balance/defaults.ts) · [Cálculo](../src/domain/recipe-scaling.ts)
- Em 512 sequências por cenário, a dupla arma e armadura precisou de 9 vitórias no T2 e 11 no T10 pelas receitas padrão. Pela rota regional T10, a mediana foi 9 e o percentil 90 foi 13. A receita lendária T4 teve mediana 9 e percentil 90 de 15, com 3 Núcleos de Chefe exigidos. O cenário T1 reuniu ingredientes para seis peças em 7 vitórias no Túnel do Silêncio. Foram simuladas vitórias a partir do estoque vazio, com as tabelas atuais. [Verificação](../tests/recipe-scaling.test.ts)
- Em 128 combates por tier, uma Vanguarda com arma e manto fortalecidos do tier anterior, duas tropas e prioridade para Investida venceu todas as amostras T2, T4 e T10, com médias de 5,0, 8,1 e 8,5 rodadas. O peso de dificuldade resume o esforço e é ajustável.
- A quantidade escalada é usada na ficha, na prévia e no débito da fabricação. Créditos, projetos e atributos continuam definidos em seus sistemas próprios. [Integração](../src/domain/crafting.ts)

## Etapa 11 — Fortalecimento de equipamentos

- O BalanceConfig 10.0.0 valida a tabela +1 a +15, os custos e a proteção de azar. Cada falha adiciona dez pontos percentuais à chance da mesma peça. Cinco falhas garantem a tentativa seguinte. Transferir o fortalecimento limpa a proteção das duas peças. [Configuração](../src/content/balance/defaults.ts) · [Regras](../src/domain/strengthening.ts)
- A transação do save grava o débito de Créditos e materiais junto com a tentativa. Sucesso eleva o fortalecimento em um nível e zera a proteção. Uma falha mantém a peça, os encaixes, o vínculo e o nível atual. O modo local usa a revisão do IndexedDB para evitar gravar sobre um save alterado em outra aba. [Persistência](../src/persistence/save.ts)
- O fator composto de 1,08 por sucesso aplica-se aos atributos planos antes de refino individual e gemas. Peças existentes usam seus atributos históricos como base para os próximos sucessos. A ficha mostra duas casas decimais quando necessário e o total equipado é arredondado para o combate. Atributos percentuais continuam com curvas e tetos próprios. [Escalamento](../src/domain/equipment-scaling.ts)
- O custo médio soma a probabilidade de ainda precisar de cada tentativa e multiplica essa expectativa pelo preço. A prévia usa a proteção atual, e a tabela de todos os níveis usa zero falhas no início de cada nível. [Interface](../src/ui/smithing.ts) · [Testes](../tests/strengthening.test.ts)

## Etapa 12 — Evolução e transferência de equipamentos

- O BalanceConfig 11.0.0 define a faixa e as categorias de evolução, requisitos, custos e regras de preservação separadas da transferência. A próxima família vem do catálogo. A evolução usa seis Resíduos do tier de destino, um Selo de Enxerto e `20 + 5 × (tier de destino − 1)` Créditos. [Configuração](../src/content/balance/defaults.ts)
- Uma evolução altera o modelo da instância no Relicário e mantém a identidade, a raridade e a ascensão já realizada. O tier anterior e a revisão do save são conferidos na confirmação. Os atributos base, o conjunto e o nível exigido vêm do novo modelo. [Evolução e transferência](../src/domain/equipment-migration.ts) · [Persistência](../src/persistence/save.ts)
- A transferência move somente as melhorias habilitadas. O padrão move o fortalecimento por um Selo de Enxerto. Opções de grau, gemas, refino por atributo, encantamento e sintonia são independentes. A execução valida as duas peças e grava todos os débitos e alterações juntos. [Prévia no Ferreiro](../src/ui/smithing.ts) · [Testes](../tests/equipment-migration.test.ts)

## Etapa 13 — Conjuntos de equipamentos

- O BalanceConfig 12.0.0 define sete estilos, bônus cumulativos de 2/4/6/8, escala dos atributos planos e limites dos efeitos. A contagem usa apenas peças equipadas e utilizáveis. A interface permite aplicar o sigilo de cada peça e mostra as ativações e os requisitos restantes no Relicário. [Configuração](../src/content/balance/defaults.ts) · [Relicário](../src/domain/relicary.ts)
- Luvas e botas acrescentam dois slots. A Forja oferece as duas peças no T1 e completa os oito slots nos tiers avançados. O sigilo é opcional nos saves e acompanha a peça quando ela evolui de tier. Peças sem sigilo seguem as regras da ressonância original. [Catálogo](../src/content/relics.ts)
- Os patamares de seis e oito peças usam estado de combate derivado do equipamento. A energia e a redução respeitam os tetos existentes. A perícia crítica usa a mesma rolagem do ataque, e a recuperação crítica é limitada a uma vez por ação. [Combate](../src/domain/battle.ts) · [Testes](../tests/equipment-sets.test.ts)

## Etapa 14 — Poder Total

- O BalanceConfig 13.0.0 define pesos separados por unidade e ponto percentual. A projeção usa uma vez o ataque real por classe, a defesa geral e a chance crítica calculada com Precisão e teto. O limite do recurso de classe ocupa o canal de mana máxima. Penetração, velocidade de ataque e defesa especializada têm pesos disponíveis para atributos futuros. [Configuração](../src/content/balance/defaults.ts)
- O indicador recalcula a ficha em cada mudança permanente de progressão. Talentos, maestrias e passivas preparadas usam as mesmas habilidades, potência e abertura de combate da arena como base. A estimativa pondera deltas pelo intervalo de recarga e por uma referência de três rodadas. [Ficha](../src/domain/combat-power.ts) · [Regras compartilhadas](../src/domain/hero-combat.ts)
- O HUD e o Relicário compartilham a pontuação permanente. O HUD apresenta a variação temporária separadamente. Vida perdida só altera a barra de Vida, e o escudo de abertura de conjunto já integra a avaliação da passiva. As prévias de equipamento comparam a ficha resultante, incluindo conjuntos e limites. [HUD](../src/ui/player-hud.ts) · [Testes](../tests/combat-power.test.ts)

## Etapa 15 — Escalamento de inimigos

- O BalanceConfig 14.0.0 aplica os fatores de categoria, região, tipo de conteúdo, dificuldade, tier e equipe à ficha base do modelo. A curva reduz o crescimento de Ataque e Defesa após o nível 30 na Torre. Combate, XP, saque e prévia usam a mesma seleção de encontro. [Configuração](../src/content/balance/defaults.ts) · [Escalamento](../src/domain/enemy-scaling.ts)
- A Torre tem desafios fixos no nível 12 ou no início do tier. No Ninho, cada posição adicional acrescenta 19% de Vida, 3,5% de Ataque e 1,5% de Defesa sobre o orçamento de uma posição. As expedições comuns mantêm a dificuldade na faixa do conteúdo. [Combate](../src/domain/battle.ts)
- As fichas dos chefes incluem Vida, Ataque, Defesa, resistências e recomendação na escala do Poder Total. Minichefes e chefes especiais usam o HUD existente e têm habilidades por fase e espólios próprios. [Chefes](../src/content/bosses.ts) · [Prévia](../src/ui/enemy-preview.ts) · [Testes](../tests/enemy-scaling.test.ts)

## Etapa 16 — Masmorras e recompensas

- O BalanceConfig 15.0.0 define o nível e os fatores de dificuldade, as mecânicas e os valores de recompensa. O catálogo associa um encontro a cada tier. Expedições mostra Poder recomendado, inimigos, fases, requisitos e recompensas antes da entrada. [Configuração](../src/content/balance/defaults.ts) · [Catálogo](../src/content/dungeons.ts) · [Interface](../src/ui/dungeons.ts)
- Os quatro modos acrescentam reforço, pulso e barreira ao combate e ao HUD existentes. O nível recomendado é fixo e a primeira vitória em cada modo abre a dificuldade seguinte na mesma rota. [Combate](../src/domain/battle.ts) · [Progressão](../src/domain/dungeons.ts)
- A primeira vitória e as repetições usam o mesmo recibo da tentativa. Os selos exclusivos podem ser trocados por insumos, e a proteção de saque progride por masmorra e dificuldade. Saves anteriores começam com o histórico vazio. Os testes verificam desbloqueios, persistência, duplicação, XP, saque e contramedidas de combate. [Recompensas](../src/domain/loot.ts) · [Testes](../tests/dungeons.test.ts)

## Etapa 17 — Economia

- O BalanceConfig 16.0.0 acrescenta limites diários separados para repetição e vendas, Créditos do calendário, taxas de serviços, política de revenda e teto de recarga simulada. As recompensas de combate continuam concentradas na conclusão da tentativa. [Configuração](../src/content/balance/defaults.ts) · [Economia](../src/domain/economy.ts)
- O comerciante consulta a receita original para limitar o pagamento. A venda, a devolução de gemas e o consumo da cota são gravados na mesma transação da Bolsa. A fabricação passa a gerar chaves que não reutilizam as de peças vendidas. Perfis anteriores mantêm seu saldo e começam com a cota do dia disponível. [Comerciante](../src/domain/merchant.ts) · [Save](../src/persistence/save.ts)
- Os critérios de conclusão cobrem trocas concorrentes, primeira vitória, repetição após o teto, renovação diária, login, recibos e ausência de lucro na revenda das receitas. Reparação depende de durabilidade. Um futuro mercado entre jogadores depende de inventário, transações e relógio autoritativos, além de uma análise da oferta por tier e raridade antes de definir taxas. [Testes](../tests/economy.test.ts)

## Etapa 18 — Metas de progressão

- O BalanceConfig 17.0.0 registra as faixas de dedicação ativa, o bônus de XP da primeira vitória e a redução de ritmo nos tiers avançados. O XP de masmorra usa o progresso do nível do herói dentro do tier, com os limites de nível e penalidades já existentes. A abertura da campanha aponta o fortalecimento do Broche. [Configuração](../src/content/balance/defaults.ts) · [XP](../src/domain/dungeons.ts)
- Cada modo libera um catálogo de encomendas após a primeira vitória. Os selos existentes pagam peças específicas e os custos crescem por raridade, slot e tier. O progresso aparece após a luta. O resgate reutiliza o controle de capacidade, a criação de itens da Forja e a transação do save. Equipamentos encomendados podem ser desmontados. [Encomendas](../src/domain/commissions.ts) · [Interface](../src/ui/dungeons.ts)
- Os critérios de conclusão incluem saldo em cada vitória, raridade e peça escolhidas, persistência, proteção contra resgate concorrente, progressão entre tiers e penalidade contra inimigos abaixo do nível. Comparar os tempos projetados com sessões reais permanece parte da calibragem. [Testes](../tests/progression-goals.test.ts) · [Registro](DEVELOPMENT_LOG.md)

## Etapa 19 — Balance Studio administrativo

- O editor organiza os campos por sistema e usa o parser do BalanceConfig. O catálogo permite alterar valores operacionais, preservando campos estruturais do save e a identidade das receitas. [Catálogo](../src/content/balance/studio-fields.ts) · [Editor](../src/studio/main.ts)
- O servidor autoriza operações administrativas, verifica a revisão esperada e acrescenta uma linha ao histórico em cada ativação ou restauração. O histórico usa SQLite em desenvolvimento e D1 no Sites. Versões de esquemas anteriores permanecem disponíveis para consulta. [API](../src/studio/api.ts) · [Migração](../drizzle/0000_balance_versions.sql)
- Os simuladores usam a configuração candidata em um Worker separado. As tabelas cobrem progressão, equipamento, fortalecimento, saques, fabricação, combate e economia. As projeções de esforço dependem do tempo por vitória e dos rendimentos médios. [Simuladores](../src/studio/simulations.ts)
- As regras carregam antes do jogo. Batalhas pendentes conservam a revisão original, e curvas de XP preservam nível e proporção de progresso no save. Para uma futura fase multiplayer, a resolução dos comandos permanece um requisito do servidor. [Abertura](../src/bootstrap.ts) · [Persistência](../src/persistence/save.ts) · [Testes](../tests/balance-studio.test.mjs)

## Etapa 20 — Segurança e integridade

- A API de progressão vincula o estado à identidade da conta. O cliente informa somente a intenção e a revisão esperada. O motor confere requisitos, calcula a rodada e sorteia os resultados usando a semente do servidor. Saldo, atributos, XP, probabilidades e recompensas vêm da campanha armazenada e das regras da build. [API](../src/server/progression-api.ts) · [Motor](../src/server/progression-engine.ts)
- Cada mutação confirma a nova revisão e o recibo na mesma transação. Chaves duplicadas devolvem o recibo já gravado, e a comparação de revisão impede que duas operações concorrentes consumam o mesmo saldo. O servidor rejeita comandos sem identidade, argumentos inválidos e resultados fornecidos pelo cliente. [Transações](../src/server/progression-storage.ts) · [Testes](../tests/server-progression.test.mjs)
- A migração cria tabelas separadas para a campanha por conta. Saves IndexedDB e histórico anterior do Studio permanecem disponíveis. O formato online registra a curva e a revisão para futuras migrações. A interface atual usa a campanha local e o Pátio continua sendo presença social. [Migração](../drizzle/0001_server_progression.sql) · [Integração](../README.md#progressão-online)

## Etapa 21 — Testes e simulações

- Os testes estatísticos conferem as raridades condicionais e a proteção contra azar em três cenários de loot, além da probabilidade e do custo médio de todos os graus de fortalecimento. A matriz cobre XP, classes, poder, limites de atributos, fabricação, cotas e conversão sem arbitragem. [Estatística](../tests/balance-statistics.test.ts) · [Matriz](../tests/balance-matrix.test.ts)
- `npm run --silent simulate:balance` reproduz a auditoria com semente fixa. O relatório compara 54 jornadas entre três rotinas e três classes, o custo médio de obter materiais, a demora de uma encomenda específica e a disponibilidade de Créditos. A versão jogável usa a mesma revisão de balanceamento. [Relatório](RPG_BALANCE_SIMULATIONS.md)
- Os pontos prioritários para uma futura calibragem são o ritmo de épicos e lendários nas dificuldades altas, a diferença entre classes na progressão casual e o rendimento das vitórias quando a Tesouraria satura. As durações derivam de cenários simulados e podem ser verificadas em sessões reais.

## Etapa 22 — Integração visual

- A Forja compara os atributos da peça fabricada com o encaixe atual e calcula o Poder Total com as regras da ficha. O fortalecimento usa os mesmos atributos e chances da tentativa. Os custos exibem saldo, exigência e falta por insumo. [Forja](../src/ui/smithing.ts) · [Prévia](../src/ui/forge-preview.ts)
- A confirmação de fabricação ou fortalecimento exibe o resultado na mesma área. A cor acompanha a raridade, com efeitos mais intensos para projetos especiais e marcos de fortalecimento. O HUD responde ao perfil salvo e ao estado da batalha. [Efeitos](../src/ui/forge.css) · [HUD](../src/ui/player-hud.ts)
- O teste de interface cobre falha, proteção, fabricação, comparação, persistência e preferência de movimento reduzido em 390 px e desktop. [Teste no navegador](../tests/forge-browser.mjs)

## Fase 2 — Revisões da central de balanceamento

- A API, o navegador e o simulador usam as mesmas funções do domínio. A API resolve a revisão com o leitor do Studio, antes de iniciar o cálculo. Cada operação síncrona usa uma configuração validada e restaura o contexto anterior ao sair. O catálogo de materiais, os limiares de XP e o rendimento de receitas são derivados da revisão selecionada. [Leitor de revisões](../src/server/balance-revisions.ts) · [Runtime](../src/content/balance/runtime.ts)
- O navegador usa cache por esquema e mantém as batalhas pendentes na configuração gravada. No servidor, o identificador gravado na batalha recupera a revisão compatível do histórico. Ao voltar à base sob uma curva nova, o XP é convertido pelo nível e pela fração da faixa. Controle de revisão da campanha e recibos de recompensa continuam valendo. [API](../src/server/progression-api.ts) · [Save](../src/persistence/save.ts)
- Os valores da build continuam na revisão 18.0.0 e as duas campanhas têm persistência própria. Mudanças de esquema e sincronização de inventário exigem projetos de compatibilidade. A Fase 3 propõe resolver a capacidade da Bolsa e da reserva, mantendo as instâncias de equipamento. [Auditoria](RPG_ARCHITECTURE_AUDIT.md#ordem-de-execução-proposta)

## Fase 3 — Capacidade da Bolsa e reserva

- A capacidade conta relíquias, inclusive as equipadas, com a mesma consulta na Bolsa, Forja e encomendas. Os suprimentos exibem o total disponível por tipo. A aba Reserva dá acesso às peças excedentes, com consulta de atributos, venda e desmonte pelas regras existentes. [Domínio](../src/domain/relicary.ts) · [Interface](../src/ui/relicary.ts)
- Organizar preserva a fila da reserva. A liberação de espaço promove as peças mais antigas, aproveitando a ordem já persistida no save. IDs, encaixes, coeficientes e formatos de save continuam compatíveis. Os campos antigos de exibição de pilhas permanecem aceitos no esquema de balanceamento. [Testes do Relicário](../tests/relicary.test.ts)
- Os sistemas existentes seguem para calibragem se as medições apontarem necessidade. A próxima avaliação de ritmo deve cruzar recompensas, custos da Forja e limites da Tesouraria. [Roteiro reavaliado](RPG_ARCHITECTURE_AUDIT.md#reavaliação-do-roteiro-na-0290)

## Calibragem de loot, Forja e economia — Fases 4, 5 e 7 do roteiro

- A encomenda Abissal T2 oferece um caminho mais curto para buscar uma peça específica. O painel de masmorras mostra as chances efetivas da próxima vitória e o custo restante da encomenda. A primeira receita lendária T4 exige menos Fragmentos de Alma e conserva a exigência de Núcleos de Chefe. [Balanceamento](../src/content/balance/defaults.ts) · [Masmorras](../src/ui/dungeons.ts)
- A prévia e o resultado de combate usam a mesma regra de concessão de Créditos. As simulações distinguiram a cota diária da saturação da Tesouraria. Os limites foram mantidos porque a saturação respondeu pela maior parte dos bloqueios nas rotinas modeladas. [Economia](../src/domain/economy.ts) · [Resultados](DEVELOPMENT_LOG.md#calibragem-de-recompensas-forja-e-economia--0300)
- Os critérios desta rodada são preservar as taxas de saque e as batalhas iniciadas, demonstrar que a interface corresponde à recompensa concedida e repetir as medições nas duas revisões. A próxima verificação é medir em sessões de jogo o tempo para obter peças específicas e o ritmo de gasto de Créditos antes de reajustar os limites. [Testes](../tests/dungeons.test.ts) · [Simulador](../scripts/simulate-balance.mjs)

## Campanha da conta e medição em sessões

- A interface existente pode abrir a campanha autenticada e enviar suas ações ao servidor. O Eco e o Ninho online registram individualmente as vitórias elegíveis. Cada resgate grava o ganho e o recibo na mesma transação. [API](../src/server/progression-api.ts) · [Migração](../drizzle/0004_coop_rewards.sql)
- O relatório privado mede andamento de uma peça escolhida a partir da ação de acompanhamento e separa os Créditos recebidos, gastos e retidos pela capacidade ou pela cota nas vitórias. Usa ações confirmadas dos últimos 30 dias (até 5 mil registros) e ignora intervalos acima de cinco minutos para estimar atividade. [Relatório](../src/server/campaign-report.ts)
- Compare o tempo até a mesma peça e as perdas de Créditos entre sessões comparáveis antes de reajustar coeficientes. Os testes automatizados verificam a medição. A calibragem de campo depende de sessões reais de jogadores.
