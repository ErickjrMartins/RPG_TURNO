# Warjutsu

Documento de design do jogo.

## Visão do jogo

RPG estratégico sobrenatural urbano para navegador desktop e celular, com combate tático por turnos, exploração por nós, gestão de cidade e progressão persistente. Cada batalha combina decisões de habilidade, alvo, energia, efeitos e formação. Suas recompensas permitem fortalecer o herói, as tropas e a Central de Contenção.

À meia-noite, um apagão rompeu o Véu sobre Alvor. A Central de Contenção recruta agentes para mapear a Mácula, neutralizar maldições e reabrir o metrô. A campanha segue do distrito interditado para as galerias de drenagem e as coberturas da cidade. Técnicas e armas rituais convivem com a infraestrutura contemporânea. Cenários, personagens, nomes, interface, áudio e demais assets são originais.

A campanha PvE pode ser concluída offline. A Pátio de Alvor é a área social para encontrar jogadores conectados à mesma instância do jogo. O idioma inicial é português brasileiro, com preparação para localização. Android fica para uma etapa posterior. Steam depende de adaptação e validação.

### Ciclo de jogo

Criar herói → preparar cidade e formação → escolher uma missão no mapa → explorar um nó → batalhar → receber recompensas → equipar o herói e investir na cidade → desbloquear novos desafios.

### Primeiros 15 minutos

1. No menu, abra um Novo jogo local ou a Campanha da conta. Escolha Vanguarda, Atirador ou Canalizador.
2. Na Estação Aurora, o treino sugere o ataque básico e o alvo, depois apresenta uma técnica da classe e seu custo. As dicas podem ser ocultadas.
3. Ao vencer, equipe o Broche do Alvorecer diretamente para aumentar Ataque e Defesa. Na Central, o roteiro aponta para o Bloqueio da Linha 7.
4. O Custódio anuncia o Corte do Véu nas rodadas em que pretende usá-lo. A interface destaca quando há Mácula para um Abismo. A vitória restabelece a Linha 7 e abre o chamado do Posto da Quarentena.
5. A Central destaca o Posto no mapa de Expedições. Na primeira vitória da campanha ali, o espólio completa as quantidades que faltam para a receita padrão do Manto de Vigília. O resgate pode ser feito durante essa vitória ou em outro combate.
6. A Forja abre o Manto com a comparação de atributos e de Poder. Depois de fabricar, abra a Bolsa e equipe a peça no personagem para concluir a melhoria. O guia retoma na etapa salva e indica o resgate de Nara ou o Túnel do Silêncio, conforme o progresso.

A Vanguarda masculina usa armadura dourada e capa vermelha. A Vanguarda feminina usa armadura dourada com detalhes violeta. O Atirador e a Atiradora vestem mantos claros com detalhes dourados e empunham arcos ornamentados. O Canalizador usa vestes violeta e um cajado com cristal roxo. A Canalizadora usa vestes brancas e vermelhas e um cajado com cristal rubro. As duas aparências de cada classe mantêm sua silhueta e seu equipamento durante os ataques. As maldições ganham formas próprias por região, com máscaras, olhos, fibras, raízes ou placas de gelo. Cada chefe tem um retrato que corresponde à sua forma na arena.

Na criação, os retratos das três classes reproduzem os vídeos de seleção com quadros WebP transparentes de 720 px de altura e folga acima da cabeça e abaixo dos pés. A preferência de movimento reduzido exibe um retrato estático em todas as classes.

## Mecânicas

### Ficha do personagem

O painel no canto superior esquerdo acompanha o herói com o nome escolhido, retrato, nível, Vida, XP e Poder Total. Na arena, a Vida reflete o estado do turno. Fora do combate, a barra exibe a Vida máxima disponível. O XP mede o progresso até o próximo nível.

O Poder Total e o Índice de Calamidade do Relicário mostram a mesma pontuação permanente. Cada unidade de Vida vale 1 ponto, Ataque vale 15 e Defesa vale 10. O ataque pertence ao tipo da classe e a defesa geral é contada uma vez. Cada ponto percentual de chance crítica vale 300 e cada ponto percentual de dano crítico adicional vale 100. A Precisão entra pela chance crítica efetiva, já limitada pelo teto do combate. O limite do recurso de classe vale 0,5 ponto por unidade. Penetração, velocidade de ataque e defesas especializadas têm pesos de referência para quando houver atributos próprios. A iniciativa da formação tem peso próprio.

Equipamento, níveis, talentos, maestrias, glifos, indumentárias e passivas alimentam o cálculo. Habilidades preparadas e passivas são avaliadas pelos ganhos efetivos sobre a versão básica em uma referência curta de combate. O HUD mostra separadamente um valor temporário para escudos ativos, regeneração, Bastião e penalidades. A resolução de dano continua usando as regras de combate e os atributos da ficha.

O HUD mantém nome, Vida, XP, nível e Poder Total no canto superior esquerdo. Mudanças de poder realçam a placa e níveis conquistados destacam o medalhão. A Vida acompanha o personagem em combate. A experiência e o poder da ficha refletem as alterações confirmadas no perfil.

### Combate em formação

- Cada equipe tem até seis posições em duas fileiras de três. O herói ocupa uma posição e pode levar até duas tropas aliadas no início.
- O jogador escolhe uma habilidade disponível e um alvo válido. Os tipos de alvo incluem unidade única, fileira frontal ou traseira, grupo, aliado com menor HP, todos os aliados e o próprio herói.
- Cada classe começa com um ataque básico gratuito e duas habilidades. Custos, geração de recurso e cooldowns em turnos são configuráveis. A interface indica o motivo de indisponibilidade.
- O herói abre cada rodada. Em seguida, os aliados e inimigos atuam em uma fila única por velocidade, com desempate pelo identificador da unidade. Efeitos periódicos são resolvidos ao fim da rodada. A resolução é reproduzível com a mesma configuração, sequência de ações e seed.
- Os efeitos previstos incluem escudo, sangramento, queimadura, regeneração, atordoamento com limite de duração e modificadores de ataque, defesa e velocidade. O dano considera poder, defesa, crítico, variação controlada e barreiras. O HP mínimo é zero.
- A vitória concede XP, créditos, itens fixos ou ponderados e progresso de missão. Cada tentativa concluída concede sua recompensa uma única vez. Na derrota, **Tentar novamente** permite repetir o encontro sem perda irreversível no MVP.

As seis posições e as entradas laterais dos combatentes ficam na faixa de piso contínuo dos cenários. Os heróis entram com ciclos de caminhada extraídos dos seus vídeos, com os pés apoiados e a sombra acompanhando a posição. Em repouso na arena, a Vanguarda feminina fica virada para a direita. Novos cenários da arena reservam a área abaixo de 64% da altura da imagem ao piso. No Pátio de Alvor, a área caminhável segue o contorno pavimentado, e a posição do jogador corresponde aos pés do avatar.

O combate passa por preparação, início de rodada, entrada do jogador, resolução de ações, atualização de efeitos e fim de rodada. Ao fim, inicia outra rodada ou chega à vitória ou à derrota. Durante a resolução, a interface bloqueia novos comandos de ação. A lógica de batalha aplica dano, gasto de energia e recompensas uma única vez por evento válido. As animações exibem o resultado desses eventos.

O Disparo básico do Atirador e da Atiradora carrega o arco e solta uma flecha energizada diretamente contra o adversário selecionado. A Rajada Dupla lança duas flechas para o alto. As duas descem sobre o mesmo alvo e mantêm a cor da energia da soltura. A energização, a corda do arco, o voo e os impactos têm sons próprios. O Disparo altera a Vida no contato. A Rajada Dupla aplica seu dano uma vez, na segunda chegada. As duas habilidades acompanham a pausa e a velocidade de combate. Com **Pular efeitos** ou movimento reduzido, o som de impacto acompanha a resolução imediata.

**Pulso de Neon** toca na Estação Aurora e **Cerco do Véu** no Bloqueio da Linha 7. Os demais combates alternam as duas faixas por tentativa. A faixa se repete durante a batalha, pausa junto com o combate e para ao encerrar o encontro. O botão **Áudio** controla a trilha e os efeitos.

Sentinela, Agente de Alvor, Besteiro, Braseiro e Vigia do Limiar usam o mesmo acabamento ilustrado dos heróis. A Sentinela mantém a lança e o escudo, o Besteiro carrega uma besta e os vínculos preservam suas silhuetas e cores de identificação.

No Golpe Firme, a Vanguarda corre até o adversário selecionado, desfere o corte e corre de volta à posição inicial antes da próxima ação. Os quadros incluem um arco dourado na aparência masculina e um arco violeta na aparência feminina. Faíscas e som marcam o impacto. A Investida usa as armaduras e poses da mesma sequência durante sua corrida, seu salto e sua aterrissagem com explosão.

Na Investida, o Vanguarda corre, salta e desce a espada junto do alvo. Os sons marcam as pisadas durante a corrida, o grito antes do corte e a explosão no chão. A Vida do alvo muda no impacto da espada e a próxima ação começa depois que o Vanguarda retorna à formação.

Na Centelha, o Canalizador dispara uma esfera azul pelo cajado, e a Canalizadora lança a esfera pela mão livre. A esfera tem núcleo luminoso, descargas elétricas e raio visível principal de 31 unidades na arena. A Vida do alvo muda quando a esfera explode no contato. As duas aparências também têm sequências próprias para invocar os meteoros de Chuva Astral. Durante a espera na arena, heróis, tropas, inimigos e chefes vivos respiram em ciclos fora de fase, com os pés apoiados. Tecidos, cabelo, pelo, asas ou vinhas se movem conforme a criatura. A pausa congela o repouso, e **Pular efeitos** e a preferência de movimento reduzido mantêm os sprites estáticos.

As referências de balanceamento propostas são 20 pontos de recurso inicial, 12 gerados no ataque básico, recuperação de 5 por turno e custos de 20 e 35 para as duas habilidades. A duração desejada é de 3–6 rodadas para uma batalha comum e 5–9 para um miniboss. Os valores serão calibrados em testes.

### Reino dos Céus e Vínculos de Mácula

O Reino dos Céus é uma estação suspensa de Alvor acessível após a operação na Estação Aurora. Clique ou toque no piso para caminhar até o ponto escolhido, ou controle os passos com WASD e as setas. Um novo destino redireciona o herói a partir da sua posição atual. O Passo de Fenda acelera o percurso pela mesma área pavimentada. O Portal de Caça aceita a entrada quando o herói se aproxima e leva primeiro ao Bloqueio da Linha 7 e depois às Expedições. O atalho Bolsa abre o Relicário existente.

Uma única maldição pode ficar vinculada ao herói. O Braseiro fica disponível ao vencer a Estação Aurora e protege um aliado com escudo a cada três rodadas, a partir da primeira. O Vigia do Limiar fica disponível após o Bloqueio e marca um inimigo a cada duas rodadas, a partir da primeira. Nos outros turnos, cada vínculo usa seu ataque básico. A maldição segue o jogador no Reino dos Céus e entra na iniciativa com Vida, Poder e Defesa próprios. Ela ocupa uma vaga livre na formação, com prioridade sobre os aliados simulados nas expedições em grupo e no treino.

Vitórias de campanha rendem 24 XP ao vínculo ativo. Cada 30 XP concede um nível, até o nível 5. Derrotas, treinos e varreduras ficam fora dessa progressão. Os vínculos e níveis são salvos junto à campanha, e o histórico de vitórias libera as maldições correspondentes em saves anteriores.

### Juras Profanas e Abismos Pessoais

Depois da Estação Aurora, ações comuns alimentam o medidor de Mácula. Uma Jura Profana fortalece a habilidade escolhida em 30%, cobra Vida e acrescenta Corrosão Interna. Cada acúmulo de Corrosão causa 2 de dano ao fim da rodada, até três. Afinidades de relíquias e o Caminho da Jura podem reduzir o custo.

Cada Abismo tem custo-base de 60 de Mácula. Vanguarda e Atirador começam com duas rodadas e passam a três no nível 2 do Abismo. O Canalizador tem três rodadas nos dois níveis, com pulsos mais fortes no nível 2. O nível 2 do Abismo exige herói no nível 2 e Sala de Comando no nível 2 ou vitória no Bloqueio da Linha 7.

| Classe | Abismo | Efeito |
| --- | --- | --- |
| Vanguarda | Bastião de Cinzas | Escudos para toda a formação e redução do dano que ela recebe. |
| Canalizador | Círculo do Vazio | Reduz a iniciativa de uma fileira inimiga, pulsa no fim de cada rodada e amplifica em 20% o dano direto do Canalizador nessa fileira. |
| Atirador | Firmamento da Caça | Amplifica o dano contra a presa. Se ela cair, a marca passa ao inimigo vivo de maior Ataque. |

A câmera parte de uma escala mais aberta e pulsa durante a abertura. Traçados, círculos, ícones de estado e cores separam disparo, dano em área, cura, proteção, penalidade e efeito persistente. O Simulador de Combate da Central oferece as duas formações completas, com saída imediata e sem espólio.

### Árvore do Mago e leitura de combate

O Canalizador acessa a árvore após a missão na Estação Aurora. Recebe dois pontos no nível inicial e dois por nível de herói. Cada nível de nó custa um ponto e verifica os pré-requisitos. A Central permite redistribuir pontos e preparar até seis ativas, três passivas e o Círculo do Vazio. A Centelha fica no primeiro espaço para recuperar Foco. O Núcleo de Foco funciona como fundamento da árvore. Os quatro feitiços iniciais e as três passivas existentes preservam a configuração inicial ao migrar da versão 0.3.0.

Na arena, a vida atual e máxima aparece junto à unidade e no painel do herói. Aliados usam verde, inimigos usam vermelho e escudos têm contorno azul. A Centelha viaja até um alvo. A Chuva Astral lança meteoros de gelo com caudas de fogo azul sobre a fileira atingida. Eles caem em sequência e explodem individualmente ao tocar o chão. O dano da habilidade é resolvido na primeira explosão e a próxima ação começa após a sequência. A Renovação envolve o aliado em luz ascendente, o Coro Vital pulsa sobre toda a formação e o Círculo do Vazio forma fendas e sigilos sobre a área. Cada feitiço tem ícone e som próprios e a opção de pular efeitos preserva a resolução do combate.

No começo de cada encontro, os aliados entram pela esquerda e os inimigos pela direita, na altura do chão. Eles seguem a faixa de entrada antes de assumir suas posições na formação. O último passo apresenta o efeito do herói ou do chefe. Seres voadores entram flutuando. Núcleos e reforços chegam pelo lado da sua equipe com uma animação mais curta. Pausa, velocidade, movimento reduzido e Pular efeitos se aplicam à chegada, que termina antes de liberar o próximo comando de combate.

Cada classe tem uma fala de entrada e um gesto próprio. O Vanguarda firma a postura para proteger a formação. O Atirador provoca o adversário e recua levemente o corpo antes de mirar. O Canalizador avança com passadas contidas e traça um selo no chão ao chegar. A criação de herói apresenta a personalidade junto às informações de combate.

### Exploração

O jogador seleciona um nó do mapa e abre um encontro que pode conter diálogo, baú, combate ou escolha, conforme o conteúdo. A interface indica o objetivo, os requisitos, o progresso da etapa e a recompensa. Cada encontro oferece um fluxo para continuar a jornada ou voltar à cidade.

### Evacuação no Posto da Quarentena

Após o Bloqueio da Linha 7, o chamado do Posto oferece uma operação opcional. A socorrista Nara permanece em campo por até três rodadas. O primeiro Foco de Mácula tenta atingi-la enquanto estiver vivo. O jogador pode proteger Nara, restaurar sua Vida ou derrubar o foco. Derrotar o núcleo com Nara viva também conclui a evacuação.

A vitória com resgate rende um Prego de Vida adicional uma vez por campanha e abre o relato de Nara na Central, que aponta para o Túnel do Silêncio. Perder a evacuação permite concluir a purificação e tentar o resgate novamente depois. As expedições normais e as masmorras do Posto usam suas regras atuais.

### Frequência Perdida no Túnel do Silêncio

O Posto da Quarentena libera a busca pelo sinal no Túnel do Silêncio. O chamado de Nara na Central leva à operação quando ela foi resgatada. O jogador elimina os focos e usa **Sintonizar rádio** em duas rodadas. Cada ajuste consome a ação da rodada e oferece cobertura de até 16 pontos de escudo. O Pulso Ritual anunciado bloqueia o rádio naquela rodada. O jogador pode interromper o pulso com um Abismo e retomar a sintonia nas rodadas seguintes.

Vencer depois de recuperar as duas frequências concede um Prego de Resistência uma vez por campanha. A Central recebe o sinal e indica a Subestação do Véu. É possível concluir a purificação e voltar depois para recuperar o sinal. O contrato semanal em Romper Selo e o Túnel normal permanecem disponíveis.

### Rede Contida na Subestação do Véu

Depois de vencer o Túnel do Silêncio, o jogador pode iniciar a operação Rede Contida na Central ou nas Expedições. Quando a Calamidade do Véu chega à metade da Vida, dois relés entram em sobrecarga. O jogador tem duas rodadas completas para destruir os dois. Os relés mantêm a carga mesmo se a Calamidade cair primeiro. Se houver carga ao fim do prazo, cada relé restante causa uma descarga contra a formação.

A vitória com os dois relés destruídos antes da descarga concede uma Pedra de Fortalecimento uma vez por campanha. A Central registra a restauração da rede e aponta a Galeria Submersa. É possível vencer a expedição e tentar o isolamento novamente. As modalidades normal, Romper Selo e as masmorras mantêm regras próprias.

### À Beira da Cheia na Galeria Submersa

Após a Subestação, a Central oferece a operação opcional da Galeria. Quando o Patriarca das Raízes emerge, a água passa pela vanguarda e pela retaguarda em ondas alternadas. O aviso mostra a rodada e a fileira atingida. Cada onda alcança apenas os aliados vivos na fileira anunciada.

O comando **Abrir comporta** usa a ação da rodada para desviar uma onda anunciada, uma vez por combate. Abri-la deixa o Patriarca marcado até o próximo turno do jogador. Vencer após usar a comporta rende um Prego de Defesa uma vez por campanha. A Central aponta a Cisterna das Mariposas. As modalidades normal, Romper Selo e as masmorras mantêm suas regras.

### Escamas do Véu na Cisterna das Mariposas

Após a Galeria, a Central e as Expedições oferecem a operação opcional da Cisterna. A Matriarca anuncia o Estouro de Escamas, que substitui sua ação naquela rodada. A marca destaca na arena o aliado vivo com menor Defesa. O golpe acontece no fim da rodada, antes de os escudos expirarem, e volta a cada três rodadas.

**Cobrir aliado** usa a ação da rodada para escolher quem intercepta o golpe. Se só houver um integrante vivo, ele pode se proteger. O impacto causa 22% da Vida máxima do alvo antes das reduções e a cobertura reduz esse dano em 60%. Se o alvo cair antes do ataque, a marca se desfaz.

Intercepte o impacto, sobreviva e vença para receber um Prego de Precisão uma vez por campanha. A operação pode ser repetida enquanto o bônus estiver disponível. Qualquer vitória da campanha na Cisterna abre a rota para a Cobertura da Geada.

### Passos na Geada na Cobertura da Geada

Após a Cisterna, a Central e as Expedições oferecem a operação opcional da Cobertura. Um Lince de Geada e o Guardião bloqueiam a primeira passagem. O Lince do Degelo emerge depois deles e marca no chão uma posição ocupada. Ele prioriza a retaguarda e salta até o local marcado na rodada anunciada.

**Reposicionar** gasta a ação da rodada para mover o aliado ameaçado. O comando procura uma posição livre e prioriza o lado oposto da formação. O aviso fica no local original, enquanto o aliado, sua sombra e seus efeitos visuais se movem juntos. Se o salto cair no vazio depois do comando, o Lince fica marcado até a próxima ação do jogador.

Vencer após desviar de um salto rende um Prego de Ataque uma vez por campanha. Qualquer vitória da campanha na Cobertura abre o caminho para a Torre das Cinzas.

## Interface de jogo

A arena é o centro da tela de combate. O HUD do personagem fica no canto superior esquerdo e a barra do chefe no direito. A barra inferior mantém habilidades ilustradas, atalhos de teclado, custo, recarga e ações contextuais. O jogador pode selecionar alvos na arena ou usar os botões abaixo da barra. O registro expandido contém a ordem das ações e o histórico da batalha.

A Central de Contenção mostra a próxima operação no mapa. As instalações abrem as fichas quando selecionadas e a barra inferior dá acesso à Bolsa, Formação, Maldições, Ferreiro e Expedições. O Ferreiro abre uma bancada própria com três áreas. Em Fabricação, escolha o tier e a peça para ver ingredientes, formas de obtenção e Poder previsto. Em Melhorias, escolha uma peça da Bolsa para ver atributos, chance de sucesso e custo por tentativa. Em Materiais, consulte o estoque e as operações da oficina. Os atalhos da Bolsa abrem a área correspondente e permitem voltar à peça ou ao material selecionado.

As Expedições usam um mapa ilustrado de Alvor. A rota mostra postos purificados, próximos destinos e bloqueios. Cada ponto abre a ficha com chefe, nível, Poder recomendado, espólios e ações disponíveis. As receitas da Forja com ingredientes faltantes abrem o mapa em **Onde conseguir**. O jogo marca as fontes nas expedições, nos desafios da Torre e nas masmorras, priorizando o conteúdo disponível para o personagem.

O Quartel mostra as seis posições da equipe em duas fileiras. Selecione uma tropa e depois uma vaga destacada para movê-la. O líder ocupa o centro da linha de frente. A Maldição vinculada usa uma posição automática e pode ceder espaço para a tropa, mudando para a próxima vaga. O tabuleiro prevê a entrada nas expedições da campanha. Encontros com convidados e regras especiais podem ocupar outras vagas.

O Relicário usa a cor da raridade na moldura e mostra a quantidade dos materiais no canto. A prévia de equipamento compara a mudança no Poder total. No computador, passar o mouse exibe a prévia e dois cliques equipam. Em telas de toque, a ficha rápida oferece Equipar e Ver ficha.

## Sistemas

### Cidade e economia

| Edifício do MVP | Função |
| --- | --- |
| Sala de Comando | Define o limite de nível dos demais edifícios e participa dos desbloqueios de regiões. |
| Quartel das Maldições | Recruta e melhora tropas. |
| Laboratório | Produz provisões periodicamente, com coleta e limite de armazenamento. |
| Cofre de Contenção | Define a capacidade de créditos. |

O painel de cada prédio mostra nível, ação disponível, pré-requisitos, custo, duração e comparação entre o nível atual e o próximo. Produção e melhorias em andamento conservam seus tempos após o recarregamento. Compras, recrutamento e melhorias validam saldo e requisitos antes de debitar recursos e conceder o resultado uma única vez.

Na Central de Contenção, todos os quatro edifícios começam no nível 1. A Sala de Comando deve completar o próximo nível antes de permitir melhorias dos demais. O Cofre de Contenção comporta 500, 750 e 1.000 créditos, respectivamente. O Laboratório produz uma provisão a cada 12, 9 ou 6 segundos e armazena até 8, 13 ou 20. A coleta transfere o estoque para a carteira. O Quartel permite treinar as tropas até seu nível. Cada nível de tropa acrescenta 10 Vida, 3 Ataque e 1 Defesa. Custos e tempos são parâmetros de balanceamento.

Os créditos financiam construções, compras e parte do recrutamento. As provisões complementam o custo de tropas. O XP progride o herói. Os cristais são previstos para pesquisa na Academia dos Ecos. Seu uso no MVP depende do escopo dessa construção. Portal dos Caminhos, Forja e Mercado fazem parte da cidade proposta. O acesso ao mapa é obrigatório no MVP, com o painel próprio do Portal ainda a definir. A campanha do MVP é concluível sem compras reais.

### Interface de chefes

O Custódio da Linha 7 e os oito núcleos de expedição usam o mesmo HUD, no canto superior direito da arena. O núcleo recebe a interface quando emerge após a queda dos focos. Cada chefe tem nível de exibição, retrato, runa, paleta e ornamentação próprios. A barra mostra a camada atual, o número de camadas restantes e a Vida total real. As camadas são divisões visuais da Vida máxima e a perda de uma camada não altera as regras de dano.

A paleta acompanha a invocação do reforço do Custódio e a quebra da barreira da Sentinela da Ruptura. Os demais núcleos mudam de apresentação na última camada. Os ícones mostram efeitos que estão ativos e habilidades especiais quando executadas. A interface respeita a preferência por movimento reduzido e a opção Pular efeitos.

### Inventário e equipamentos

O Relicário tem oito slots de herói: arma, manto, rosário, dois anéis, talismã, luvas e botas. Algumas relíquias podem equipar as tropas. Na grade, passar o mouse ou focar com o teclado abre uma prévia. Um clique ou toque seleciona os detalhes, onde há botões para escolher o slot. Dois cliques em uma relíquia equipam no primeiro slot compatível livre, ou no primeiro compatível quando todos estão ocupados. O equipamento atualiza atributos e aparece na comparação com ganhos e perdas.

A Bolsa começa com **48 posições de relíquia**, incluindo as equipadas. Fabricar ou resgatar uma encomenda exige espaço para a peça. O estoque de suprimentos fica disponível com o total exato por tipo. Relíquias recebidas em combate além do limite ficam na aba **Reserva**. Vender, desmontar ou expandir espaços libera as mais antigas da fila. Organizar ordena as peças na Bolsa e conserva a fila da Reserva. É possível selecionar uma peça da Reserva para consultar atributos, vender ou desmontar conforme as regras existentes. Peças equipadas, bloqueadas ou raras ficam protegidas no desmonte em massa.

As novas relíquias salvam a chave da instância, nível requerido e origem. Os atributos planos usam a base da peça multiplicada pelo orçamento do tier e por um fator de qualidade limitado a 4×. O fator combina nível dentro da faixa, raridade e grau. Cada novo fortalecimento multiplica por 1,08 os atributos planos aprimoráveis, antes do refino por atributo e dos Pregos de Selamento. Peças já fortalecidas continuam a partir dos atributos do grau de fortalecimento registrado no save. A ficha exibe classes, slots, conjunto, vinculação, venda de referência e receita. Os modelos com vinculação atrelam a peça ao primeiro portador.

Chance crítica, redução de dano e velocidade da formação progridem linearmente com nível e refino, com tetos por peça e por conjunto equipado. A chance crítica total continua limitada a 35%. A redução das peças soma com o Bastião, até 50%, antes dos escudos. Velocidade afeta a ordem dos aliados na rodada, com o comando do herói abrindo o turno.

O Relicário usa sete raridades, em ordem crescente. Comum é cinza (1,00×), Incomum é verde (1,15×), Raro é azul (1,35×), Épico é roxo (1,65×), Lendário é laranja (2,00×), Mítico é vermelho (2,50×) e Divino é dourado (3,00×). O multiplicador se aplica aos atributos planos das edições com escalamento. A ficha continua comparando os bônus da peça com os do equipamento atual.

Raro e Épico ganham um encaixe extra. Lendário e Mítico ganham dois e Divino ganha três. A partir de Épico, o jogador pode escolher e trocar uma sintonia de crítico, redução de dano ou velocidade no Relicário. Dois modelos diferentes do mesmo conjunto original, com pelo menos uma peça Lendária ou superior e ambos sem sigilo aplicado, ativam a ressonância do conjunto. Sintonia e ressonância respeitam os tetos de atributos.

Com **Sigilo de conjunto**, o jogador escolhe um estilo por peça na base após a primeira missão. Aplicar, trocar ou restaurar o conjunto original é gratuito. Cada peça equipada e elegível conta no sigilo escolhido. Cada sigilo acumula bônus de atributos com duas e quatro peças, um efeito de combate com seis e uma passiva exclusiva com oito. Misturas como 4+4, 6+2 e 2+2+2+2 combinam benefícios dentro de uma mesma classe.

| Sigilo | Estilo | Efeito com 6 | Passiva com 8 |
|---|---|---|---|
| Ruptura Rubra | Ofensivo | Dano em habilidades com custo | Dano contra alvos com até 35% de Vida |
| Vigília de Ferro | Defensivo | Escudo ao entrar em combate | Redução de dano com até 40% de Vida |
| Olho do Predador | Crítico | Críticos mais fortes | Crítico recupera recurso uma vez por ação |
| Círculo Profano | Mágico | Marca, Fraqueza e Queimadura mais longas | Dano direto durante a Jura |
| Pacto da Guarda | Suporte | Curas e escudos mais fortes | Cura periódica em outro aliado ferido |
| Passo do Véu | Velocidade | Recurso inicial extra | Recurso extra a cada nova rodada |
| Limiar Duplo | Híbrido | Escudo e recurso iniciais | Dano em habilidades gratuitas |

Luvas e botas podem ser forjadas desde Recruta. As famílias avançadas também oferecem versões dos acessórios para todos os slots. Os bônus de combate são determinados ao iniciar a tentativa com o equipamento atual do herói e respeitam os tetos existentes. O Índice de Calamidade incorpora os atributos permanentes de duas e quatro peças.

A primeira conclusão de cada expedição entrega a relíquia de raridade base. Em novas purificações, a semente da tentativa resolve o drop do chefe, depois a raridade e o modelo. A distribuição condicional completa vai de 45% Comum a 0,05% Divino. O nível do inimigo, o do herói e a dificuldade controlam a disponibilidade. A tabela redistribui proporcionalmente o peso entre as raridades elegíveis. O desafio padrão da Torre das Cinzas dá acesso a todos os modelos de Recruta conforme a raridade sorteada.

As famílias vão de T1 Recruta (níveis 1–9) a T10 Divino (90–100). O tier da família define requisito de entrada, orçamento de atributos e conjunto. O grau de promoção vai de 1 a 3 dentro da peça. Lâminas e Mantos das famílias T2 a T9 podem evoluir um tier por vez. A evolução exige grau 3, fortalecimento +5, nível do herói correspondente ao destino, 6 Resíduos do tier de destino, 1 Selo de Enxerto e Créditos que crescem com o tier.

Recruta reúne a campanha inicial, as expedições, as relíquias e materiais existentes. Cada família de T2 a T10 tem uma arma, uma armadura, um conjunto, um resíduo de fabricação e um desafio de nível fixo na Torre das Cinzas. A vitória nesses desafios garante dois resíduos e, depois da primeira Purificação da Torre, pode render uma peça da família. As receitas padrão avançadas usam resíduos, cinzas, icor e créditos. Os nomes e os coeficientes podem ser editados no BalanceConfig.

### Espólios

As tabelas por inimigo, chefe, região, masmorra, dificuldade e evento definem chances e intervalos de quantidade. Os espólios distinguem Créditos, XP, materiais comuns, raros e de fabricação, itens de fortalecimento, fragmentos, receitas, equipamentos e troféus exclusivos. Inimigos comuns avançados podem dropar equipamento até Raro. No Ninho, cada posição tem rolagens próprias. O inventário recebe o espólio da primeira posição, ocupada pelo jogador.

Após cinco vitórias elegíveis sem equipamento do chefe na mesma masmorra, modo e tier, a próxima vitória garante a peça, com raridade sorteada pela tabela do encontro. Derrotas, varreduras, equipamento de monstros comuns e primeira conclusão ficam fora da contagem. O histórico pessoal guarda 50 recibos recentes de vitórias e do login diário, com itens, quantidades, contexto e revisão de balanceamento. Vitória, inventário, histórico e proteção são salvos juntos no navegador. O Pátio online sincroniza presença.

A Pedra de Fortalecimento cobre a falta de icor durante o refino. O Diagrama de Vigília libera uma receita alternativa do Manto de Vigília na Forja, que usa fragmentos e cinzas. Troféus exclusivos são colecionáveis.

### Materiais e Oficina

Cada tier possui minérios, couros, tecidos, essências mágicas, cristais, fragmentos de almas, núcleos de monstros e de chefes, catalisadores, pedras de aprimoramento e materiais de ascensão. A Oficina do Relicário mostra a raridade, o preço unitário, as fontes, os usos e a quantidade e chance de cada drop. O T1 é distribuído entre Distrito Interditado, Galerias Subterrâneas e Coberturas de Alvor. Os desafios da Torre das Cinzas entregam materiais do tier escolhido. Ferro, Aço, Obsidiana e os minérios de tiers avançados pertencem à mesma cadeia de refino.

Na Oficina, uma pilha pode ser refinada para a família do próximo tier quando o herói atingir o nível correspondente. A conversão fornece componentes usados no jogo, incluindo Cinzas, Icor, Selos, Fragmentos, Pedras de Fortalecimento, Matéria de Despertar e Frascos de Energia. Resíduos de um tier também rendem minério do próprio tier. A venda respeita o teto da Tesouraria. Armas podem ser forjadas com minério, cristal e catalisador. Armaduras usam couro, tecido e catalisador. Essas receitas convivem com as receitas de resíduos.

### Ferreiro de Selamento

O Ferreiro fica no Relicário. Cada receita exibe peça, nível, tier, raridade, origem, desbloqueio, custo em créditos, saldo e falta por ingrediente. A prévia usa os mesmos atributos e encaixes da peça fabricada. A fabricação é garantida com os requisitos atendidos. O projeto reutilizável da Lâmina Abissal lendária vem da vitória no desafio T4 da Torre das Cinzas. A receita usa 14 Minérios Abissais, 6 Essências Mágicas, 3 Fragmentos de Alma, 3 Núcleos de Monstro, 3 Núcleos de Chefe e 100 Créditos.

O fortalecimento chega a +15. Até +3, o sucesso é garantido. A chance inicial cai do +4 (95%) ao +15 (25%). Cada falha custa os recursos da tentativa e acrescenta 10 pontos percentuais à próxima chance na mesma peça. Após cinco falhas consecutivas, o próximo fortalecimento é garantido. O Ferreiro mostra os atributos antes e após o próximo sucesso, o preço, a chance atual e o custo médio de cada nível. A tentativa gasta `2 + nível atual de fortalecimento` em Créditos e a mesma quantidade em Cinzas, mais 1 Icor ou Pedra de Fortalecimento.

A Forja compara os atributos da peça produzida com os da peça equipada no encaixe indicado. A prévia calcula o Poder Total da ficha com a troca simulada, incluindo conjuntos e limites. O fortalecimento de uma peça equipada projeta o poder após o sucesso. Para uma peça guardada, o painel indica o poder ao equipá-la já fortalecida. Após a confirmação do save, a Forja apresenta o resultado com a cor da raridade. Faíscas e o brilho do selo ganham intensidade em peças raras e marcos como +5, +10, +15 e projetos especiais. A preferência de movimento reduzido mantém o resultado em estado estático.

A evolução chega ao grau 3. O refino escolhe um atributo de base e soma 12% antes das gemas, com aumento mínimo de um ponto. Um encantamento ativo por peça é permitido a partir do grau 2. A ascensão eleva a raridade em uma categoria uma vez por peça, a partir de Raro, grau 3 e fortalecimento +5. Encaixar, remover e recuperar gemas usam os Pregos de Selamento. O desmonte individual exige confirmação e devolve as gemas. A fundição usa as receitas da Oficina.

O custo de cada ingrediente começa em `ceil(base × 1,30^(tier − 1) × raridade da receita × categoria da peça × classe do material)`. O rendimento esperado de fontes repetíveis limita o resultado. O orçamento considera a dificuldade da rota e as alternativas de fundição, conversão e concentração de resíduos. Materiais comuns entram em maior volume, raros têm peso menor e núcleos de chefe recebem um teto próprio. O Ferreiro mostra e cobra as mesmas quantidades calculadas.

A promoção de grau usa núcleos e materiais de campanha. Evoluir tier mantém a peça equipada no mesmo slot e preserva raridade, grau, fortalecimento, gemas, refino por atributo, encantamento e sintonia na configuração inicial. A proteção de azar recomeça. Os atributos base e o conjunto passam a ser os da nova família.

A transferência custa inicialmente 1 Selo de Enxerto e move o fortalecimento da origem para uma peça compatível +0 do mesmo tier ou de um tier superior. Armas e armaduras exigem um encaixe de equipamento em comum. Acessórios podem ter encaixes diferentes. Ambas precisam estar desbloqueadas e o jogador precisa atingir o nível requerido pelo destino. A proteção de azar recomeça em ambas. A configuração pode habilitar transferência de grau, gemas, refino por atributo, encantamento e sintonia com validação de espaço, compatibilidade e vínculo. O Ferreiro mostra o resultado em cada peça antes da confirmação.

O grau abre de dois a quatro encaixes básicos para Pregos de Selamento, recuperáveis gratuitamente. Algumas afinidades e Pregos reduzem o custo da Jura.

Três Glifos da Peste dão +10 recurso inicial. Três Glifos do Vazio prolongam penalidades aplicadas pelo herói. Núcleos montam Linhagens Amaldiçoadas, que podem ser reativadas sem pagar novamente. A maestria progride do nível 1 ao 10. As escolhas do Caminho Seguro e do Caminho da Jura nos níveis 5 e 10 podem ser trocadas a qualquer momento na base sem perda do progresso.

### Missões e salvamento

- Missões vinculam pré-requisitos, etapas, objetivos, recompensa e política de repetição a eventos de jogo. Cada evento elegível avança o progresso uma única vez. Cada conclusão elegível permite um único resgate de recompensa. Os tipos previstos incluem história, combate, chefe, recrutamento, melhoria, equipamento, coleta e masmorra conforme a fase do projeto.
- O salvamento local versionado em IndexedDB conserva herói, XP, equipamentos, inventário, recursos, tropas e posições, edifícios e temporizadores, pesquisas quando disponíveis, campanha, missões, tutorial e preferências.
- O autossalvamento ocorre ao concluir ações transacionais e nos pontos de controle da jornada. **Continuar** carrega o progresso validado após fechar e reabrir o jogo. O fluxo prevê exportação e importação em JSON, migrações de formato e recuperação da última gravação íntegra em caso de corrupção.

## Personagens

Cada classe oferece duas aparências jogáveis, com as mesmas habilidades e atributos. A escolha muda o sprite e o nome de classe exibido, como Atirador ou Atiradora.

| Classe | Papel e recurso | Vantagem e limitação | Habilidades iniciais |
| --- | --- | --- | --- |
| Vanguarda | Tanque e controle. Ímpeto (0–100). | Defesa e escudos. Menor dano em área. | Golpe Firme (básico), Muralha (escudo), Investida (dano e redução de atributo). |
| Canalizador | Magia e suporte. Foco (0–100). | Dano em área e cura. Baixa defesa física. | Centelha (básico), Chuva Astral (área), Renovação (cura individual) e Coro Vital (cura em área). |
| Atirador | Precisão e dano. Concentração (0–100). | Críticos e escolha de alvos. Menor resistência. | Disparo (básico), Rajada Dupla, Marca da Caça (redução de atributo). |

Os atributos previstos incluem nível, XP, HP máximo e atual, ataques e defesas físicos e mágicos, velocidade, crítico, precisão, esquiva, bloqueio, resistência a efeitos e poder de combate estimado.

**Abominações Domadas.** Sentinela (tanque), Besteiro (alvo único), Adepta (apoio) e Lanceiro (dano) compõem o elenco proposto. Pelo menos três tipos ficam disponíveis no MVP, com dois recrutáveis no início. Cada tropa tem custo, nível, atributos e comportamento próprios. Nível, composição e posição persistem entre sessões.

**Inimigos.** A IA usa regras por situação. Um inimigo de apoio pode curar um aliado com HP baixo, e a fileira frontal é priorizada salvo exceções de alcance. O **Custódio da Linha 7** tem duas fases. Abaixo de 50% de HP, invoca reforço e muda o padrão de ataque. Os ataques do chefe sinalizam sua intenção ao jogador.

**Visual e animação.** Personagens 2D de corpo inteiro têm silhuetas distintas. A arena lateral apresenta profundidade 2.5D com aliados à esquerda e inimigos à direita, sobre fundos pintados em camadas com parallax sutil. As animações previstas incluem espera, ataque ou conjuração, impacto sofrido, derrota, vitória e caminhada onde houver exploração. A música acompanha o contexto da cidade, da aventura e das batalhas.

## Indumentárias e eventos

As Indumentárias oferecem Traje, Máscara, Projeção de Arma e Manifestação. Aparência e atributos podem ser equipados separadamente e aparecem na Central e na arena. Cada quatro desbloqueios do Grimório concedem +2 Vida e um conjunto completo concede +3 recurso inicial. Os bônus por slot são iguais nas coleções Expurgo, Vigília e Noturno. A Colheita de Mácula recompensa expedições com Fios e giros gratuitos. Há trilhas de temporada, alta costura e Roleta do Altar Selado, com chance de 12% e garantia no oitavo giro sem Manifestação no ciclo.

O equipamento do slot de manto na Bolsa pode definir um conjunto visual de corpo inteiro, escolhido pelo modelo da peça, classe e gênero do herói. A visualização usa o mesmo conjunto na arena, nos mapas e nas fichas. Peças sem uma variante completa mantêm a aparência disponível anterior. Desequipar o manto restaura a roupa inicial e remove os bônus da peça. O equipamento e a referência de aparência de reserva permanecem no save local e no da conta. [Cadastro dos conjuntos e convenções dos sprites](docs/EQUIPMENT_OUTFITS.md)

O calendário semanal libera uma recompensa por dia local, incluindo uma Manifestação no sétimo dia. Cash, pacotes e metas de recarga são simulados localmente. Cada recibo é contabilizado uma vez e cada meta é resgatada uma vez no ciclo. A futura integração real precisa de provedor e confirmação de recibo pelo servidor.

## Mapas e níveis

| Região | Conteúdo previsto |
| --- | --- |
| **Distrito Interditado** | Estação Aurora, Central de Contenção, Bloqueio da Linha 7 e as Zonas de Quarentena Posto da Quarentena, Túnel do Silêncio e Subestação do Véu. |
| **Galerias Subterrâneas** | Galeria Submersa e Cisterna das Mariposas. Retorcidos enfraquecem alvos e Mariposas marcam aliados frágeis. |
| **Coberturas de Alvor** | Cobertura da Geada e Torre das Cinzas. Linces atacam a retaguarda e Colossos erguem escudos periódicos. |
| **Desfiladeiro das Cinzas** | Expansão com fogo e ondas de inimigos. |

O Bloqueio da Linha 7 libera o Posto da Quarentena. Os capítulos solo têm focos e um núcleo final, classificação de até três estrelas e Primeira Purificação única. A nota máxima libera a Varredura de Área por energia diária. Romper Selo aumenta o dano inimigo em 35%, dobra as Marcas de Expurgo e melhora a chance de núcleos completos.

O Ninho da Ruptura é o protótipo local de Ninhos de Calamidade para dois a quatro participantes, com o jogador e companheiros controlados pelo jogo. A barreira do núcleo exige um Abismo, o espólio é calculado individualmente e o herói recebe a própria parte. A conclusão abre o Altar de Trocas. A sincronização entre jogadores depende do servidor autoritativo previsto.

A Subestação do Véu libera as Galerias Subterrâneas. A Cisterna das Mariposas libera as Coberturas de Alvor. Cada um dos quatro capítulos tem arquitetura própria, focos, chefe, recompensas e Varredura por nota máxima. Os termos de nível ou missão e o fluxo de recompensas continuam registrados no save.

Regiões posteriores podem exigir missão ou nível para acesso. O plano de expansão prevê de três a seis nós por região, com miniboss, chefe, itens e cenário próprio.

## Interfaces

- **Título e criação de herói.** Novo jogo, Continuar, nome do herói, seleção de classe, visual e atributos de destaque.
- **Cidade.** Nome, nível, XP, recursos, edifícios interativos, objetivo rastreado e atalhos para Herói, Tropas, Missões, Mapa, Bolsa e Configurações.
- **Mapa e aventura.** Região, nós, requisitos de acesso, objetivos, recompensas e ações disponíveis no encontro.
- **Combate.** HP, energia, fila de turnos, alvos selecionáveis, habilidades com custo e cooldown, pausa, log resumido e velocidade 1x/2x. A opção de pular animação conserva o resultado. O modo **Auto** é opcional após o tutorial.
- **Resultados.** Recompensas e **Continuar** na vitória. **Tentar novamente** na derrota.
- **Painéis de gestão.** Herói e equipamento, inventário, tropas e formação, edifícios, missões e configurações.

Mouse, teclado e toque devem permitir concluir o fluxo principal. A interface mantém textos legíveis e controles acessíveis em desktop e celular. O feedback inclui seleção visível de alvo, atualização de barras, impacto, números de dano, efeitos sonoros distintos, explicação de bloqueios, controles de áudio e redução de movimento.

## Pátio de Alvor

A praça comum fica dentro da Central. O jogador pode visitar e se movimentar localmente ou entrar na sessão online da instância. O avatar caminha até o destino escolhido no piso com clique ou toque e também responde a WASD e às setas. Quando online, o servidor registra nome, classe, aparência, nível e posição do avatar para os demais visitantes, que acompanham o movimento com a animação de caminhada. O servidor valida posições e encerra sessões inativas. A praça mantém uma sessão de presença separada da campanha escolhida no menu. A sessão da praça depende de um servidor ativo e guarda presença apenas enquanto os jogadores estão conectados.

## Santuário de Selamento

A Central dá acesso ao santuário de preparação. Uma câmera fixa enquadra a plataforma de pedra, os quatro selos de chegada e o Portal Ritual. Na visita local o herói aparece no primeiro selo e caminha livremente pelo piso com clique, toque, WASD e setas. Segurar uma tecla mantém a caminhada, duas direções podem ser combinadas sem alterar a velocidade, e soltar a última tecla ou perder o foco encerra a caminhada de teclado. Na visita local, o portal permanece selado.

Na Fase B, qualquer visitante pode criar uma sala online e compartilhar o código de oito caracteres. Cada sala admite quatro jogadores. O servidor reserva um selo por vaga, valida posições no piso e envia a posição e a direção dos demais avatares. A interface interpola a caminhada entre as posições recebidas. Cada navegador usa o herói da campanha atual com nome, classe, apresentação e nível, e o Sites associa a vaga à conta autenticada.

Sair da sala libera a vaga imediatamente. Após oito segundos sem atualização, o avatar aparece ausente e o jogador pode reconectar na mesma vaga por até um minuto desde o último contato. Depois da expiração, o jogador volta a entrar com o código se ainda houver vaga. A sessão pode ser retomada na mesma aba ao voltar ao santuário depois de recarregar a página.

Na Fase C, o painel do grupo mostra o código da sala, as quatro vagas, os retratos, nomes, classes, níveis e o Poder Total informado pela ficha de cada jogador. Qualquer participante pode copiar o código. Quem cria a sala é o primeiro líder. O líder pode transferir o cargo a um participante conectado ou remover um participante. Ao sair ou ficar ausente, o cargo passa ao primeiro participante conectado na ordem das vagas. Voltar à sala mantém a própria vaga quando reservada e respeita a liderança atual.

Cada participante pode confirmar ou cancelar a própria preparação. Quando a sala recebe a confirmação, o painel mostra **Você está pronto** abaixo dos controles e destaca o nome do personagem no mapa e o estado na lista. O topo mostra quantos estão prontos entre os conectados e ganha destaque quando todos confirmam. A caminhada preserva o estado. Um jogador marcado como desconectado deve confirmar de novo após voltar.

O chat da sala mostra conversas, entradas, saídas, preparação e mudanças de atividade. Enter abre o campo quando o jogador está no mapa. Digitar suspende as teclas de movimento e de saudação. Y ou o botão **Saudar** executa a Saudação de Alvor equipada. O efeito é visível aos participantes e se encerra ao caminhar. A sala conserva as últimas 24 mensagens durante sua sessão e cada atualização envia ao navegador as mensagens que ele ainda não recebeu.

O líder escolhe a atividade e a dificuldade. Mudar a seleção reinicia as confirmações. O Ritual de Contenção aceita de uma a quatro pessoas. A Convergência das Fendas exige pelo menos duas, com a contribuição de pelo menos duas pessoas para concluir. Quando todos os presentes estiverem prontos, o líder pode abrir o Portal Ritual. O servidor define o instante de início, a lista de participantes e o prazo. Aproximar-se de um selo habilita a canalização por E ou pelo botão. O grupo compartilha o objetivo e o resultado. Depois da conclusão ou do fim do prazo, o líder pode voltar à preparação. Os rituais registram seu resultado na sala e usam as dificuldades Normal e Difícil.

O Eco do Custódio é um encontro de treino cooperativo para duas a quatro pessoas em Normal ou Difícil. Cada personagem vivo escolhe Atacar, Defender ou Amparar a cada rodada de até 15 segundos. Amparar cura o aliado vivo com menos vida proporcional. Quem perde o prazo assume defesa. O chefe anuncia o alvo ou o pulso em grupo e usa pulsos com mais frequência abaixo de metade da vida. O servidor escala a vida do chefe pela quantidade de participantes, usa valores próprios por classe e registra vida, ações e resultado dentro da sessão. A tentativa dura até três minutos. Reconectar mantém a vida e a ação já confirmada na rodada.

O Ninho da Ruptura cooperativo usa a mesma sala e regras de rodada. A Sentinela começa invulnerável. Dois aliados vivos precisam escolher **Romper selo** na mesma rodada para expor a Sentinela. Uma única canalização provoca um pulso contra o grupo. O desafio tem quatro minutos e também oferece Normal e Difícil.

Vencer o Eco ou o Ninho registra um resgate individual para cada conta que agiu no combate. Conta a primeira vitória elegível de cada chefe por dia UTC, em qualquer dificuldade. O resgate concede XP ajustado por diferença de nível e materiais sorteados pela conta. Ele fica em **Minha campanha**, inclusive se o líder reiniciar a sala ou se ela expirar.

## Progressão

O menu **Campanha da conta** retoma o personagem, a Bolsa e as rodadas pendentes em outro navegador com a mesma conta. O modo local permanece disponível pelo menu principal, com seu próprio personagem e a simulação de recargas.

Batalhas e missões concedem XP, créditos e itens. O XP sobe o nível do herói e desbloqueia habilidades. Equipamentos alteram atributos, melhorias da Sala de Comando liberam avanços na cidade e requisitos de missão ou nível controlam a abertura de novas regiões. A dificuldade cresce com padrões de ataque, composição inimiga e efeitos de combate.

O custo para subir de nível é `floor(100 × nível atual^1,8)`. Os primeiros três avanços exigem 100, 348 e 722 XP. A sobra passa para o próximo nível e uma recompensa pode conceder vários níveis. O teto inicial configurável é 100.

Na vitória, o herói recebe o XP dos inimigos comuns, elites e chefes derrotados. A Estação Aurora e o Bloqueio concluem missões principais. A primeira conclusão de uma expedição concede um bônus de missão secundária. Bloqueio e Observatório são marcos da campanha. Cada expedição rende XP de masmorra e o modo Desafio adiciona bônus. O calendário de login concede XP de evento uma vez ao dia. Reforços invocados, derrotas, varreduras e o Simulador ficam fora das recompensas de XP.

Inimigos inferiores reduzem o XP por nível de diferença. A oito níveis abaixo, o combate correspondente deixa de conceder XP. A Torre das Cinzas tem nível fixo 9 no modo normal, 12 em Romper Selo e o nível inicial do tier nos desafios por família. Ao enfrentar a Torre no nível do chefe em um desafio, a recompensa usa um piso percentual da faixa de XP.

Nível, categoria, tier, região, dificuldade e tipo de conteúdo definem a ficha do inimigo. A campanha usa níveis fixos. Comuns e elites dividem a primeira onda das expedições. Minichefes aparecem na Cobertura da Geada e na Torre das Cinzas. Os chefes especiais da Torre e do Ninho têm resistências e mecânicas próprias. A ficha da missão mostra o nível, o Poder recomendado e as habilidades de cada fase. O Poder recomendado serve como referência de preparação.

O HUD de chefes usa a Vida de combate para desenhar de duas a quatro camadas. A fase muda na última camada, quando o Custódio chama reforço ou quando um Abismo rompe a barreira do Ninho. A mudança atualiza a paleta e a habilidade do chefe. Cada minichefe e chefe principal tem sua própria tabela de espólios.

No Ninho, a seleção de dois a quatro participantes altera Vida, Ataque e Defesa dos inimigos. Cada posição extra da equipe é preenchida por um aliado controlado pelo jogo. O modo por turnos permite medir dano por rodada, sobrevivência e rodadas até a vitória. A velocidade visual da arena varia com os controles do jogador.

### Masmorras por tier

Dez masmorras das Expedições associam cada família de equipamento a uma rota, um chefe e um selo exclusivo. A Estação Interdita abre após o Bloqueio da Linha 7. As demais masmorras também exigem o primeiro nível do tier. O nível recomendado é fixo por tier e dificuldade. Cada vitória libera o próximo modo daquela rota.

No Difícil, um Vigia reforça a última fase do chefe. O Pesadelo soma um pulso anunciado uma rodada antes, que pode ser interrompido com Abismo Pessoal ou mitigado com escudos. No Abissal, o chefe inicia protegido por uma barreira rompida pelo Abismo Pessoal.

Cada vitória entrega XP, Créditos, Provisões, materiais e de dois a cinco selos conforme a dificuldade. A primeira vitória em cada modo concede selos extras. Tabelas próprias controlam as chances de materiais e equipamentos, e a proteção de azar é individual por rota e modo. Quatro selos podem ser trocados por um resíduo do tier, ou por uma pedra de aprimoramento no T1.

As encomendas mostram a chance de obter a relíquia selecionada na próxima vitória, já considerando a proteção atual, e quantas vitórias neste modo completariam o custo em selos. Uma encomenda lendária do modo Abissal T2 custa 325 selos na revisão padrão 18.1.0.

### Economia de Créditos

As missões e os combates pagam na conclusão da tentativa. A primeira vitória de cada zona ou modo de masmorra tem pagamento próprio. Repetições de expedições e masmorras compartilham um limite de 220 Créditos por dia, com XP e espólios de combate disponíveis após o limite. O login diário concede até 12 Créditos. A Tesouraria determina quanto cabe no saldo.

A masmorra antecipa quantos Créditos caberiam no saldo atual. O resultado do combate informa o valor creditado e discrimina quanto foi bloqueado pela cota diária e pela falta de espaço na Tesouraria.

O comerciante do Relicário compra itens desequipados e desbloqueados. Equipamentos vendidos devolvem as gemas encaixadas. Vendas de peças e materiais compartilham um limite diário de 100 Créditos. Os dois limites renovam à meia-noite UTC. Uma peça fabricada rende no máximo metade do custo em Créditos da receita por unidade. Peças reconstituídas só com materiais podem ser desmontadas. Melhorias, raridade adicional e gemas não elevam o valor de venda.

Fabricação, fortalecimento, melhorias da Central e treinamento consomem Créditos. O refino de materiais custa 2 Créditos. Converter materiais ou concentrar resíduos custa 1. Refinar um atributo de equipamento custa 6 e encantar custa 10. A simulação de recarga usa moeda própria e tem um teto de 960 Cash por ciclo.

### Metas de ritmo

| Marco | Dedicação ativa de referência |
| --- | --- |
| Primeira melhoria relevante | 5 a 15 minutos |
| Equipamento inicial | 15 a 60 minutos |
| Peça rara intermediária | 1 a 3 horas |
| Peça épica intermediária | 3 a 8 horas |
| Peça lendária intermediária | 8 a 20 horas |
| Equipamento avançado | Sessões distribuídas por dias ou semanas |

Após a Estação Aurora, a tela de vitória leva ao Broche do Alvorecer, com materiais para o primeiro fortalecimento. Em Expedições, a vitória em cada dificuldade abre encomendas da masmorra. O jogador escolhe a peça exata e paga com os selos daquele tier. O Relicário recebe a encomenda na confirmação.

A Estação Interdita oferece equipamento Incomum por 18 selos no Normal. Do T2 em diante, as dificuldades Normal, Difícil, Pesadelo e Abissal oferecem encomendas Incomuns, Raras, Épicas e Lendárias. Acessórios custam 80% do preço antes do arredondamento, e os custos sobem a partir do T5. Selos são garantidos a cada vitória, independentemente do espólio aleatório. A tela de vitória mostra o saldo para uma arma e oferece acesso às outras encomendas.

As masmorras usam uma fração do XP necessário ao herói dentro do tier. Cada primeira vitória tem um bônus, e a diferença entre os níveis continua reduzindo o XP contra inimigos antigos. As metas orientam a calibração de sessões e custos. As encomendas são concluídas assim que os requisitos são cumpridos.

A expansão PvE prevê novas regiões, pesquisa, forja ampliada, talentos, gemas, montaria, criatura auxiliar, desafios locais e conquistas. Um QTE acessível é uma possibilidade para experimento futuro. Conta, PvP, guildas, combate cooperativo, chat e eventos online constituem uma fase posterior independente da presença na Pátio de Alvor.

## Critérios de aceitação do MVP

1. Criar e concluir o tutorial com Vanguarda, Atirador e Canalizador. Verificar as aparências masculina e feminina de cada classe. As três classes conseguem completar a campanha.
2. Completar três encontros e o chefe de Distrito Interditado. Verificar vitória, derrota e nova tentativa, sem duplicação de gasto, dano ou recompensa.
3. Usar os quatro edifícios do MVP, coletar recursos e confirmar custo e efeito das melhorias. Recrutar dois tipos no início, acessar pelo menos três no MVP e confirmar que a formação persiste.
4. Progredir em missões ligadas a ações reais, receber saque e XP, subir de nível e equipar itens de um conjunto de pelo menos seis equipamentos com bônus efetivos.
5. Salvar, fechar, reabrir e continuar com o progresso íntegro, inclusive temporizadores e recompensas, sem duplicar itens nem moeda. Verificar a campanha local offline e a recuperação de uma gravação inválida.
6. Concluir a jornada com mouse, teclado e toque nas plataformas web previstas, com controles funcionais, texto legível e sem erros de console no fluxo principal.

O plano técnico prevê verificar a entrega com `npm run dev`, `npm run build`, `npm test` e os scripts de qualidade definidos para o projeto.

## Jornada jogável

A jornada inicial passa por Estação Aurora, Central de Contenção e Bloqueio da Linha 7. Na estação, o agente do tutorial acompanha o herói contra um Rastejante de Concreto e um Vulto do Véu. Na Central, o jogador pode recrutar Sentinela e Besteiro, reposicioná-los e equipar o Broche do Alvorecer para o segundo encontro. As duas primeiras vitórias concedem créditos, provisões, XP, um acessório e materiais. As Expedições ampliam o ciclo de combate, preparação na base e progressão.

O salvamento v8 registra a tentativa ativa e seu resultado de forma transacional e conserva a preparação do Canalizador. A migração preserva os IDs das classes, acessórios, inventário anterior, tropas, formação, recursos e progresso. Ao retomar um combate interrompido, o encontro reinicia com a mesma formação e seed. A build de produção pode ser reaberta offline após carregar e preparar o cache em HTTPS ou localhost.

## Expansão ritual

A direção visual usa concreto molhado, iluminação de emergência, índigo e violeta nas manifestações do Véu. Vermelho, azul-elétrico e violeta identificam Vanguarda, Atirador de Precisão e Canalizador. Símbolos e texto acompanham as cores nos controles de combate. A Central e o Pátio de Alvor são a entrada para a futura expansão do Enclave. As ilustrações conceituais orientam o trabalho de arte, navegação e leitura em combate.

### Canalizador na versão 0.4.0

As recargas usam rodadas. Um feitiço de Foco gera Mácula no fluxo atual. A Jura desses feitiços acrescenta 30% de potência e cobra Vida e Corrosão. Alvorada e Círculo disputam a mesma reserva de Mácula e ficam fora da Jura. Bônus de cura multiplicam a potência antes do arredondamento e do limite da Vida máxima. Curar uma formação afeta apenas os integrantes vivos.

| Nó / habilidade | Tipo, custo e recarga | Efeito e progressão |
| --- | --- | --- |
| Núcleo de Foco | Fundamento | +4 Foco inicial por nível, até 3. |
| Centelha / Rastro de Cometa | Ativa, 0, sem recarga | 92% de Poder e +12 Foco. Cada nível soma 12 pontos percentuais ao bônus de potência, até 3. |
| Chuva Astral / Constelação Ardente | Ativa, 20 Foco, 2 | 112% de Poder na fileira e queimadura de 5 por 2 rodadas. +3 de dano periódico por nível, até 3. |
| Renovação / Seiva de Estrelas | Ativa, 35 Foco, 2 | 45 de cura em aliado escolhido. +6 por nível, até 3. |
| Coro Vital / Ressonância Vital | Ativa, 45 Foco, 3 | 22 de cura em cada aliado vivo. +4 por nível, até 3. |
| Fio de Âmbar | Ativa, 22 Foco, 2 | Cura 26% da Vida máxima do aliado vivo com menor percentual de Vida. Empate prioriza o menor índice de formação. +3 pontos percentuais nos níveis 2 e 3. |
| Orvalho de Sal | Ativa, 28 Foco, 3 | Cura 6% da Vida máxima de cada aliado ao fim de cada rodada por três rodadas. A aplicação substitui a anterior. +1 ponto percentual nos níveis 2 e 3. |
| Alvorada de Marfim | Ativa, 70 Mácula, 4 | Cura imediata de 32% da Vida máxima de cada aliado. +4 pontos percentuais nos níveis 2 e 3. |
| Prisma de Selos | Ativa, 25 Foco, 2 | Escudo de 32 por 2 rodadas em aliado escolhido. +6 pontos de escudo nos níveis 2 e 3. |
| Rasgo de Nanquim | Ativa, 32 Foco, 3 | 90% de Poder na fileira e marca de 12% de dano recebido por duas rodadas. +5 pontos percentuais ao dano nos níveis 2 e 3. |
| Trama Restauradora | Passiva | +8% de cura direta e periódica ao Canalizador por nível, até 3. |
| Margem do Vazio | Passiva | +3 de dano por pulso do Círculo por nível, até 3. |
| Juramento Sereno | Passiva | −2 no custo de Vida por Jura por nível, até 3. |
| Selo de Órbita | Passiva | +5 Mácula inicial por nível, até 2. |
| Círculo do Vazio / Horizonte do Abismo | Soberania, 60 Mácula, 3 | −4 de iniciativa, pulso de 9 ou 12 e +20% de dano direto do Canalizador na fileira por três rodadas. −5 de Mácula por nível do nó, até 2. |

| Preparação | Sequência e contrapartida |
| --- | --- |
| Sustento | Centelha para repor Foco, Orvalho antes do dano, Fio no aliado mais ferido e Alvorada quando a formação precisar de cura imediata. A Trama aumenta a cura e ocupa um espaço de passiva. Gastar Mácula na Alvorada adia o Círculo. |
| Pressão em fileira | Centelha recarrega recursos, Círculo escolhe a fileira, Rasgo expõe os alvos e Chuva inflige queimadura. Ações consecutivas na mesma fileira aumentam a pressão e deixam a outra responder normalmente. |
| Híbrido de contenção | Prisma cobre o aliado exposto, Fio resolve ferimentos graves e Chuva pune uma fileira cheia. A Jura acelera a sequência em troca de Vida e Corrosão. |

Os testes determinísticos verificam o custo da Alvorada, os três pulsos do Orvalho, o alvo proporcional do Fio e o bônus restrito à fileira do Círculo. Com 100 de Mácula, a Alvorada deixa 30, abaixo do custo mesmo com o Horizonte no máximo. Esse intervalo limita uma sequência de cura em massa seguida de Soberania. O balanceamento de PvP depende de partidas com builds completas de todas as classes.

### Próximos sistemas e integração

| Frente | Regras previstas | Dependência e aceitação |
| --- | --- | --- |
| Vanguarda e Atirador | 15 nós por classe, com um básico fixo, escolhas de até 6 ativas e 3 passivas e uma Soberania de três rodadas. Vanguarda deve alternar contenção, defesa e impacto. Atirador escolhe marcar, perfurar, pressionar a retaguarda ou sustentar-se com reposicionamento. | Testar duas composições viáveis por classe contra o mesmo encontro e medir dano, proteção, frequência da Soberania e custo das Juras. |
| XP e Índice de Calamidade | Degraus: início rápido para apresentar os recursos, meio sustentado por Relíquias, Pregos e Núcleos e fim guiado por cooperação. Primeira Purificação forte, Varredura após domínio, XP fixo de rotina e Bônus de Auxílio cooperativo. | Exibir XP e poder em separado. Bônus de retorno exige referência real de clã ou servidor e teto. Recompensa previsível e troca direta precisam coexistir com o saque variável. |
| Saque e conversão | Garantia visível para Núcleos, Pregos e relíquias-chave. Marcas de Expurgo financiam trocas fixas. Desmonte converte excedentes em Cinzas, Icor ou materiais. Selos de Enxerto preservam refinamento. | Reusar o Relicário, o Altar e a Calamidade Desperta existentes. Validar média e pior caso até uma peça-chave, com custo e retorno explícitos. |
| Rotina diária | Chamado da Quarentena conta purificações e Varredura. Pacto do Dia conta Juras ou Soberanias válidas. Forja e Contenção conta refinamento e encaixes. Expurgo em Grupo conta Ninhos ou auxílio. Metas, janela e pagamentos em dados, com alvo de 10–20 minutos e resgate único. | Começar pelos três contadores locais em ações confirmadas. O bloco cooperativo exige Ninho autoritativo. Reencaixar repetidamente o mesmo Prego deve contar uma vez por objetivo. |
| Rotação semanal | Colheita Profana concede Fios garantidos por energia gasta. Calamidade Desperta premia marcos configuráveis, inicialmente 100, 300 e 600 pontos. Semana do Grimório e do Clã mede contribuição e coleção em sete dias. | Usar ações do jogo, recompensas fixas e resgates idempotentes. Fragmentos permitem escolher uma peça ou acumular para o conjunto; a meta coletiva exige clãs reais. |
| Indumentárias | Quatro slots livres. Penteados e máscaras competem no adorno, junto de traje, projeção de arma e manifestação. A Bolsa abre prévia do herói, síntese e presets. Conjunto completo mantém bônus de coleção e título equipado mesmo com aparência misturada. | Somar ganhos PvE em limites calibráveis para que a coleção tenha peso e Relíquias sigam como fonte principal de força. Igualar bônus disponíveis por jogo e compra e normalizar poder cosmético em PvP competitivo. |

| Enclave | Recurso e progressão propostas |
| --- | --- |
| Santuário Central | Cinzas e marcos da campanha liberam os níveis e o teto das outras estruturas. Reaproveitar o papel atual da Sala de Comando. |
| Câmara de Contenção | Talismãs selam candidatos enfraquecidos nas Zonas ou Ninhos. Icor e fragmentos evoluem graus Inferior, Médio, Superior e Calamidade. Prever um selo garantido na introdução e dois lugares na formação ativa. |
| Forja de Selamento | Cinzas refinam Relíquias. Pregos e Selos de Enxerto aproveitam as regras já existentes do Relicário sem duplicar carteiras. Melhorias liberam capacidades com o teto do Santuário. |
| Obelisco de Coleta | Produz Cinzas e Estilhaços de Obsidiana ao longo do tempo. Definir taxa e estoque por nível depois de medir a receita das campanhas. Teto inicial de referência de 12 horas para permitir duas coletas diárias. |

O primeiro elenco planejado da Câmara inclui **Colosso de Vidro** (Inferior, frente e proteção), **Predador de Tinta** (Médio, pressão em alvos enfraquecidos) e **Oráculo de Marfim** (Médio, cura ou manipulação de Mácula). Valores iniciais para simulação de treino são 12, 18 e 18 Coágulos de Icor, respectivamente. Cada evolução deve mostrar materiais, função, mudança nos atributos e contribuição ao Índice de Calamidade. A formação atual continuará carregando os recrutados durante a migração do sistema.

As **Bestas de Selamento** têm trilha única de nível e estrelas, com Icor e Selos de Domínio obtidos em jogo. Cão de Cinzas é a referência inicial, Corcel Ósseo no 10, Quimera de Talismãs no 20 e Leviatã de Nanquim no 30. Aparências especiais por eventos e trocas podem ser exibidas sem alterar a trilha de treino. O bônus de coleção é cumulativo com teto e a velocidade do mapa depende do terreno. Ganhos permanentes e formas especiais precisam ter limites e caminho gratuito antes de serem habilitados.

| Economia futura | Efeito, custo e limite |
| --- | --- |
| Mercado Profano | Obsidiana de atividades paga frascos com limite diário, encaixes de bolsa e Selos de Enxerto. Altar de Expurgo reserva Núcleos e Pregos avançados a Marcas de Expurgo ganhas em atividade. Alta Costura tem preço explícito em Lágrimas de Sangue ou caminho semanal. |
| Altar do Destino | Oito resultados úteis. Um giro gratuito por dia, um extra pelo Selo de Patrocínio e um terceiro opcional. A garantia de 30 giros precisa de contador persistente e deve avançar também com giros gratuitos. O protótipo atual conserva suas regras até a revisão da economia. |
| Selo de Patrocínio | 30 dias, dose diária de Lágrimas, giro extra, Varredura em lote, desconto de 10% em Cinzas nas melhorias da base e borda visual. Preços e limites ficam em aberto até testar a economia gratuita. Benefícios de tempo e aparência devem preservar a competição. |
| Relicário do Tempo | Vigília mensal acumula apenas com atividade útil visível, pausa em ausência e tem teto. A loja indica a virada do mês, saldo e expiração. Resgates predefinidos de Cinzas, Icor, Selos, Marcas, fragmentos e Indumentária. Definir teto e valores com telemetria antes de usar o relógio como fonte de recompensa. |

A primeira trilha após o Canalizador é estender a preparação a Vanguarda e Atirador. A segunda é instrumentar as ações de rotina e fechar a economia local de fragmentos, XP e garantia. Captura, Enclave e Bestas seguem sobre essa economia. Clã, Ninhos cooperativos, Vigília autoritativa, VIP e comércio real exigem identidade do jogador, serviço persistente e validação de transações e prazos no servidor.

## Painel de testes

A conta proprietária da prévia pode abrir **Testes** na barra superior depois de criar ou carregar um herói. O painel edita níveis do herói e das tropas recrutadas, ouro e provisões, e concede relíquias, materiais e aparências do catálogo. A operação usa o salvamento local da campanha, com os mesmos controles de revisão. A redução do nível do Canalizador requer pontos gastos compatíveis com o novo nível. No combate, o painel abre durante o turno do jogador. Uma mudança de nível reinicia o mesmo encontro na primeira rodada ao voltar, com a mesma semente e sem conceder recompensa adicional.

## Questões em aberto

- **Conteúdo da cidade.** O GDD inclui cristais entre os recursos do MVP e descreve a Academia e a Forja. O plano situa pesquisa e forja na expansão. Confirmar se haverá uso de cristais ou funcionalidade parcial desses edifícios no MVP.
- **Tropas e equilíbrio.** Definir os desbloqueios de tropas além de Sentinela e Besteiro, a regra de recuperação dos feridos e os valores de produção. Custos, efeitos e recompensas da primeira jornada são parâmetros provisórios.
- **Decisões futuras.** Nome comercial, direção de arte final, volume adicional de conteúdo, licenças de assets, infraestrutura online, formato de PvP e monetização.

## Fontes do projeto

- `GAME_DESIGN_DOCUMENT.md` (visão, regras de jogo, conteúdo proposto e aceitação).
- `TECHNICAL_DESIGN.md` (restrições de interface, persistência e verificações).
- `DEVELOPMENT_PLAN.md` e `TASKS.md` (marcos, recorte do MVP e expansões).
