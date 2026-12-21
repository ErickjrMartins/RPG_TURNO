# Registro de desenvolvimento

## Poder após melhorias do Ferreiro · 0.48.1

- O Poder Total preserva os ganhos fracionários de fortalecimento e evolução de grau antes de arredondar a pontuação. HUD, Relicário e prévia da Forja usam o mesmo cálculo. [Equipamentos](../src/domain/equipment-scaling.ts) · [Poder](../src/domain/combat-power.ts)
- Passaram lint, TypeScript, build Sites e 261 testes. No Chromium em 390 px, o Broche equipado mostrou o ganho após fortalecer para +1 e evoluir para grau 2, com persistência no Relicário. A suíte da Forja também passou em desktop e o tutorial foi verificado desde um Novo jogo.

## Primeira melhoria guiada · 0.48.0

- A Central aponta para o Posto da Quarentena no mapa. A primeira vitória completa os materiais da receita padrão do Manto de Vigília e registra a diferença no espólio. Repetições e perfis que já haviam purificado o Posto conservam seus prêmios originais. [Campanha](../src/domain/campaign.ts) · [Receita guiada](../src/domain/first-forge.ts)
- O guia usa a comparação da Forja, seleciona a peça na Bolsa e só conclui quando ela é equipada no personagem. O HUD reflete o Poder calculado da ficha, e a campanha retoma a etapa salva. [Tutorial](../src/ui/tutorial.ts) · [Equipar](../src/domain/profile.ts)
- Passaram lint, TypeScript, build Sites e 260 testes. No Chromium, um Novo jogo por toque em 390 px chegou ao Posto, fabricou o Manto, recarregou a página e equipou a peça com o mesmo Poder previsto na Forja. O roteiro de resgate até a Torre passou em 390 e 1366 px. A meta de 5–15 minutos ainda depende de observar novos jogadores.

## Mapa de Alvor nas Expedições · 0.47.0

- As Expedições abrem um mapa ilustrado com a rota da campanha, áreas purificadas, próxima missão e pré-requisitos. A ficha da região reúne o chefe, nível, Poder recomendado e materiais da luta. [Mapa](../src/ui/expedition-map.ts) · [Expedições](../src/ui/campaign.ts)
- O botão Onde conseguir abre a busca pelo ingrediente da receita. A busca consulta as regras de espólio, sugere fontes disponíveis antes das bloqueadas e aponta o desafio ou a masmorra do tier correto. Voltar à Forja retoma a receita. [Fontes](../src/domain/material-expeditions.ts) · [Ferreiro](../src/ui/smithing.ts)
- Passaram lint, TypeScript, build Sites e 257 testes. O Chromium validou o fluxo da campanha nas três classes e o mapa com arte carregada, acesso ao combate, fonte bloqueada de material e retorno à receita em 360, 390 e 1366 px.

## Bancada do Ferreiro · 0.46.0

- O atalho da Central abre um espaço de forja com cenário próprio, HUD, Créditos e abas de Fabricação, Melhorias e Materiais. A lista de receitas mostra a peça escolhida e a lista de melhorias mostra as peças da Bolsa. [Bancada](../src/ui/workbench.ts)
- A fabricação, o fortalecimento e a oficina reutilizam as regras de custo, chance, feedback e salvamento. Os atalhos da Bolsa levam diretamente à área correspondente da bancada. [Receitas](../src/ui/smithing.ts) · [Oficina](../src/ui/materials.ts)
- Passaram lint, TypeScript, build Sites e 254 testes. O Chromium validou o fluxo geral das três classes e a navegação da bancada em 360, 390 e 1366 px. A forja passou pelos casos de falha e proteção, sucesso, fabricação lendária e regional, capacidade da Bolsa e conversão de materiais. A bancada também foi verificada em 320 px.

## Formação tática no Quartel · 0.45.0

- A Formação exibe os sprites do líder, das tropas e do vínculo em duas fileiras. Clique, toque ou use o teclado para escolher a tropa e a vaga. As cartas do Quartel mantêm recrutamento, treinamento e atributos. [Formação](../src/ui/formation.ts)
- A Central e o combate usam a mesma ordem de vagas para a Maldição vinculada. O tabuleiro prevê o reposicionamento automático e usa a operação existente de movimentação na campanha local e na conta. [Posições](../src/domain/formation.ts) · [Combate](../src/domain/battle.ts)
- Passaram lint, TypeScript, build Sites e 254 testes. Chromium em 360, 390 e 1366 px verificou a seleção, o encaixe por toque e teclado e as posições na arena. A campanha autenticada confirmou rejeição de vagas ocupadas, persistência e reenvio seguro do pedido.

## Interface de jogo · 0.44.0

- A arena reúne HUD do personagem, Chefes e barra de habilidades. Recargas aparecem sobre os ícones e as ações de campo se destacam quando disponíveis. O registro completo fica a um botão de distância. A vitória mostra ícones de materiais e equipamentos obtidos. [Combate](../src/ui/combat.ts)
- A Central prioriza o mapa e a próxima operação, com atalhos para Bolsa, Formação, Maldições, Ferreiro e Expedições. A forja reutiliza as ações e receitas existentes. [Central](../src/ui/city.ts)
- A Bolsa mostra raridade, quantidade e diferença do Poder total. O mouse mantém a prévia e o clique duplo, e o toque abre a ficha rápida. Os 16 ícones originais foram exportados em WebP. [Bolsa](../src/ui/relicary.ts) · [Ícones](../src/ui/game-icons.ts)
- Passaram lint, TypeScript, build Sites e 253 testes. O Chromium validou as três classes, o ferreiro, a rota de Nara à Torre das Cinzas e o fluxo da nova interface em 360, 390 e 1366 px, incluindo a ação do Lince com o alvo e o comando visíveis.

## Passos na Geada na Cobertura da Geada · 0.43.0

- O Lince do Degelo avisa onde vai saltar. Reposicionar tira o aliado ameaçado da área de impacto e deixa o Lince exposto quando ele erra. O sprite e a sombra acompanham a nova posição. [Combate](../src/domain/battle.ts) · [Arena](../src/game/stage.ts)
- Vencer após evitar o salto concede um Prego de Ataque uma vez por campanha. A Central abre a rota para a Torre das Cinzas. [Recompensa](../src/domain/campaign.ts) · [Rota](../src/ui/tutorial.ts)
- A primeira onda da operação passou a ter dois inimigos. A Central indica a Lâmina do Limiar e o Manto de Vigília. Na simulação com o Broche do Alvorecer e essas duas peças, cada classe venceu e cumpriu o objetivo em 20 de 20 sementes. Com apenas o Broche, Vanguarda venceu 20, Atirador 1 e Canalizador 0.
- Passaram lint, TypeScript, build Sites e 253 testes. O Chromium confirmou a mudança de posição do sprite e a rota do resgate de Nara até a Torre das Cinzas em 390 e 1366 px. A API rejeitou o comando antecipado e preservou a recompensa no reenvio.

## Escamas do Véu na Cisterna das Mariposas · 0.42.0

- A Matriarca anuncia quem vai receber o Estouro de Escamas. A operação inclui um comando para transferir o impacto com dano reduzido ou se proteger em formação solo. [Configuração](../src/content/campaign.ts) · [Combate](../src/domain/battle.ts) · [Interface](../src/ui/combat.ts)
- Vencer com uma cobertura bem-sucedida rende um Prego de Precisão uma vez por campanha. O servidor calcula o resultado e reutiliza o recibo no reenvio. A Central indica a Cobertura da Geada após a vitória. [Recompensa](../src/domain/campaign.ts) · [Rota](../src/ui/tutorial.ts)
- Em 20 sementes por classe, com Broche do Alvorecer, Lâmina do Limiar e Manto de Vigília, Vanguarda, Atirador e Canalizador venceram e cumpriram o objetivo em todas as execuções. Foram usados ataques de maior potência disponível e uma cobertura por combate.
- Passaram lint, TypeScript, build Sites e 247 testes automatizados. O Chromium validou a sequência do resgate de Nara até a entrada na Cobertura da Geada em 390 e 1366 px. Os testes cobriram alvo inválido, marca sem alvo, escudo ativo e resgate único do bônus.

## À Beira da Cheia na Galeria Submersa · 0.41.0

- A Central encaminha a operação da Galeria após a Subestação. As ondas do Patriarca alternam a vanguarda e a retaguarda e são anunciadas na arena. Abrir a comporta desvia uma onda por luta e expõe o chefe. [Combate](../src/domain/battle.ts)
- A vitória depois de usar a comporta concede um Prego de Defesa uma vez por campanha. A Central registra a drenagem e aponta a Cisterna das Mariposas. [Recompensa](../src/domain/campaign.ts) · [Rota](../src/ui/tutorial.ts)
- A simulação com Lâmina do Limiar, Manto de Vigília e Broche do Alvorecer produziu 20 vitórias com objetivo por classe em 20 sementes. Com apenas o Broche, Vanguarda venceu 20, Atirador 3 e Canalizador 5. A Central destaca o preparo do equipamento antes da expedição.
- Passaram lint, TypeScript, build Sites e 242 testes. O Chromium verificou a sequência do resgate à comporta em 390 e 1366 px. A campanha autenticada confirmou a janela de uso, o bloqueio de nova ativação e o resgate único no reenvio do resultado.

## Rede Contida na Subestação do Véu · 0.40.0

- O Túnel leva à operação opcional da Subestação. A Calamidade ativa os relés na metade da Vida e abre duas rodadas para interromper a sobrecarga. O prazo é mostrado na arena. Relés restantes descarregam contra a formação. [Combate](../src/domain/battle.ts)
- Isolar os relés e vencer rende uma Pedra de Fortalecimento uma vez por campanha. A Central registra a retomada da rede e indica a Galeria Submersa. São destacadas a Lâmina do Limiar e o Manto de Vigília na preparação. [Recompensa](../src/domain/campaign.ts) · [Rota](../src/ui/tutorial.ts)
- Nas simulações com essas peças equipadas, cada classe venceu 20 de 20 combates. O isolamento foi concluído em 20 de 20 com Vanguarda e Atirador e em 12 de 20 com Canalizador. São execuções automatizadas com uma estratégia por classe.
- Passaram lint, TypeScript, build de Sites e 238 testes. O Chromium verificou resgate, rádio e Subestação em 390 e 1366 px. A API confirmou a recompensa única e os testes cobriram relés ativos após a queda da Calamidade, prazo e descarga.

## Frequência Perdida no Túnel do Silêncio · 0.39.0

- A operação opcional liga a pista de Nara ao Túnel do Silêncio. Depois de enfrentar os focos, o jogador recupera duas frequências enquanto enfrenta o núcleo. O Pulso Ritual bloqueia a sintonia por uma rodada e pode ser interrompido pelo Abismo. A cobertura do painel reduz a exposição durante a sintonia. [Combate](../src/domain/battle.ts)
- O servidor valida a sintonia e concede o Prego de Resistência uma vez por campanha após a vitória. A Central recebe a transmissão e aponta a Subestação do Véu. A operação convive com a expedição normal e o contrato semanal. [Registro da campanha](../src/domain/campaign.ts) · [Servidor](../src/server/progression-engine.ts)
- Passaram TypeScript, lint, build de Sites e 234 testes. O Chromium verificou o caminho de Nara até a Subestação em 390 e 1366 px. A API rejeitou a sintonia antecipada e preservou o prêmio ao repetir a solicitação final. Na simulação com o Broche, Vanguarda e Canalizador completaram 20 de 20 tentativas e o Atirador completou 17 de 20 após o ajuste de cobertura (antes, 9 de 20).

## Resgate no Posto e medição da primeira operação · 0.38.0

- O chamado após a Linha 7 abre a evacuação opcional no Posto da Quarentena. O Foco de Mácula mira a socorrista Nara até o fim da terceira rodada. Escudos, cura e a eliminação do foco oferecem respostas. Resgatar Nara e vencer o combate concede um Prego de Vida uma vez por campanha. A Central recebe o relato de Nara e aponta o próximo destino. [Combate](../src/domain/battle.ts) · [Recompensa](../src/domain/campaign.ts)
- O relatório privado em Minha campanha mostra o tempo ativo estimado até a primeira ação, a vitória na Estação Aurora, equipar o Broche e vencer o Bloqueio. Conta derrotas no Bloqueio até a primeira vitória e dispõe de resumo em texto sem nome do herói. Usa ações já confirmadas pelo servidor e a janela existente de 30 dias. [Relatório](../src/server/campaign-report.ts) · [Interface](../src/ui/account.ts)
- Passaram lint, TypeScript, build de Sites e 230 testes. A evacuação foi verificada em 390 e 1366 px. A campanha autenticada confirmou o bônus uma única vez. Uma simulação com o Broche equipado concluiu o resgate em 20 de 20 tentativas para cada classe priorizando o foco.
- A medição com jogadores novos e em Android físico depende de sessões de campo.

## Primeira operação de Warjutsu · 0.37.0

- A Estação Aurora ensina o ataque que gera recurso e recomenda Muralha, Marca da Caça ou Chuva Astral conforme a classe. As dicas podem ser ocultadas a qualquer momento. A vitória permite equipar o Broche diretamente e a Central leva ao Bloqueio. O Corte do Véu tem aviso antes da rodada. A vitória restabelece a Linha 7 e abre o chamado do Posto da Quarentena.
- A interface destaca Abismos disponíveis no Bloqueio, oferece velocidade 2× em expedições e masmorras repetidas e amplia comandos para toque. A Bolsa e as Expedições mostram a peça acompanhada com selos, fonte, dificuldade e vitórias restantes. A meta persiste com o perfil e reaproveita o cálculo de encomendas.
- O Santuário aceita links com o código da sala, confirma a contagem de selos do Ninho e oferece uma técnica por classe, uma vez por combate. O resgate começa na vitória e continua usando o servidor e os recibos existentes.
- O contrato Rádio silenciado usa o Túnel do Silêncio em Romper Selo. O núcleo anuncia um pulso interrompível por Abismo. A primeira vitória do ciclo UTC concede Fios Profanos para Indumentárias. O Reino dos Céus ganhou acesso direto ao Santuário.
- Passaram lint, TypeScript, build de Sites e 225 testes. No Chromium, foram conferidos o tutorial por toque, o Broche após recarregar, a campanha com três classes, a retomada da conta, a caminhada no Reino dos Céus e o convite da sala.
- A avaliação do tempo real até a primeira melhoria, a diversão das novas rotas e o desempenho em um Android físico ficam para sessões com jogadores.

## Warjutsu · 0.36.1

- Warjutsu passa a ser o nome do jogo no menu, no cabeçalho, na aba do navegador e no atalho do Balance Studio. A edição portátil gera `warjutsu.html`.
- A prévia privada e os identificadores de salvamento usam o mesmo endereço e armazenamento. O Chromium retomou um save criado na versão 0.36.0 e conferiu o novo título em 320, 390 e 1366 px. Passaram lint, 219 testes, builds Sites e portátil e o teste de retomada offline.

## Campanha da conta, Ninho cooperativo e medição · 0.36.0

- Base no PR #61 mesclado. O menu abre uma campanha da conta que usa as telas de combate, Central e Relicário existentes. O cliente retoma batalhas e usa a revisão de balanceamento do servidor. As sementes ficam no servidor. O modo local mantém sua campanha e a simulação de recargas. [Cliente](../src/persistence/account-campaign.ts) · [API](../src/server/progression-api.ts)
- O Santuário oferece o Ninho da Ruptura online. Duas ações simultâneas rompem a barreira da Sentinela. O D1 registra as vitórias do Ninho e do Eco para cada conta que agiu, independentemente da duração da sala. O resgate individual concede XP e materiais uma vez por chefe e dia UTC. Usa as tabelas existentes e o escalamento de XP atual. [Combate](../src/server/lobby-boss.ts) · [Migração](../drizzle/0004_coop_rewards.sql)
- Minha campanha mostra Créditos recebidos, gastos, perdas em vitórias e o tempo ativo estimado até adquirir a peça escolhida. A medição usa ações confirmadas e fica visível na própria conta. Os coeficientes atuais permanecem como referência até a comparação com sessões reais. [Medição](../src/server/campaign-report.ts)
- Passaram lint, TypeScript, a build para Sites e 219 testes. No Chromium, a campanha retomou uma batalha de um contexto desktop para outro móvel de 390 px. A suíte cobre isolamento das contas, resgate concorrente após fechar a sala e contagem de tempo ativo. [API](../tests/server-progression.test.mjs) · [Teste no navegador](../tests/account-browser.mjs)

## Confirmação de prontidão do Santuário · 0.35.1

- Base no PR #60 mesclado. A confirmação aparece em destaque abaixo dos controles da sala, no nome do avatar e no selo de prontidão da lista. O contador ganha contraste quando todos os conectados confirmam. A interface acompanha a confirmação do servidor e remove os destaques ao cancelar ou reiniciar a preparação. [Interface](../src/ui/lobby.ts) · [Teste multiplayer](../tests/lobby-online-browser.mjs)
- Passaram lint, 216 testes, build para Sites e o fluxo multiplayer no Chromium. A verificação cobre confirmação e cancelamento em desktop e 390 px, indicadores nos outros clientes e redefinição ao trocar de atividade.

## Eco do Custódio · Combate cooperativo do Santuário · 0.35.0

- Base no PR #59 mesclado. A sala ganhou um encontro por turnos para 2–4 jogadores, com Normal e Difícil, usando o mesmo portal, preparação, chat e sessão. O HUD mostra a vida compartilhada, a fase, a ameaça da rodada e a vida dos participantes. [Interface](../src/ui/lobby-boss.ts) · [Catálogo](../src/game/lobby-activity.ts)
- O servidor resolve simultaneamente Atacar, Defender e Amparar após receber as decisões do grupo ou vencer o prazo de 15 segundos. A defesa automática cobre ações ausentes. Uma revisão por sala e um identificador de rodada impedem ações duplicadas. O combate usa atributos próprios de classe e registra o resultado na sessão de treino. [Resolução](../src/server/lobby-boss.ts) · [Atividade](../src/server/lobby-activity.ts)
- Passaram lint, 216 testes e build para Sites. Os testes do servidor cobrem escalamento, ações concorrentes, defesa automática, cura, derrota e reconexão com a vida preservada. No Chromium, quatro sessões concluíram o mesmo combate, inclusive em 390 px. [Testes de API](../tests/lobby-api.test.mjs) · [Fluxo multiplayer](../tests/lobby-online-browser.mjs)

## Comunicação, portal e polimento do Santuário · Fases D, E e F · 0.34.0

- Base no PR #58 mesclado. A Fase D acrescentou chat por sala, avisos e uma Saudação de Alvor equipada por padrão. Como o projeto ainda não tinha catálogo de emotes, a saudação reutiliza o avatar do mapa e um efeito leve. Enter foca o chat, Y executa a saudação e caminhar encerra seu efeito. [Interface](../src/ui/lobby.ts) · [Rede](../src/game/lobby.ts)
- A Fase E acrescentou Ritual de Contenção e Convergência das Fendas em Normal ou Difícil. O servidor controla a versão da seleção, o mínimo de participantes, as confirmações, a abertura única do portal, o alcance de canalização e o resultado compartilhado. A Convergência exige duas pessoas contribuindo para os selos. [Atividades](../src/game/lobby-activity.ts) · [Regras no servidor](../src/server/lobby-activity.ts)
- Na Fase F, a iluminação do portal respeita a opção de movimento reduzido. O cliente envia o identificador da última mensagem recebida para baixar apenas a diferença. A migração adiciona uma coluna de estado temporário à tabela das salas, com valor padrão para salas anteriores. [Estilos](../src/ui/lobby.css) · [Migração](../drizzle/0003_lobby_state.sql)
- Passaram lint, 213 testes e build para Sites. O Chromium verificou quatro participantes, chat isolado, cancelamento de saudação ao caminhar, redefinição da prontidão, abertura do portal e conclusão cooperativa. Os testes do servidor cobrem inícios concorrentes, participação mínima, distância do selo e prazo. [API](../tests/lobby-api.test.mjs) · [Fluxo multiplayer](../tests/lobby-online-browser.mjs)

## Preparação do Santuário · Fase C · 0.33.0

- Base no PR #57 mesclado. O painel do grupo exibe código copiável, quatro vagas, retrato, classe, nível, Poder Total da ficha e estados dos participantes. O indicador superior conta os confirmados entre os conectados. [Painel](../src/ui/lobby.ts)
- Cada participante controla apenas a própria preparação. O servidor valida transferência e remoção de participantes, escolhe um sucessor quando o líder sai ou desconecta e conserva o cargo atual após a reconexão do líder anterior. As mudanças reaproveitam a revisão da sala e o formato em lista da versão 0.32.0. [Servidor](../src/server/lobby-api.ts) · [Cliente](../src/game/lobby.ts)
- Passaram lint, 209 testes e build para Sites. A suíte multiplayer no Chromium verificou o painel em desktop e 390 px, as confirmações durante a caminhada, a troca de líder, remoção, saída e reconexão. [API](../tests/lobby-api.test.mjs) · [Fluxo multiplayer](../tests/lobby-online-browser.mjs)
- O Portal Ritual permanece selado até a fase de atividades. A Fase D trata de comunicação social e emotes.

## Salas do Santuário · Fase B · 0.32.0

- Base no PR #56 mesclado. Salas isoladas recebem até quatro jogadores e usam um código de oito caracteres. A visita local da Fase A continua acessível. A praça e o santuário reaproveitam os mesmos sprites e a interpolação de caminhada. [Interface](../src/ui/lobby.ts) · [Rede](../src/game/lobby.ts) · [Avatares](../src/ui/map-avatar.ts)
- O servidor valida as vagas, a presença e o deslocamento. O armazenamento usa revisão da sala e comparação na gravação para resolver entradas e saídas concorrentes. O Sites autentica pela conta conectada e armazena apenas a sessão da sala em uma nova tabela D1. O servidor Node usa o mesmo contrato em SQLite temporário. [API](../src/server/lobby-api.ts) · [Migração](../drizzle/0002_lobby_rooms.sql)
- Passaram lint, 205 testes e a build de Sites. O Chromium verificou quatro sessões na mesma sala, o bloqueio de uma quinta entrada, a separação de salas, caminhada com direção sincronizada, saída e reconexão. Passaram o fluxo local do Santuário e a praça. [Testes de servidor](../tests/lobby-api.test.mjs) · [Testes no navegador](../tests/lobby-online-browser.mjs)
- Preparação, liderança e início de atividades seguem nas fases seguintes do lobby.

## Caminhada por teclado no Santuário · 0.31.1

- Base no PR #55 mesclado. Segurar WASD ou as setas move o herói continuamente. A velocidade deriva do tempo entre quadros e é a mesma em diagonais. Soltar as teclas, perder o foco ou trocar para um destino clicado encerra o controle por teclado. Os limites do piso e a animação de caminhada usam os sistemas existentes. [Movimento](../src/game/map-walk.ts) · [Controles na interface](../src/main.ts)
- O teste de navegador reproduziu a pausa da versão 0.31.0 com D segurado. Os testes de movimento comparam 30, 60 e 120 quadros por segundo e verificam diagonal, inversão, limite do piso e interrupção. [Testes de movimento](../tests/map-walk.test.ts) · [Teste no navegador](../tests/lobby-browser.mjs)
- Passaram lint, 201 testes e a build de Sites. No Chromium passaram os fluxos do Santuário em desktop e 390 px, do Pátio de Alvor com dois navegadores e do Reino dos Céus.

## Santuário de Selamento · Fase A · 0.31.0

- Base no PR #54 mesclado. A Central abre o Santuário de Selamento, com câmera fixa, cenário próprio em WebP, quatro selos de chegada e Portal Ritual selado. Os limites acompanham as bordas do piso pintado. A visita local usa o herói atual e reaproveita o controle, os sprites de caminhada e a ancoragem dos mapas existentes. [Interface](../src/ui/lobby.ts) · [Área andável](../src/game/plaza-ground.ts)
- Passaram lint, 198 testes automatizados, build para Sites e build portátil. O Chromium verificou a entrada pela Central, a arte, os quatro selos, a caminhada, o portal selado e o retorno em desktop e 390 px. Passaram também as regressões do Pátio de Alvor e do Reino dos Céus. [Teste do santuário](../tests/lobby-browser.mjs) · [Pátio](../tests/world-browser.mjs) · [Reino dos Céus](../tests/sky-browser.mjs)
- A próxima etapa do lobby cobre salas isoladas, presença multiplayer e reconexão no Sites.

## Calibragem de recompensas, Forja e economia · 0.30.0

- Base no PR #53 mesclado. A revisão padrão 18.1.0 reduz de 389 para 325 selos o custo de encomenda Abissal T2 e de seis para três os Fragmentos de Alma da Lâmina Abissal lendária. A receita continua exigindo três Núcleos de Chefe. A revisão histórica 18.0.0 continua disponível para combates em andamento e saves anteriores. [Configuração](../src/content/balance/defaults.ts) · [Histórico online](../src/server/balance-revisions.ts) · [Save](../src/persistence/save.ts)
- As Expedições exibem a chance efetiva da relíquia selecionada e as vitórias restantes para uma encomenda. A prévia da masmorra e o resultado do combate distinguem o limite diário da capacidade da Tesouraria. As funções usadas para exibir probabilidades e Créditos compartilham as mesmas regras da concessão de recompensas. [Loot](../src/domain/loot.ts) · [Economia](../src/domain/economy.ts) · [Expedições](../src/ui/dungeons.ts) · [Combate](../src/ui/combat.ts)
- Em 4.096 simulações, a mediana de vitórias para uma lendária específica do Abissal T2 caiu de 77 para 64. Para o projeto lendário T4, 1.024 simulações de receita compararam as revisões. A mediana caiu de nove para oito vitórias e o percentil 90 de 14 para 13. Nas 54 jornadas de 28 dias, a Tesouraria cheia explicou cerca de 98% dos Créditos bloqueados na rotina dedicada. Foram mantidos os limites atuais e as probabilidades de saque. Os resultados dependem do perfil de gasto simulado e devem ser confrontados com sessões de jogo. [Simulador](../scripts/simulate-balance.mjs)
- Passaram 198 testes, incluindo 100.000 sorteios para validar a chance da peça selecionada, e lint. Os relatórios das duas revisões podem ser reproduzidos com `npm run simulate:balance -- --previous` e `npm run simulate:balance`. [Drops](../tests/dungeons.test.ts) · [Economia](../tests/economy.test.ts) · [Forja](../tests/smithing.test.ts) · [Servidor](../tests/server-progression.test.mjs)

## Capacidade do Relicário · Fase 3 · 0.29.0

- Base no PR #52 mesclado. Bolsa, Forja e encomendas passaram a consultar a mesma capacidade de relíquias. A aba Reserva mantém a ordem de chegada, inclusive ao organizar a Bolsa. Suprimentos exibem a quantidade total por tipo. [Domínio](../src/domain/relicary.ts) · [Relicário](../src/ui/relicary.ts)
- Peças excedentes continuam disponíveis para inspeção. Os botões e a prévia indicam quando é preciso abrir espaço antes de equipar. Desmontar, vender ou expandir libera a próxima peça sem alterar seu ID. Os saves e os valores do BalanceConfig 18.0.0 permanecem compatíveis.
- Passaram 195 testes, lint, build para Sites e a regressão no Chromium. A simulação completa repetiu os números do balanceamento anterior. A reavaliação do roteiro concentra os próximos ajustes em problemas medidos da progressão e da economia. [Testes](../tests/relicary.test.ts) · [Roteiro](RPG_ARCHITECTURE_AUDIT.md#reavaliação-do-roteiro-na-0290)

## Central de balanceamento · Fase 2 · 0.28.0

- Base no PR #51 mesclado. O navegador e a progressão online consultam a revisão ativa validada pelo Studio. Uma batalha online recupera pelo histórico as regras aplicadas ao começar. A transação usa essa revisão até concluir o combate e calcular a recompensa. [Revisões](../src/server/balance-revisions.ts) · [Progressão](../src/server/progression-api.ts)
- Os cálculos de XP, atributos, Forja, materiais, loot e recompensas usam a revisão selecionada. Derivações em cache são indexadas pela configuração. O contexto de cálculo é síncrono e sai de escopo antes de qualquer gravação assíncrona. [Contrato de execução](../src/content/balance/runtime.ts)
- Os valores padrão e os formatos de save permanecem os mesmos. O XP é convertido entre curvas compatíveis pelo nível e pela fração da faixa. Referências históricas indisponíveis conservam a opção de abandonar a batalha online. A próxima fase proposta cobre a política da Bolsa, a reserva e a compatibilidade das famílias de equipamentos. [Plano](RPG_PROGRESSION_PLAN.md#fase-2--revisões-da-central-de-balanceamento)
- Passaram 193 testes, lint, build para Sites e as suítes Chromium de campanha, Forja e Studio. Os testes cobrem duas batalhas online em revisões diferentes, publicação, restauração, idempotência e cache offline. A simulação completa reproduziu o mesmo relatório da auditoria, com SHA-256 `ee3d406ac4b9e4fa97ed6f39ea785c58ff9f49c40d0c0c889b72513fd490533a`. [Paridade](../tests/server-progression.test.mjs) · [Fórmulas](../tests/balance-revisions.test.ts)

## Auditoria da arquitetura · Fase 1

- Auditoria na base 0.27.0 com o PR #50 mesclado. O diagnóstico documenta as fórmulas, os contratos de persistência e os conflitos de revisão, capacidade, ritmo e hospedagem. O plano propõe nove fases com critérios de conclusão. [Relatório e plano](RPG_ARCHITECTURE_AUDIT.md)
- Passaram 191 testes, lint, build para Sites e as suítes Chromium de campanha, Forja, Studio e mundo. A rotina estatística reproduziu as tabelas da Etapa 21. Aprovação pendente para o contrato de revisão da Fase 2. A entrega desta fase é documental.

## Integração visual · 0.27.0

- Base no PR #49 mesclado. O Ferreiro ganhou comparação de atributos, prévia de poder da ficha, chance efetiva e materiais com saldo, falta e fontes. A prévia inclui a troca de peça e seus efeitos sobre conjuntos e limites. [Forja](../src/ui/smithing.ts) · [Cálculo da prévia](../src/ui/forge-preview.ts)
- A confirmação de fabricação ou fortalecimento apresenta um selo com a cor da raridade e intensidade adequada ao resultado. A falha mostra o grau preservado e a próxima chance. O HUD acompanha Vida, XP, nível e poder, com realces em mudanças de nível e força. Os efeitos respeitam movimento reduzido.
- Passaram 191 testes, lint e build. O Chromium verificou a campanha, incluindo modo offline, e o fluxo da Forja em desktop e 390 px, com falha, proteção, fabricação lendária e regional, persistência e conferência do poder após equipar. A tabela também foi verificada em 320 px. [Teste da Forja](../tests/forge-browser.mjs)

## Testes e simulações · 0.26.0

- Base no PR #48 mesclado. A matriz automatizada confere limiares de XP, crescimento entre classes, tetos percentuais, custo de fabricação, progressão da Forja e limites da moeda. Os testes existentes cobrem dano, escudos, poderes, transferências, recompensas e duplicação de operações.
- A simulação usa as funções de domínio em 2,3 milhões de sorteios de equipamento, 1,5 milhão de séries de fortalecimento, 54 jornadas de 28 dias e 25.268 combates simulados. Os resultados registram a obtenção de peças específicas por saque ou encomenda, o custo efetivo da Forja e o orçamento por rotina. [Relatório](RPG_BALANCE_SIMULATIONS.md)
- O início e o primeiro épico ou lendário em dificuldades altas chegaram antes das faixas previstas. A rotina casual levou cerca de 7h20 e oito das 18 jornadas chegaram ao T3. Todas as jornadas terminaram com a Tesouraria inicial cheia. A revisão de balanceamento vigente continua na 18.0.0. A próxima calibragem pode comparar esses resultados com sessões reais.
- Passaram 190 testes, lint, build para Sites e o fluxo de campanha no Chromium, incluindo 390 px e modo offline.

## Segurança e integridade · 0.25.0

- Base no PR #47 mesclado. A campanha online ganha uma API autenticada separada do save local. Os comandos encaminham referências e escolhas. O servidor valida ações, custo, sorteio, estado e condição de vitória com as funções de domínio existentes.
- A migração cria tabelas para campanha e recibos. D1 e SQLite confirmam os dois registros em um lote atômico. O reenvio retorna o recibo original. A revisão esperada impede a confirmação de duas mutações concorrentes.
- Os testes verificam isolamento de conta, campos inválidos, combate e recompensa, fabricação concorrente, fortalecimento duplicado, conversão de materiais, falha de gravação e preservação do histórico do Studio. A campanha online usa as regras da build. A interface jogável continua com save local e presença social no Pátio.

## Balance Studio · 0.24.0

- O BalanceConfig 18.0.0 centraliza multiplicadores individuais de chefes. O Studio edita e valida as seções de progressão, equipamento, reforço, saques, Forja, poder e recompensas. A simulação usa os mesmos módulos de domínio em um Worker isolado.
- A API protege o histórico e as mutações com identidade administrativa. A publicação é transacional e usa a revisão esperada. A restauração cria uma nova versão. O deploy usa Worker e D1, com SQLite para `npm start -- --admin`.
- A abertura carrega a última revisão disponível. O IndexedDB preserva a configuração de batalhas pendentes e ajusta o XP acumulado ao carregar uma nova curva. O cliente offline pode usar a última revisão válida em cache.
- O Chromium verificou a edição e os oito resultados de simulação em 390 px, a ativação, o efeito da mudança em uma nova sessão, a restauração e a preservação de duas batalhas abertas em versões diferentes. As projeções de tempo e de combate dependem do cenário e da estratégia automatizada.

## Metas de progressão · 0.23.0

- Base no PR #45 mesclado. O BalanceConfig 17.0.0 registra as metas de tempo ativo, usa o XP necessário ao herói dentro do tier e dá bônus na primeira vitória de cada modo. A Estação leva ao primeiro fortalecimento do Broche.
- Em uma simulação de recompensas com uma vitória de cada modo e repetições no Abissal, chegar ao T2 após a campanha passou de 40 para 15 vitórias na Estação. Do T2 ao T3, caiu de 111 para 29. A simulação considera vitórias e preserva a penalidade de XP por nível inferior.
- As encomendas usam os selos existentes. A peça inicial custa 18 selos, e uma arma T2 custa 66 no Difícil, 174 no Pesadelo e 389 no Abissal. Um modelo com médias das três classes, 30 segundos ativos por rodada, 45 segundos de preparação por luta e 25 minutos para a campanha projeta a arma rara T2 em cerca de 2h40, a épica em 4h45 e a lendária em 8h40 a partir da criação. São hipóteses com vitória nas tentativas e sem contabilizar drops antecipados. O tempo de sessões reais fica pendente.
- Passaram 174 testes, lint e build. Em 1440 px e 390 px, uma vitória completou o saldo da encomenda e liberou o Manto selecionado. O débito, o relançamento do jogo e o equipamento da peça foram verificados. A sessão de 390 px usou toque e modo offline.

## Economia de Créditos · 0.22.0

- Base no PR #44 mesclado. O BalanceConfig 16.0.0 separa os tetos diários de 220 Créditos por combates repetidos e 100 por vendas. Primeiras vitórias têm orçamento próprio e o Calendário concede até 12 Créditos diários. A Tesouraria limita o saldo e os recibos registram o que entrou de fato.
- O mercador do Relicário devolve as gemas e grava a retirada da peça com o saldo e a cota. Todos os métodos de fabricação foram verificados para que a revenda fique abaixo do desembolso em Créditos. Conversão, refino e encantamento passaram a cobrar taxas. A recarga de simulação tem limite de 960 Cash por ciclo.
- O teto de repetição equivale a dez vitórias no Posto ou duas vitórias e parte do pagamento de uma terceira no T10 Abissal. Fortalecer uma peça de +0 a +15 custa em média 246 Créditos com as chances atuais e a proteção contra azar, além de materiais. A distribuição de receitas e gastos em partidas reais fica pendente de observação.
- Passaram 170 testes, lint e build. Em 1440 px e 390 px foram conferidos venda, devolução de gema, cota compartilhada, conversão, recarga do save e pagamento parcial de uma vitória. A sessão de 390 px usou toque e modo offline. O teste com duas abas gravou a venda uma vez.

## Masmorras por tier · 0.21.0

- Base no PR #43 mesclado. O BalanceConfig 15.0.0 define dez rotas por tier, quatro dificuldades fixas e recompensas por rota e modo. As masmorras reutilizam arenas e modelos de combate das Expedições, com composições, chefes e selos próprios.
- No Difícil há um reforço na última fase do chefe. No Pesadelo, o Pulso Ritual oferece uma rodada para reagir. No Abissal, o chefe também abre com uma barreira rompida por Abismo Pessoal. O HUD sinaliza as mecânicas.
- A primeira conclusão rende de 3 a 7 selos extras por dificuldade. Repetições concedem de 2 a 5 selos por vitória. A chance-base de equipamento sobe de 30% para 60% do Normal ao Abissal. O nível determina as raridades elegíveis. Histórico, proteção contra azar e recibo são gravados junto com o espólio.
- Em 1.920 batalhas simuladas com as três classes nos tiers 1, 2, 4, 7 e 10, o T1 Normal levou 3 rodadas e o Abissal levou 6,3–8,6 em média por classe. No T10, os mesmos modos levaram 11,5–12,7 e 15,7–18,3 rodadas. A calibração com partidas reais fica pendente.
- Passaram 165 testes, lint, build e a campanha no Chromium. Em 1440 px foram verificados primeira vitória, desbloqueio, troca e repetição. Em 390 px com toque e sem rede foram verificados o rompimento da barreira, a vitória e os 12 selos da primeira conclusão no Abissal.

## Escalamento de inimigos e chefes · 0.20.0

- Base no PR #42 mesclado. O BalanceConfig 14.0.0 adiciona a escala fixa de encontros e a configuração de categorias, dificuldade, região, tier e equipe. O Bloqueio e a Estação mantêm seus atributos de referência. O combate, as recompensas e a interface compartilham os níveis escolhidos.
- Foram simuladas 32 sementes por classe e cenário. No Posto, Atirador e Canalizador passaram de 3 para 2 rodadas em média ao evoluir do nível 2 ao 20 com a mesma formação e equipamento. Metas e resultados são expressos em rodadas, pois a velocidade de reprodução da arena é ajustável.
- Com formação de referência, a Torre T2 levou 4,5–5,0 rodadas e 90–100 de dano da equipe por rodada. T4 levou 9,6–10,0 rodadas e 125–130 de dano. Após reduzir a pressão nos níveis avançados, T10 levou 12,0–12,9 rodadas, 289–312 de dano e 61–73% de Vida restante em média por classe. Todas as classes venceram as 32 amostras nesses três tiers com o equipamento testado.
- Em Ninhos normais de 2 a 4 participantes, as equipes venceram em 4,0–5,0 rodadas em média. Os companheiros do modo local foram usados para a amostra. A calibração com partidas reais fica pendente.
- Passaram 160 testes, lint e build. A ficha da Torre, o minichefe, as quatro camadas e a transição de fase do Vigia foram verificados no Chromium em 1440 px e 390 px. A sessão de 390 px usou toque e modo offline.

## Poder Total · 0.19.0

- Base no PR #41 mesclado. O BalanceConfig 13.0.0 adota os pesos de referência, compartilha os cálculos de crítico, habilidades e maestria com o combate e separa pontuação permanente de efeitos temporários.
- No nível 30, em 256 sementes por classe no Simulador, +1 Ataque físico ou mágico alterou o golpe básico em 0,94 a 1,02 de dano médio. +1 Defesa reduziu 0,48 a 0,59 de dano e +1 ponto percentual de redução preveniu 1 ponto nesse cenário. A redução recebeu 18 pontos de poder por ponto percentual, próxima ao efeito de 1,8 pontos de Defesa na amostra. A velocidade de formação foi ponderada separadamente, com 45 por ponto percentual, por afetar a ordem dos aliados.
- Sem peças, nas três classes, o Poder Total variou de 3.617 a 3.683 no nível 1 e de 5.011 a 5.096 no nível 30. A calibração usa cenários locais e fica aberta a ajustes com partidas reais.
- Passaram 155 testes, lint e build. O HUD e o Relicário foram conferidos em 1440 px e 390 px com equipamento, gema, fortalecimento, recarga do save e um escudo de +32 exibido separadamente do total. A sessão de 390 px usou toque e modo offline.

## Conjuntos de equipamentos · 0.18.0

- Base no PR #40 mesclado. O BalanceConfig 12.0.0 define sete sigilos, bônus cumulativos de 2/4/6/8 e efeitos com limites explícitos. O Relicário mostra os patamares ativos e as peças restantes.
- Dois novos slots e suas receitas tornam possível chegar a oito peças desde o T1. As famílias avançadas receberam receitas para completar o equipamento. Sigilos podem ser trocados na base e combinados entre slots.
- Passaram 150 testes, lint e build. No Chromium, a forja de luvas e botas, a troca de sigilo, a leitura do save e a ativação da passiva em combate foram verificadas em 1440 px e 390 px. A sessão de 390 px usou toque e modo offline.
- A calibragem inicial separa estilos por situações de combate. A comparação de popularidade e desempenho com partidas reais fica pendente.

## Evolução e transferência de equipamentos · 0.17.0

- Base no PR #39 mesclado. O BalanceConfig 11.0.0 define evolução para o próximo tier nas famílias de Lâminas e Mantos e regras independentes de preservação de melhorias.
- A evolução mantém a chave da peça. O Enxerto desconta o Selo e move as melhorias habilitadas em uma transação. O Ferreiro mostra requisitos, materiais, atributos e resultado nas peças antes de confirmar.
- Passaram 144 testes, lint e build. A evolução de T4 a T7, a transferência e a recarga do save foram verificadas no Chromium em 1440 px e 390 px. A validação de 390 px usou toque e modo offline.
- Os custos iniciais de evolução usam Resíduos da Torre das Cinzas e o Selo já disponível no Relicário. A transferência conserva o custo anterior de um Selo. A calibragem com tempo de obtenção de jogadores fica pendente.

## Fortalecimento de equipamentos · 0.16.0

- Base no PR #38 mesclado. O BalanceConfig 10.0.0 define custos, probabilidades por nível e proteção de azar. O +15 começa com 25% de chance. A proteção acrescenta dez pontos percentuais por falha, com garantia na sexta tentativa da mesma peça.
- O Ferreiro prevê atributos, chance e custo por tentativa, e divulga a média de cada nível. Falhas gravam o custo e a proteção na mesma transação do save. Peças já fortalecidas preservam os atributos históricos e recebem 8% compostos sobre os atributos planos a cada novo sucesso.
- Passaram 139 testes, lint, build e a campanha no Chromium. A tentativa de +15 foi validada em 1440 px e 390 px com falha, recarga do save, garantia, custo e saldo. O teste de 390 px usou toque e modo offline.
- Pendente de calibragem com dados de jogadores o fluxo de Cinzas, Icor e Créditos até +15. O custo inicial reaproveita os materiais do Ferreiro e adiciona Créditos na mesma quantidade das Cinzas.

## Escalamento das receitas · 0.15.0

- Base no PR #37 mesclado. A configuração usa a curva de tier com base 1,30, pesos de fabricação por raridade e categoria, classes de material e limites calculados a partir das tabelas reais de saque.
- Em 512 sequências simuladas por cenário, arma e armadura T10 exigiram 11 vitórias pelas receitas padrão. A alternativa regional teve mediana de 9 e percentil 90 de 13 vitórias. A receita lendária T4 manteve mediana de 9 vitórias e 3 Núcleos de Chefe.
- Os 134 testes, TypeScript, lint, build e campanha no Chromium passaram. Em 1440 px e 390 px foram verificados saque T10, insuficiência, fabricação, débito e reabertura do save, incluindo celular offline.

## Ferreiro de Selamento · 0.14.0

- Base no PR #36 mesclado. As fichas de receita mostram desbloqueios, materiais em estoque e faltantes, origens, raridade, tier, nível, créditos e atributos previstos. As receitas prontas fabricam a peça de forma determinística.
- O projeto lendário T4 é liberado por vitória na Torre das Cinzas. A amostra de balanceamento encontrou mediana de 9 vitórias para os ingredientes, com percentis 10 e 90 de 6 e 14.
- O Ferreiro integra operações existentes e oferece refino de um atributo, encantamento, ascensão única e desmonte individual com recuperação de gemas. Os 129 testes, TypeScript, lint, build e campanha no Chromium passaram. Em 1440 px e 390 px foram testados projeto, fabricação, melhorias, gemas, desmonte, fundição e recarga do save, incluindo celular offline.

## Famílias de materiais · 0.13.0

- Base no PR #35 mesclado. O BalanceConfig 7.0.0 gera 110 materiais com onze ícones WebP, regras de saque e valor de venda por família. O T1 fica nas expedições regionais e os tiers avançados nos desafios da Torre.
- O Relicário ganhou a Oficina, que permite refino, conversão, preparo de Frascos, reaproveitamento de resíduos e venda. As receitas alternativas da Forja usam matérias-primas do mesmo tier e mantêm a progressão atual.
- Os 122 testes, TypeScript, lint, build e campanha no Chromium passaram. Os onze ícones fazem parte do cache offline. Em 1440 px e 390 px foram verificados saque, refino, conversão, consumível, venda, forja e recarga do save, incluindo celular offline.

## Tabelas de espólio · 0.12.0

- Base no PR #34 mesclado. BalanceConfig 6.0.0 introduz pesos condicionais de raridade, tabelas por fonte e regras de nível, quantidade e proteção. O saque garantido de primeiro encontro e a moeda nominal das expedições foram preservados.
- As Expedições mostram chances elegíveis, proteção e histórico. A Forja usa pedras como substituto de icor e permite recompor o Manto de Vigília com o Diagrama e fragmentos. A confirmação de vitória e o resgate diário gravam recibos e inventário na mesma transação.
- Os 116 testes passaram, incluindo amostra de 120 mil tentativas, sorteio individual, seis vitórias, gravação concorrente em duas abas, refino e fabricação. Lint, build e campanha no Chromium passaram. Em 1440 px e 390 px, as chances, a garantia e o recibo após recarregar foram validados, com o celular offline.

## Tiers de equipamentos · 0.11.0

- Base de trabalho no PR #33 já mesclado. As dez famílias vão de Recruta (1–9) a Divino (90–100). O BalanceConfig 5.0.0 valida faixas contínuas e separa orçamento de tier de grau de aprimoramento.
- O Relicário exibe a família na bolsa, prévia e ficha. A Forja fabrica os modelos originais e as duas peças de cada família avançada, com cobrança atômica de estoque e créditos.
- T2 a T10 usam desafios graduados da Torre das Cinzas. A vitória garante o resíduo da família e libera a chance de obter arma ou armadura nas repetições. O desafio padrão mantém seu saque de Recruta.
- Os 108 testes cobrem configuração, faixa do chefe, concessão única, fabricação, ressonância, persistência e comparação entre equipamento refinado e o próximo tier. TypeScript, lint e build aprovados. O Chromium validou a campanha e o fluxo do desafio Guardião até a fabricação e o equipamento em 1440 px e 390 px, com o celular offline.

## Sete raridades · 0.10.0

- As raridades ganharam multiplicadores de 1,00× a 3,00× e cores na bolsa, prévia, ficha e espólio. O cálculo da qualidade também considera nível, tier, refino, gemas e atributos percentuais.
- Raro ou superior ganha encaixes extras. Épico ou superior permite selecionar uma sintonia. Lendário ou superior habilita ressonância com duas peças diferentes do mesmo conjunto. Salvamentos existentes mantêm os itens e os encaixes preenchidos.
- A base da build reúne o escalamento do PR #31, trilhas, sons de flecha e sprites aliados do PR #29 e a regra de sincronização do PR #32.
- Os 102 testes, o lint, a build e a campanha no Chromium passaram. A prévia da raridade, a sintonia e a ressonância foram verificadas no computador e no celular offline. O servidor local passou a responder a pedidos parciais de MP3, verificados pelo teste de flechas e áudio.

## Escalamento de equipamentos · 0.9.0

- As novas recompensas usam o cálculo determinístico de `BalanceConfig` 3.0.0 por nível, raridade, tier e refino. Os itens existentes mantêm o cálculo legado sem conversão. A ficha exibe nível, classes, conjunto, origem, vinculação, receita e valor de venda.
- O multiplicador plano tem teto de 4×. Gemas somam depois. Crítico, mitigação e iniciativa usam curvas lineares separadas com tetos por peça e conjunto equipado.
- Em 960 replays da campanha inicial, ações, rodadas, desfechos e recompensas coincidiram com 0.8.0. As 192 tentativas com a Credencial refinada no Posto passaram a usar o novo cálculo de Vida. No Observatório, as três classes venceram as simulações até o nível 99 usando peças obtidas nas respectivas zonas, no tier 3, refino +10 e com gemas.

## Curva progressiva de XP e bolsa · 0.8.0

- O nível usa `floor(100 × nível atual^1,8)` por avanço, com teto inicial 100, bônus e penalidades de nível e recompensa efetiva exibida na vitória. O save v10 preserva nível e progresso proporcional dos saves lineares dentro do novo teto.
- XP é creditado por vitórias sobre inimigos comuns, elites e chefes e por missões, campanha, expedições, evento diário e desafios. O Desafio do Observatório escala as lutas avançadas. Os 960 registros da campanha inicial preservaram as ações, os resultados e os demais prêmios. O XP mudou nas 384 vitórias de expedição da amostra.
- A bolsa ganhou prévia em hover e foco, e clique duplo para equipar no slot compatível. A preparação pelo painel de detalhes continua disponível no toque.

## Ícones do inventário completo · 0.7.4

- Três relíquias e 18 tipos de estoque receberam arte própria. O Relicário reaproveita o mesmo ícone na grade, nos detalhes e, para relíquias equipadas, nos slots do herói.
- Os 26 itens do catálogo foram verificados no Chromium, incluindo as categorias e o carregamento offline em 390 px. Os 21 arquivos novos são WebPs transparentes de 128 × 128 e somam cerca de 112 KiB.

## Ícones do Relicário · 0.7.3

- Broche do Alvorecer, Elo do Ocaso e Credencial da Linha 7 ganharam ícones próprios em WebP transparente de 128 × 128. Os três aparecem na grade, nos slots equipados e nos detalhes do Relicário.
- A exibição das três peças foi conferida no Chromium em 1440 px e 390 px. A build inclui os ícones no cache offline.

## Correção · Poder total do HUD · 0.7.2

- O HUD passou a usar a mesma fórmula do Índice de Calamidade do Relicário, agora em `src/domain/combat-power.ts`. Equipar ou refinar peças recalcula o número a partir dos atributos permanentes do herói.
- O jogo preserva os cálculos de dano, os pesos do Índice de Calamidade e o formato de save. A calibração de novos pesos segue no plano de progressão.
- Os 89 testes, o lint e a build passaram. No Chromium, equipar o Broche aumentou o Poder total em 13 mesmo após recarregar, e encaixar o Prego de Defesa acrescentou 6 ao HUD e ao Relicário. Os 960 registros da linha de base coincidiram com a Fase 2.

## Fase 2 · Nível e XP · 0.7.1

- `src/domain/experience.ts` concentra nível, XP inicial do nível e faixa atual. Perfil, Canalizador, painel de testes e HUD usam essas consultas.
- A curva permanece em 100 XP por nível. As recompensas, o crescimento por nível e o formato do save v9 foram preservados. O painel mantém XP parcial quando o nível escolhido é o mesmo.
- A branch parte do PR #24 e inclui o HUD do PR #21 como dependência. O rodapé e o pacote passam a mostrar a versão 0.7.1.
- Os 88 testes passaram, assim como lint e build. Os 960 registros completos da linha de base mantiveram o SHA-256 da Fase 1. [Testes de XP](../tests/experience.test.ts)
- A campanha foi verificada no Chromium com as três classes, incluindo o HUD com 60 XP, a passagem para o nível 2 com 40/100 XP, a retomada após recarregar e o celular offline. [Teste no navegador](../tests/browser.mjs)
- Uma curva por capítulo e qualquer migração de progresso ficam para revisão separada. [Plano de progressão](RPG_PROGRESSION_PLAN.md)

## Fase 1 · Central de Balanceamento

**Base** · motor 0.6.6 em `db42fe1`, com a linha de base do PR #23. O plano aprovado do PR #22 entrou na branch para receber o registro da fase.

### Arquitetura e valores

- O núcleo exporta `BalanceConfig`, a revisão imutável `balance` e `parseBalanceConfig(unknown)`. O parser valida estrutura, versão, chaves, probabilidades, multiplicadores, inteiros, materiais, limiares e intervalos relacionados.
- A revisão `1.0.0` usa os valores atuais de XP, pontos do Canalizador, crescimento das classes, tropas e vínculos, Linhagens, refino, graus, afinidade, custos, capacidade de inventário, combate, drops, recompensas, varredura, troca de núcleos, produção e melhorias da Central.
- Atributos e habilidades individuais dos itens e inimigos continuam nos respectivos catálogos. Os executores reutilizam as regras atuais para RNG, arredondamento, saldo e recompensa única. A configuração tem versão própria e usa o save atual.

### Arquivos

- **Criados** · `src/content/balance/schema.ts`, `src/content/balance/defaults.ts`, `src/content/balance/index.ts`, `src/content/materials.ts`, `tests/balance-config.test.ts` e este registro.
- **Conteúdo integrado** · `src/content/adventure.ts`, `campaign.ts`, `city.ts`, `classes.ts` e `relics.ts`.
- **Regras e UI** · `src/domain/battle.ts`, `bindings.ts`, `campaign.ts`, `events.ts`, `mage.ts`, `profile.ts`, `relicary.ts`, `src/main.ts`, `src/ui/combat.ts` e `src/ui/relicary.ts`.
- **Atualizados** · `docs/RPG_PROGRESSION_PLAN.md` e `tests/progression-baseline.test.ts`. A opção `VITE_AURORA_BASELINE_SEED=all` exporta os registros completos para comparação.

### Problemas encontrados

- O GDD vigente está em `GAME_DESIGN.md` na raiz. O registro de desenvolvimento foi criado nesta fase. O plano estava na branch do PR #22.
- O passo de XP aparecia no Perfil e na árvore do Canalizador. Ambos leem o mesmo valor. O Relicário já tinha pesos do Índice de Calamidade em dois cálculos. A fórmula legada passou a usar os pesos da configuração.
- O catálogo de materiais foi separado do catálogo de relíquias para permitir validar IDs sem depender de conteúdo que consome a configuração.

### Validação

- `npm test` · **80 testes** passaram.
- `npm run lint` e `npm run build` · aprovados, incluindo TypeScript.
- `npm run test:browser` · campanha das três classes, equipamento, expedições, recompensas, Central, retomada e navegador móvel em modo offline.
- A comparação com `db42fe1` produziu os mesmos **960 registros completos** de ações, desfechos, Vida, rodadas, baixas e recompensas. SHA-256 do relatório JSON em uma linha, sem quebra final · `1c02e3244cc656fa62377c3f1c8444d8c8d869cbfa3095b0b3a9233a57a1d853`.

### Pendências e próxima etapa

`null` marca teto de nível do herói, curva tabulada, escalas por nível, tier e raridade, limites de atributos, chances probabilísticas de fortalecimento, receitas, pesos definitivos de Poder Total e multiplicadores globais de monstros e chefes. O Balance Studio e a ativação de revisões em servidor pertencem a etapas posteriores. O Pátio atual mantém somente a presença online.

A próxima etapa sugerida é consolidar a consulta de nível e XP no domínio, testar integrações e saves antigos e apresentar separadamente qualquer proposta de curva. [Plano e contratos](RPG_PROGRESSION_PLAN.md)
