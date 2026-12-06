# Reinos da Aurora

RPG tático sobrenatural para navegador. Após um apagão, maldições tomam a cidade contemporânea de Alvor. Escolha Vanguarda, Atirador ou Canalizador, contenha a Estação Aurora, forme sua equipe na Central de Contenção e enfrente o Custódio da Linha 7.

## Prévia hospedada

Use a prévia privada no Sites para testar as atualizações pelo navegador. Entre com a conta do ChatGPT que recebeu acesso e use o mesmo navegador e perfil para retomar seu save. [Abrir a prévia de Reinos da Aurora](https://reinos-da-aurora-jogar.miniaturechina3.chatgpt.site)

## Painel de testes

Crie um herói ou retome a campanha e clique em **Testes** no topo. O painel salva níveis, ouro e provisões na campanha aberta. Itens concedidos ficam no Relicário ou em Indumentárias. Na arena, abra o painel durante seu turno. Mudanças de nível reiniciam o mesmo combate ao voltar.

Na prévia privada, o servidor libera o painel para a identidade autenticada da conta proprietária, configurada em `AURORA_ADMIN_EMAIL`. No Windows, **Iniciar-Testes.cmd** libera o painel apenas na instância local do computador. No checkout, execute `npm run build` e `npm start -- --admin`, depois abra o endereço impresso pelo servidor. Rode `npm run test:admin` com essa instância ativa. Para usar outra porta, defina `AURORA_URL` no teste.

## Executar

### Balance Studio

O **Balance Studio** aparece no topo para administradores. Edite as seções, valide e simule o rascunho. **Ativar revisão** publica os valores para novas sessões. **Restaurar** ativa uma revisão anterior como uma nova entrada no histórico. O Studio também aceita importação e exportação em JSON.

No Sites, o servidor usa a identidade autenticada e exige `AURORA_BALANCE_ADMIN_EMAIL` para a conta proprietária ou `AURORA_BALANCE_ADMIN_IDS` com IDs autenticados do próprio Site separados por vírgulas. O histórico usa o vínculo D1 `DB` e a migração em `drizzle/`. O modo local `npm start -- --admin` usa SQLite em `work/balance.sqlite`. Defina `AURORA_BALANCE_DB` para escolher outro banco. Use `npm run test:studio` com um banco de teste, pois a suíte ativa e restaura revisões na instância indicada.

O jogo carrega a revisão ao abrir ou recarregar a página. A batalha pendente no navegador conserva a configuração da tentativa. Uma nova curva de XP do mesmo esquema preserva o nível e a proporção de progresso do save, com arredondamento para XP inteiro. O jogo pode usar a última revisão válida quando está offline. O Studio requer conexão com o servidor.

### Progressão online

Abra **Campanha da conta** no menu para criar ou retomar o personagem vinculado à conta do Sites. A campanha local mantém seu próprio personagem. No modo de conta, a interface usa o servidor para salvar combates, equipamentos, Forja e progresso. O Santuário mantém a sala online, e a campanha da conta recebe as recompensas cooperativas mesmo depois de a sala fechar.

Em **Minha campanha**, resgate o XP e os materiais dos chefes e acompanhe a economia e a busca de uma peça específica. O relatório privado considera os últimos 30 dias e estima tempo ativo em intervalos de até cinco minutos entre ações confirmadas.

`POST /api/progression` recebe apenas `{ requestId, expected, kind, args }`. Gere um UUID para cada novo comando e conserve o mesmo corpo ao reenviar após falha de conexão. O servidor usa `expected` para proteger a revisão. Num reenvio, `receipt.revision` permanece a revisão do comando original e `revision` informa o estado retornado. Ao receber `409` por estado desatualizado, consulte o `GET` antes de iniciar uma nova operação.

O comando `create` recebe nome, classe e aparência. `start` recebe o encontro e suas opções. `turn` recebe o identificador da tentativa, a habilidade, o alvo e a opção de Jura. O servidor calcula a rodada e só concede recompensas ao encerrar o combate. A Forja, o estoque, os equipamentos e os eventos seguem o mesmo protocolo. Os testes locais podem usar `npm start -- --admin` com um `AURORA_BALANCE_DB` dedicado. A migração `0001_server_progression.sql` cria as tabelas do D1 sem reescrever o histórico de balanceamento.

O motor online consulta a mesma revisão ativa que o navegador. Uma batalha online usa a revisão registrada ao começar, inclusive para calcular a recompensa. Ativar ou restaurar outra revisão afeta os novos encontros. A API continua usando o identificador da tentativa, a revisão e a curva de XP já armazenados no save. Se uma revisão antiga estiver indisponível ou usar um esquema incompatível, o jogador pode encerrar essa tentativa e manter o progresso já confirmado.

### Ambiente local

Use Node.js 22.13 ou superior na linha 22, ou Node.js 24+.

Para baixar o código do GitHub pela primeira vez, use `git clone https://github.com/ErickjrMartins/RPG_TURNO.git` e entre na pasta `RPG_TURNO`.

```sh
npm ci
npm run dev
```

Abra `http://localhost:5173`. Escolha **Novo jogo** para criar um herói ou **Continuar** para recuperar a campanha do mesmo navegador e endereço. Use mouse ou toque para escolher a habilidade e o alvo. Pelo teclado, as teclas **1** a **7** selecionam habilidades disponíveis, e **Tab** e **Enter** operam os controles.

## Verificar e executar a build de produção

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run preview
```

Abra `http://localhost:4173` para verificar a build. Em outro terminal, execute o teste de navegador.

```sh
npx playwright install chromium
npm run test:browser
npm run test:archer
npm run test:strike
npm run test:motion
npm run test:portrait
npm run test:offline
```

Se o Chromium já estiver instalado, indique seu executável com `AURORA_CHROMIUM_PATH`. Para testar outro endereço, use `AURORA_URL`. A suíte verifica as três classes, Abismos em formação completa, a cidade, expedições, Relicário, eventos e retomada. A jornada do Atirador usa toque em uma viewport de 390 px, offline após o cache inicial. `test:archer` verifica trajetórias, sons e dano das flechas, a alternância das duas trilhas, a pausa e o áudio offline.

`test:strike` verifica a corrida do Vanguarda, a Vida no impacto, o arco de fogo e a volta à formação nas duas aparências, em desktop e celular. A pausa e o pulo de efeitos também entram no teste.

A build em `dist/` pode ser servida por um host estático em HTTPS. A abertura consulta o servidor e usa a cópia local quando a conexão falha. Para jogar offline, abra a build uma vez online e aguarde o cache local. O modo offline requer HTTPS ou localhost. `test:offline` verifica redirecionamento, atualização, tela de login e retomada offline no Chromium. O progresso é independente por origem, portanto as portas 5173 e 4173 terão saves diferentes. O save registra pontos de controle. Ao retomar uma batalha interrompida, ela recomeça com a mesma formação e semente.

## Organização

- `src/content/` contém classes, habilidades, tropas, encontros e recompensas.
- `src/domain/` resolve combate, formação e progressão sem dependências de renderização ou navegador.
- `src/game/` usa Phaser 3 para sprites e efeitos. A interface HTML dá suporte a teclado e toque.
- `src/persistence/` usa IndexedDB com revisão transacional, migração e cópia da última gravação íntegra.
- `public/assets/` contém arte original provisória, otimizada em WebP. Os avisos de licença do Phaser e das fontes Cinzel e DM Sans ficam em `public/licenses/`.
- Os créditos das gravações de guitarra, baixo e bateria usadas nas trilhas ficam em `public/licenses/aurora-audio.txt`.

`GAME_DESIGN.md` registra as decisões atuais, `TECHNICAL_DESIGN.md` descreve a arquitetura planejada e `TASKS.md` acompanha os marcos.

## Jornada da versão 0.4.0

- **Central de Contenção** reúne Sala de Comando, Quartel das Maldições, Laboratório e Cofre de Contenção. O Laboratório produz provisões e a Sala de Comando define o limite de nível das instalações.
- **Simulador de Combate** permite praticar Juras e Abismos com duas formações de seis unidades.
- **Expedições** se expandem após o Bloqueio da Linha 7. Os capítulos solo têm nota, Primeira Purificação e Varredura. A versão solo do Ninho usa companheiros controlados pelo jogo. O Santuário oferece o encontro com outros jogadores.
- **Relicário** reúne equipamento, Forja, Enxerto, Pregos, Glifos, linhagens e maestria, com atalhos para Indumentárias.
- **Eventos** inclui login, recompensas de expedição, roleta e recargas simuladas.
- **Árvore de Habilidades** fica na Central de Contenção do Canalizador após a missão na Estação Aurora. Aprenda com pontos, depois equipe a habilidade na preparação. A Centelha sempre fica no primeiro espaço. Seis ativas, três passivas e o Círculo do Vazio podem entrar em combate. As Galerias Subterrâneas e as Coberturas de Alvor aparecem nas Expedições depois de liberar o distrito.
- **Pátio de Alvor** exibe os avatares de quem entrar no mesmo servidor. Clique numa posição da praça ou use as setas com o mapa focado.
- **Santuário de Selamento** permite criar uma sala de até quatro pessoas, copiar o código, usar chat e confirmar a preparação. O líder escolhe a atividade e inicia o portal após as confirmações. Dentro do ritual, use E ou o botão de canalizar ao lado de um selo. Contra o Eco do Custódio, escolha Atacar, Defender ou Amparar em cada rodada. Contra a Sentinela do Ninho da Ruptura, dois jogadores precisam escolher Romper selo na mesma rodada para abrir a barreira. Na prévia do Sites, cada participante entra com a própria conta com acesso ao jogo. Para reconectar após recarregar, continue a campanha e volte ao santuário na mesma aba.

## Jogar na mesma praça

```sh
npm run build
npm start
```

A aplicação e a API da praça são servidas na porta 8080 por padrão. O ambiente de hospedagem pode fornecer `PORT`. Para jogadores em lugares diferentes, sirva essa instância Node em um endereço acessível aos dois. A build estática e o HTML portátil funcionam para a campanha local. A sessão compartilhada requer a API Node.

Para repetir a verificação com dois navegadores, rode `PORT=4183 npm start` e, em outro terminal, `npm run test:world`. É possível ajustar `AURORA_URL` e `AURORA_CHROMIUM_PATH` como na suíte principal.

No mesmo servidor local, `npm run test:lobby-online` verifica o santuário com cinco sessões independentes do navegador. As salas locais ficam na memória do servidor para a sessão de teste.

## Gerar um arquivo para abrir sem servidor

```sh
npm run build:portable
```

Abra `dist/reinos-da-aurora.html` no navegador como um arquivo local. O HTML inclui o jogo, a arte, as fontes e os sons. O navegador precisa permitir o acesso a arquivos locais e o salvamento IndexedDB.
