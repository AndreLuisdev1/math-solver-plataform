# Escopo e fases da Math Solver Platform

O objetivo da v1 é permitir que uma pessoa escreva uma conta como faria no papel, entenda a ordem das operações e retome uma conta anterior. O percurso que vamos demonstrar no portfólio é **escrever → calcular → entender → retomar**. O backend responde pelo resultado e pelos passos. A aplicação roda no computador da pessoa, via Docker Compose, sem IA, serviços pagos ou deploy.

## Fase 0 · Primeira versão integrada — concluída

O [PR #1](https://github.com/AndreLuisdev1/math-solver-plataform/pull/1) entregou o editor Vue com MathLive, a API FastAPI e o histórico no PostgreSQL. O motor já resolve as quatro operações, parênteses, frações, decimais, sinais e potências inteiras. Cada operação gera uma regra e uma igualdade. O banco guarda os passos em JSONB, e a interface mostra as 30 contas mais recentes. Selecionar uma conta recupera a resolução salva.

Também já temos temas claro e escuro, tokens em JSON, testes do motor e de navegador, verificação de persistência após recriar os serviços e um workflow que empacota as imagens Docker na `main`. As próximas fases partem dessa base.

## Fase 1 · Tornar o cálculo verificável — concluída

[PR #2](https://github.com/AndreLuisdev1/math-solver-plataform/pull/2)

**Entrega.** Registrar a notação aceita pelo editor e pela API em uma tabela curta de entradas, resultados exatos, passos esperados e erros. Aproveitar os testes existentes de precedência, frações e sinais. Cobrir as lacunas na passagem do editor para o motor e na resposta da API, inclusive entradas incompletas e limites de tamanho. Manter as regras atuais de precisão e os limites publicados no [README](README.md).

**Aceite.** Pelo editor, uma fração com soma no numerador preserva o agrupamento. Pela API, uma conta válida devolve expressão, resultado e passos com HTTP 201. Uma divisão por zero devolve HTTP 422 e não cria registro. Os casos compartilhados entre editor, API e motor concordam no resultado. O roteiro de testes indica onde verificar cada caso.

## Fase 2 · Explicar a ordem das operações — concluída

[PR #3](https://github.com/AndreLuisdev1/math-solver-plataform/pull/3)

**Entrega.** Acrescentar aos passos uma justificativa curta, em português, derivada da regra aplicada. Priorizar os casos em que a ordem muda a resposta, como parênteses, sinais e potências. Mostrar a justificativa junto da igualdade e manter legíveis as resoluções já salvas no formato anterior.

**Aceite.** Em `(3 + 5) × 2`, a resolução explica por que a soma vem primeiro e mostra como o 8 leva a 16. Em `3 + 5 × 2`, ela explica por que a multiplicação vem primeiro e chega a 13. Os testes verificam o motivo e a ordem dos passos. Uma conta anterior à mudança continua abrindo pelo histórico.

## Fase 3 · Retomar e editar uma conta — concluída

[PR #4](https://github.com/AndreLuisdev1/math-solver-plataform/pull/4)

**Entrega.** Acrescentar ao histórico a ação **Usar no editor**, preservando a consulta à resolução salva. Recuperar a notação necessária para editar frações, potências e agrupamentos. Definir como reconstruir a expressão dos registros existentes antes de mudar a persistência.

**Aceite.** Depois de recarregar a página, a pessoa recupera `(3 + 5) × 2`, troca o 2 por 3 e calcula 24. O registro original continua com 16 e a nova conta aparece separadamente. Reabrir uma fração mantém numerador e denominador agrupados. O Playwright cobre o percurso e o teste de banco confirma a persistência.

## Fase 4 · Validar o uso no computador e no celular — concluída

O PR #5 entregou os ajustes de foco, teclado, toque e recuperação de falhas. A verificação com leitor de tela real ficou fora da v1. [PR #5](https://github.com/AndreLuisdev1/math-solver-plataform/pull/5) · [Relatório de validação da fase 4](docs/validacao-fase-4.md)

**Entrega.** Revisar o percurso completo com teclado e toque. Conferir foco, marcação dos anúncios de resultado e de erro, recuperação após falha da API, contraste nos dois temas e movimento reduzido. Medir o tempo de abertura e o consumo dos contêineres na máquina que será usada na demonstração. Registrar as condições e corrigir os problemas observados.

**Aceite.** É possível escrever, corrigir, calcular e reabrir uma conta só pelo teclado. A 320 px, a página mantém margens de 16 px e apenas a bancada desliza horizontalmente. Resultados longos e erros permanecem legíveis nos dois temas. A revisão registra as verificações manuais de acessibilidade, os fluxos cobertos no Playwright e as medições reais de desempenho.

## Fase 5 · Fechar a v1 para o portfólio — concluída

O README reúne a demonstração, as capturas finais e as instruções para rodar a aplicação a partir do código. [Demonstração e execução](README.md)

**Entrega.** Preparar uma demonstração curta que vá da expressão à explicação e à reutilização. Atualizar o README com capturas reais, decisões de arquitetura, limitações e instruções para executar pelo código com Docker. O diferencial desta peça no portfólio é poder conferir a mesma conta na interface, nas regras do motor e nos dados persistidos.

**Aceite.** Em um ambiente local com Docker, seguir apenas o README permite subir a aplicação, concluir a demonstração e recuperar a conta após recriar os serviços. Os checks `verificar` e `banco` passam na `main`. Esse é o ponto de encerramento da v1.

## Limites desta versão

A v1 fica restrita à aritmética exata, ao histórico local e ao uso individual. Equações, gráficos e trigonometria foram entregues na [v2](docs/plano-v2.md). Equações de 3º grau e sistemas 2×2 foram entregues na [v3](docs/plano-v3.md). A sala de aula com o professor 3D segue no [plano da v4](docs/plano-v4.md). Sincronização e contas de usuário ficam para uma decisão posterior. A proposta de páginas Início, Sobre e Contato continua condicionada à aprovação prevista no [DESIGN.md](DESIGN.md). Essas páginas não bloqueiam a entrega da calculadora.

## Como executar o roteiro

- Priorize a fase em andamento e use os critérios de aceite para delimitar o PR.
- Divida cada fase em tarefas com um resultado observável. Use Superpowers para definir e verificar cada tarefa, Ponytail para delimitar a mudança e Graphify local em modo somente código para localizar os módulos envolvidos.
- Para alterações visuais, siga Cue Design, tweakcn e Better Interface conforme o [guia de design](DESIGN.md). Edite os tokens em `frontend/src/tokens.json`, gere os artefatos e valide ambos os temas. Preserve o Playwright no projeto e no CI.
- Abra uma branch por tarefa (`feat/`, `fix/` ou `docs/`). Use Conventional Commits em português no imperativo. No PR, informe fase, resumo, mudanças, como testar e capturas quando houver alteração visual. Siga as regras de proteção da `main` do guia de design.
- Após o merge que satisfizer o aceite de uma fase, atualize o estado neste arquivo e vincule o PR que comprova a entrega.
