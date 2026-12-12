# Math Solver · Guia de design

Este guia define a identidade da calculadora local. A página [brand/demo.html](brand/demo.html) reúne as amostras para aprovação. As regras abaixo também valem para as páginas que vierem depois.

## Tom de voz

| Atributo | O que diz | O que evita |
| --- | --- | --- |
| Claro | “Digite uma expressão.” | “Insira um input para processar.” |
| Preciso | “Divisão por zero não é permitida.” | “Ops, algo deu errado!” |
| Didático | “Some 3 e 5 antes de multiplicar por 2.” | “Simplifique a conta e pronto.” |

Use português do Brasil, frases curtas e verbos que descrevam a operação. Em um erro, diga o que aconteceu e como corrigir quando houver uma correção disponível. Evite promessas de exatidão para conteúdo que não foi verificado, superlativos e rótulos técnicos em ações comuns.

## Identidade e tokens

**Math Solver** é o nome exibido. **Math Solver Platform** é o nome do projeto. O símbolo é uma sigma desenhada com um traço e colocada em um quadrado de cantos suaves. Ela remete à notação matemática e funciona em tamanho pequeno. A versão principal empilha o símbolo e o nome. A horizontal serve para cabeçalhos. O símbolo sozinho cabe em espaços restritos e a versão monocromática funciona em uma tinta sobre fundo claro. Os SVGs vivem em [brand/logos](brand/logos).

A paleta usa grafite, azul e branco. O modo claro tem fundo cinza suave e superfícies brancas. O modo escuro usa azul grafite para a base e azul claro nas ações. O rosa escuro ou claro fica reservado a erros. O resultado tem uma superfície própria, com fundo azul discreto nos dois temas.

| Nível | Responsabilidade | Exemplos |
| --- | --- | --- |
| Primitivo | Guarda os valores brutos. | `p-color-blue-650` = `#244DAD`, `p-space-16` = `1rem` |
| Semântico | Associa os valores a uma função e muda com o tema. | `color-accent`, `color-text`, `page-gutter`, `font-display` |
| Componente | Define como cada peça consome os papéis. | `button-bg`, `field-border`, `alert-fg`, `focus-ring` |

Edite [tokens.json](frontend/src/tokens.json) e rode `node scripts/build-brand.mjs` na raiz após `npm ci` no frontend. O comando verifica o contraste e gera [tokens.css](frontend/src/tokens.css), os SVGs e a demo. O CI usa `node scripts/build-brand.mjs --check` para detectar divergências. Use os pares registrados de fundo e primeiro plano. Um token isolado não garante o contraste de uma nova combinação.

### Contraste e temas

Todos os pares de texto catalogados, incluindo texto pequeno, estados de botões e mensagens, têm proporção mínima de **4,5:1**. Bordas funcionais e indicadores de foco têm mínimo de **3:1** em relação às superfícies adjacentes registradas. A linha de separação decorativa não indica um estado nem substitui a borda de um campo. Os valores e as amostras de todos os pares estão na demo. A checagem mede os critérios de contraste, e a conformidade de uma página depende também da navegação, leitura e interação. [WCAG 2.2 sobre contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [WCAG 2.2 sobre limites e estados de controles](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

O seletor **Tema** é um controle segmentado com ícones e nomes acessíveis para Sistema, Claro e Escuro. O indicador acompanha a opção escolhida. Sistema segue a preferência do dispositivo. Uma escolha explícita fica salva no navegador. Conteúdo, estado e hierarquia continuam reconhecíveis nos dois temas.

### Tipografia, medidas e movimento

| Uso | Família e escala |
| --- | --- |
| Legendas, mensagens de ajuda e metadados | Inter, 14 px |
| Corpo, controles e navegação | Inter, 16 px |
| Título de seção | Inter, 18 px |
| Campo de expressões | KaTeX do MathLive, 24 px |
| Resultado | Source Serif 4, 36 px |
| Título principal | Source Serif 4, de 38 a 72 px |

Use pesos 400, 500 e 600. Use 1,5 de altura de linha no corpo e números tabulares onde os resultados aparecem em lista. Inter e Source Serif 4 são carregadas em WOFF2 latino pelo build. O MathLive traz suas fontes locais. A demo incorpora as fontes e as licenças ficam em [brand/licenses](brand/licenses).

O espaçamento segue incrementos de 4 px. Use 8 px dentro de grupos compactos, 16 px de margem lateral no celular, 24 px de margem em telas maiores e 32 px entre seções. Use raios de 6 px na marca, 10 px nos controles e 16 px em cards. A sombra sobe apenas o card, com deslocamento de 2 px e desfoque de 8 px. Transições de cor levam 120 ms. Reserve 180 ms para mudanças maiores. As duas durações são zeradas quando o sistema solicita movimento reduzido.

## Componentes

Na resolução, cada item da lista ordenada exibe o nome da operação, a igualdade em destaque e a justificativa em texto secundário. A justificativa ocupa uma linha própria e pode quebrar conforme a largura do painel. Contas anteriores exibem o texto disponível em cada passo.

No histórico, a expressão e o resultado formam o botão que abre a resolução. A ação secundária **Usar no editor** fica ao lado e pode passar para outra linha no celular. Ela leva o foco ao campo de expressão.

Ao consultar uma conta do histórico, o foco vai para o título da resolução. O resultado novo é anunciado em uma região de status. Erros de entrada voltam o foco ao campo e associam a explicação ao editor. Se a API falhar, o foco e a expressão permitem repetir o envio. Ao recuperar o histórico após uma falha, o foco vai para o título da lista.

| Componente | Regra |
| --- | --- |
| Botão | Uma ação primária por grupo. Use verbo direto, altura mínima de 44 px e estados de hover, pressionado, indisponível e foco. Use um botão para ações. |
| Campo de formulário | Rótulo persistente, ajuda associada e borda distinguível. Erros incluem texto, `aria-invalid` e associação com a mensagem. Use um alvo de pelo menos 44 px. |
| Link | Texto descritivo, sublinhado e foco visível. Use para navegação. |
| Card | Agrupe conteúdo relacionado sob um título. Use uma superfície distinta e padding de 16–24 px. |
| Navegação | Mantenha a ordem entre telas, indique a página atual com `aria-current` e deixe os controles quebrarem linha no celular. |
| Alerta | Nomeie o problema em texto, use a cor semântica de erro e anuncie falhas dinâmicas com `role="alert"`. |
| Foco visível | Contorno sólido de 2 px com afastamento de 3 px. Preserve a ordem do DOM e verifique se o foco fica visível e desobstruído. |

## Restrições e boas práticas

- Evite emoji como ícone. Use símbolos matemáticos para operadores e SVGs simples para ações quando necessários. Ícones decorativos ficam fora da árvore acessível.
- Identifique exemplos e dados fictícios. Use mensagens neutras para estados vazios e erros, sem inventar histórico ou resultados.
- Carregue fontes, scripts e outros recursos empacotados com a aplicação. Uma dependência em runtime externo exige necessidade explícita. Evite gradientes decorativos, sombras coloridas, movimento contínuo e cores como único sinal de erro.
- Comece em 320 px de largura, preserve margem de 16 px no celular e teste a 200% de zoom. Quebre fórmulas e resultados longos sem introduzir rolagem horizontal na página. Confira navegação por teclado, ordem dos títulos, nomes acessíveis e feedback com leitores de tela.
- Use tamanho explícito para ícones e fontes WOFF2 com `font-display: swap`. Mantenha os estados responsivos sem depender de animação, e meça o carregamento antes de adicionar bibliotecas.
- Use `lang="pt-BR"`, um `h1` claro e título e descrição próprios por página. SEO público se aplica se o projeto vier a ser publicado. Nesse caso, valide também URLs canônicas, metadados e sitemap para páginas públicas.
- Para privacidade, armazene somente o histórico necessário no PostgreSQL local. Evite rastreadores, contas e chamadas externas por padrão. Se houver coleta de dados pessoais ou contato em uma etapa futura, defina finalidade, base legal, retenção e caminho para atender direitos antes de ativar a coleta. O histórico pode conter o que a pessoa digitar, então a interface deve evitar pedir dados pessoais.

## Sala de aula da v4

Direção aprovada em 11 de dezembro de 2026, com a maquete [brand/sala-de-aula.html](brand/sala-de-aula.html) e as capturas `docs/capturas/v4-proposta-*.png`. As cores estão em [tokens.json](frontend/src/tokens.json): `color-wall`, `color-floor`, `color-board`, `color-board-frame`, `color-chalk`, `color-chalk-soft` e `color-chalk-accent` por tema, consumidas pelos componentes `classroom-*`, `board-*` e `chalk-*`, e a família `font-chalk`. A abertura virou a sala na Fase 15. O professor é o personagem de terno do Ultimate Modular Men Pack, da Quaternius, sob licença CC0 (o Business Man, com as mesmas 24 animações do pacote).

| Peça | Proposta |
| --- | --- |
| Sala | Parede na família azul da marca, com linhas suaves, e piso de madeira. No tema escuro, a mesma sala à noite. |
| Lousa | Verde, com moldura de madeira, no centro da sala. Ela substitui o painel de resolução: o problema fica no alto e sublinhado, cada passo vem numerado com a igualdade a giz e a regra em texto secundário, e a resposta fica num quadro em giz amarelo. |
| Legenda | Abaixo da lousa, em uma superfície clara, mostra "Passo n de N" e a justificativa do passo atual. É a fala do professor. |
| Professor | À direita da lousa no desktop e ao lado da legenda no celular, sem cobrir a lousa. Ele fica de pé no piso, num espaço de tamanho fixo: 18 rem de altura à direita da lousa no desktop e 9 rem abaixo dela no celular, ao lado dos controles da aula. |
| Controles da aula | A legenda com a fala do professor, **Pular animação**, que mostra todos os passos de uma vez, e **Repetir explicação**, que recomeça a aula. |
| Caderno | O editor fica num cartão com borda superior de madeira, a mesa do professor. A ação principal passa a se chamar **Resolver na lousa**. |
| Diário de aulas | O histórico com o novo nome, ao lado do caderno no desktop e abaixo dele no celular. |
| Giz | Shantell Sans, sob licença OFL, num subconjunto próprio em WOFF2 de 49,7 KB, com latim e os símbolos das resoluções (− × ÷ ² ³ √ ≈ ≠ ± ₁ ₂ ₃ π ≥ ≤). Δ e ⁿ caem na Inter. A licença está em [brand/licenses](brand/licenses). |

### Cena 3D

- O componente [Teacher.vue](frontend/src/Teacher.vue) mostra primeiro a imagem parada do professor, [professor.webp](frontend/src/assets/professor.webp) (7,7 KB), renderizada a partir do próprio modelo. Com o navegador ocioso, ele carrega [teacher-scene.js](frontend/src/teacher-scene.js) e o three.js sob demanda (165 KB com gzip) e troca a imagem pelo canvas num esmaecimento de 700 ms.
- A parede, o piso e a sombra de contato são CSS. A cena 3D tem só o professor, a luz e a câmera, com fundo transparente. A luz fica mais baixa no tema escuro.
- A cena só renderiza com o professor visível e a aba ativa. Com movimento reduzido ou sem WebGL, a imagem parada fica no lugar e o three.js não é baixado. Se a preferência de movimento mudar com a página aberta, a cena é descartada ou carregada.
- O modelo [professor.glb](frontend/src/assets/professor.glb) sai de `node scripts/build-teacher.mjs business-man.glb`. O script mantém Idle, Walk, Wave, Interact, Idle_Gun_Pointing e HitRecieve e comprime com meshopt e quantização: 6.634 triângulos, 500 KB (281 KB com gzip). A origem e a licença estão em [brand/licenses/Quaternius-CC0.txt](brand/licenses/Quaternius-CC0.txt).
- Para trocar o enquadramento, ajuste a câmera em `teacher-scene.js` e gere de novo a imagem parada, capturando o canvas com a parede escondida, para as duas versões continuarem iguais.

### Lousa

- [Board.vue](frontend/src/Board.vue) mostra o enunciado sublinhado, os passos numerados e a resposta num quadro em giz amarelo. O enunciado troca `*`, `/` e `-` por ×, ÷ e − e mostra os expoentes numéricos sobrescritos. Os passos são o texto da API, sem reescrita: a regra e a justificativa em Inter, e a igualdade na fonte de giz.
- Cada igualdade é escrita da esquerda para a direita com `clip-path`, em 0,5 a 1,4 s conforme o tamanho e com uma pausa de 350 ms entre os passos. A regra aparece antes da igualdade, e a justificativa, depois. A resposta entra quando o último passo termina. Os passos ainda não escritos ficam transparentes, então o layout não se mexe, o leitor de tela já lê a aula inteira e o texto pode ser selecionado.
- O grão de giz é um filtro SVG (`#giz`, ruído fractal com deslocamento de 1,4 px) aplicado só ao enunciado, às igualdades e à resposta. Com `forced-colors`, o filtro sai.
- **Pular animação** mostra a aula inteira, e o mesmo botão vira **Repetir explicação**, que recomeça do primeiro passo. O foco continua no botão. Com movimento reduzido, a aula aparece de uma vez e o botão não existe. Se a preferência mudar durante a aula, ela termina na hora.
- Depois de resolver, a página rola até o começo da lousa. **Usar no editor** volta para o caderno com o foco no campo.

### Professor animado

- No começo de cada aula, a lousa chama `prepare()` do [Teacher.vue](frontend/src/Teacher.vue). O professor anda do lugar dele (x = 0,12, quase de frente) até junto da lousa (x = −0,06, de perfil), e a lousa espera a caminhada e mais 200 ms antes da primeira linha.
- A cada linha que começa, a lousa emite `line`, e o professor faz o movimento de escrever (Interact). Se a linha começar antes de ele chegar, o braço se mexe na chegada. No fim da aula, ele aponta a resposta (Idle_Gun_Pointing, girado para a lousa) por 1,6 s e volta ao lugar.
- Um erro de entrada faz o professor recuar (HitRecieve), sem mudar o foco, que continua no caderno. Ele não reage enquanto anda.
- As animações trocam com esmaecimento cruzado de 0,25 s. A rotação acompanha o sentido da caminhada com amortecimento. Uma conta nova interrompe a aula: o professor segue escrevendo se já está na lousa, ou volta para ela.
- Fora da tela ou com a aba oculta, a cena não renderiza: o professor vai direto ao lugar, e a aula não espera por ele.
- A legenda, abaixo da lousa e ao lado do professor, mostra "Passo n de N" e a justificativa do passo, e no fim a resposta. Ela repete o texto da lousa, então fica oculta para o leitor de tela. Com movimento reduzido, a cena 3D não carrega, então não há caminhada nem legenda.
- `data-action` (idle, walking, writing, pointing, returning, reacting) e `data-strokes` no professor deixam o Playwright seguir a sequência.

Contraste dos pares novos: giz sobre a lousa 8,8:1 no claro e 10,2:1 no escuro, regra em giz suave 7,0:1 e 6,6:1, resposta em giz amarelo 7,1:1 e 7,9:1. A moldura é decorativa e não delimita um controle. Os três pares de giz estão registrados na checagem de contraste, que aprova 49 pares por tema.

## Stack proposta para a etapa de site · aguarda confirmação

A proposta reaproveita a base já implementada. A confirmação nesta etapa se refere às novas páginas.

| Escolha | Motivo |
| --- | --- |
| Vue 3 + Vite | Reaproveita a interface existente e gera arquivos estáticos sem exigir um servidor de renderização adicional. |
| CSS nativo + tokens em JSON | Compartilha os mesmos valores entre a calculadora e a marca com pouco código e dependências. |
| Vue Router, se as páginas ganharem URLs distintas | Permite ligação direta entre páginas e navegação pelo histórico do navegador. |
| MathLive | Mantém a edição visual de expressões no frontend. |
| FastAPI + PostgreSQL | Mantém a matemática e o histórico no serviço local que já foi testado. |
| Docker Compose | Sobe os serviços existentes com um comando e mantém o histórico em volume. |
| Playwright + GitHub Actions | Verifica os fluxos no Chromium e mantém as checagens reproduzíveis. |

Início, Sobre e Contato entram só após aprovação da marca e confirmação da stack. Outras páginas dependem do conteúdo aprovado. Na construção, siga o fluxo visual abaixo e atualize este guia com as decisões tomadas.

## Fluxo visual do frontend

1. Use [Cue Design](https://www.cuedesign.space/) e o [Cue Kit gratuito](https://kit.cuedesign.space/) para selecionar referências de composição, material e interação. Adapte os princípios ao Vue. A abertura é a sala de aula: o título fica em HTML sobre a parede, e o professor fica de pé no piso.
2. Use [tweakcn](https://tweakcn.com/) para explorar temas. Importe brand/tweakcn.css como ponto de partida. Se aprovar uma mudança, revise o papel de cada cor e transcreva os valores para frontend/src/tokens.json. Rode node scripts/build-brand.mjs para regenerar a exportação, os tokens CSS e a demo. O CSS de tweakcn nunca é fonte de estilo da aplicação. As famílias azul e grafite continuam sendo a base.
3. Use [Better Interface](https://www.ui-skills.com/skills/jakubkrehel/better-interface) para revisar acessibilidade, layout, voz, tipografia, cor, acabamento e movimento na tela renderizada. A revisão usa as skills better-* locais, instaladas de https://github.com/jakubkrehel/skills no commit 0a657ea. Use Playwright para comprovar os fluxos e verificar os dois temas.

Cue e tweakcn são ferramentas de design. A aplicação usa componentes Vue e CSS nativo, sem instalar React, shadcn ou uma biblioteca de animação para essas referências. Use ilustrações próprias empacotadas em tamanho adequado, com dimensões fixadas e texto alternativo apenas quando a imagem transmitir informação. O professor aparece num esmaecimento de 700 ms, a resposta entra na lousa como um carimbo de giz em 700 ms, e o indicador de tema usa transições de 180 ms. A sala fica no alto da página, e o caderno e o diário de aulas ficam lado a lado na mesa abaixo dela, empilhados em telas estreitas. A página mantém a margem de 16 px e não desliza na horizontal. Os estados ficam imediatamente disponíveis com movimento reduzido.

## Fluxo de trabalho

- Proteja `main` no GitHub. Exija PR e aprovação dos checks `verificar` e `banco` antes de mesclar. A configuração remota é uma regra do repositório, separada da existência do workflow.
- Abra uma branch por tarefa com `feat/`, `fix/` ou `docs/`. Exemplo: `feat/identidade-visual`.
- Use Conventional Commits em português no imperativo. Exemplos: `feat: adicione os temas da calculadora`, `fix: corrija o contraste do campo`, `docs: descreva os tokens`.
- No PR, inclua **Resumo**, **O que mudou**, **Como testar** e **Capturas**. Em mudanças visuais, anexe desktop e celular nos dois temas. Registre as checagens de teclado e de contraste que se aplicam.
