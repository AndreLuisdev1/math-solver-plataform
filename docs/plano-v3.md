# Plano da v3: equações de 3º grau e sistemas de equações

A v3 continua com o percurso **escrever → calcular → entender → retomar**. O motor em Python segue como única fonte de verdade e os passos continuam explicados em português. A aplicação segue local, via Docker Compose, sem IA e sem serviços pagos.

## Decisões de base

| Tema | Decisão | Motivo |
|---|---|---|
| Equações de 3º grau | Procurar raízes racionais (teorema da raiz racional), fatorar com Briot-Ruffini e resolver o quociente como 2º grau. Sem raiz racional, usar o método de Cardano ou o trigonométrico e mostrar as raízes com `≈`. | Mantém a exatidão sempre que ela existe e cobre `x³ − 2 = 0` sem esconder que o valor é aproximado, como já fazemos com irracionais. |
| Polinômio | Estender o polinômio de `equations.py` de `(c0, c1, c2)` para até o grau 3. A mensagem de limite passa a dizer "até o 3º grau". | Menor mudança: os passos de 1º e 2º grau não mudam. |
| Sistemas | Somente **2×2 lineares**, com as incógnitas `x` e `y`. Passos por **substituição** quando uma incógnita já tem coeficiente 1 ou −1, e por **eliminação** nos demais. Detecta sistema impossível e indeterminado. | Cobre o caso didático comum sem exigir uma terceira incógnita nem escalonamento. |
| Entrada de sistemas | Um campo do editor por equação. O botão **Adicionar equação** cria o segundo campo. Não há notação nova. | Cada linha continua sendo uma equação normal que o MathLive já escreve. |
| API | O mesmo `POST /api/calculations`. As equações de um sistema vão separadas por `;` em `expression`. Com `;`, o servidor resolve como sistema e grava `kind = system`. O frontend junta os campos antes de enviar e separa de novo ao reaproveitar do histórico. | Evita endpoint novo e coluna nova. O `kind` já existe. |
| Gráficos | `POST /api/plots` passa a aceitar um sistema e traça as duas retas, marcando a interseção. Para 3º grau, o gráfico atual já serve e as raízes batem com a resolução. | O gráfico confirma visualmente a solução, que é o objetivo da v2. |
| Exatidão | `Fraction` em tudo. Só raízes irracionais de 3º grau são aproximadas, com 12 casas e `≈`. | Segue o contrato atual. |

## Fase 10 · Equações de 3º grau — concluída

[PR #16](https://github.com/AndreLuisdev1/math-solver-plataform/pull/16)

**Entrega.** Resolver `x³ − 6x² + 11x − 6 = 0` com passos em português: levar tudo para um lado, listar os candidatos a raiz racional, testar até achar uma, fatorar por Briot-Ruffini e resolver o quociente de 2º grau. Cobrir raiz dupla, raiz tripla, uma raiz real e três raízes reais. Sem raiz racional, calcular pelo método trigonométrico ou por Cardano e marcar com `≈`. Conferir cada solução substituindo na equação original. O histórico guarda `kind = equation` e **Usar no editor** funciona.

**Aceite.** `x³ − 6x² + 11x − 6 = 0` dá `x = 1`, `x = 2` ou `x = 3`. `x³ − 8 = 0` dá `x = 2` com a nota de que as outras raízes não são reais. `x³ − 2 = 0` dá `x ≈ 1,259921049895`. `x³ = 0` dá `x = 0`. Termos fora do 3º grau, como `x⁴`, devolvem HTTP 422 com "Só resolvemos equações até o 3º grau.". Os testes do motor e do Playwright cobrem os casos e as equações de 1º e 2º grau continuam com os mesmos passos. Raízes aproximadas não são conferidas por substituição, como já era no 2º grau.

## Fase 11 · Sistemas 2×2 no motor e na API — concluída

[PR #17](https://github.com/AndreLuisdev1/math-solver-plataform/pull/17)

**Entrega.** Novo módulo `backend/systems.py`. Aceita duas equações lineares em `x` e `y` e devolve a solução com os passos de substituição ou de eliminação, a conferência nas duas equações e a classificação (única, impossível, indeterminado). Integra em `main.py` pelo separador `;`.

**Aceite.** `x + y = 5; x − y = 1` dá `x = 3` e `y = 2`. `2x + 3y = 12; x − y = 1` dá `x = 3` e `y = 2` com os passos escolhidos. `x + y = 1; x + y = 2` explica que não há solução. `2x + 2y = 2; x + y = 1` explica que há infinitas soluções. Equação com incógnita ausente, termos de grau 2 ou três equações devolvem HTTP 422 com mensagem clara. Os testes do motor cobrem os casos e `check-storage` confirma que o sistema persiste.

## Fase 12 · Interface de sistemas e gráfico das retas — concluída

[PR #18](https://github.com/AndreLuisdev1/math-solver-plataform/pull/18)

**Entrega.** Botão **Adicionar equação** (e **Remover equação**), com um editor por equação e rótulos acessíveis ("Equação 1", "Equação 2"). Com duas equações, o campo de valor de x e o seletor de ângulos saem da tela, porque não valem para sistemas. A resolução mostra a solução em `x` e `y`. **Traçar gráfico** desenha as duas retas e marca a interseção. O histórico mostra o sistema inteiro e **Usar no editor** recria os dois campos. A tela funciona a 320 px, nos dois temas e com movimento reduzido.

**Aceite.** Pelo teclado e pelo mouse, é possível escrever `x + y = 5` e `x − y = 1`, resolver e ver o gráfico com a interseção em `(3, 2)`. Recarregar a página e escolher o sistema no histórico recria os dois campos. O Playwright cobre o percurso, os contrastes dos dois temas passam e, se for preciso um token novo, ele entra em `frontend/src/tokens.json`.

## Fase 13 · Fechar a v3

**Entrega.** Atualizar o README e `docs/contrato-calculo.md` com a demonstração e os limites novos, tirar capturas nos dois temas, medir de novo abertura e consumo e registrar em `docs/validacao-v3.md`, no mesmo formato da validação da v2.

**Aceite.** Seguir apenas o README permite resolver uma equação de 3º grau e um sistema, traçar o gráfico e recuperar ambos do histórico após recriar os serviços. Os checks `verificar` e `banco` passam na `main`.

## Fora da v3

Sistemas 3×3 ou maiores, sistemas com equação de 2º grau, equações de grau 4 ou maior, funções dentro de equações, gráficos no histórico, derivadas e integrais, gráficos 3D, sincronização e contas de usuário.

## Perguntas abertas

1. **Ordem:** 10 → 11 → 12 segue as dependências (o sistema precisa do motor antes da interface). Prefere começar pelos sistemas?
2. **Passos de 3º grau sem raiz racional:** mostrar a fórmula de Cardano completa ou só dizer que a raiz foi calculada numericamente, com a conferência? A proposta é a segunda opção, por ser mais curta e verificável.
3. **Gráfico do sistema:** a Fase 12 inclui o gráfico das retas. Se quiser uma entrega menor, ele sai e vira item da v4.
