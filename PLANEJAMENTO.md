# Math Solver Platform

Calculadora local para portfólio com editor visual de expressões, cálculo no backend e explicação passo a passo gerada por regras matemáticas. Sem IA no produto, sem custos por chamada e sem deploy.

## Escopo inicial

- Vue para entrada de expressões e apresentação de resultado, passos e histórico.
- FastAPI para validar e interpretar expressões com quatro operações, parênteses e potências.
- PostgreSQL para histórico e passos estruturados, utilizando JSONB onde adequado.
- Docker Compose para executar os serviços localmente.
- Playwright para testar o fluxo completo no navegador.
- Mensagens claras para entradas inválidas e divisão por zero.

## Decisões a implementar

O backend será a autoridade do cálculo e dos passos. Expressões não devem ser executadas como código Python. Regras de precisão, limites e sintaxe serão definidas junto aos testes. O histórico deve sobreviver à reinicialização dos containers. O projeto deve funcionar com recursos modestos.

## Ferramentas de trabalho

Usar Superpowers para planejamento e revisão, Ponytail para manter o escopo enxuto, Cue Design, tweakcn e Better Interface para o trabalho visual em Vue e Graphify local para navegar pelo código quando houver material. Playwright verificará os fluxos principais. A seleção de ferramentas e instalação dependem da disponibilidade na sessão do Codex.

## Ordem de implementação

1. Definir e testar a gramática, precisão e representação dos passos.
2. Implementar API, cálculo seguro e persistência.
3. Criar editor Vue e interface acessível e responsiva.
4. Integrar serviços pelo Docker Compose.
5. Executar testes do cálculo, API e fluxos de navegador.
6. Documentar instalação, limitações e demonstração.
