# Contrato de cálculo

No editor, use números inteiros, decimais com vírgula ou ponto, sinais, parênteses, as quatro operações, frações empilhadas e potências. O MathLive gera LaTeX e o frontend converte esse subconjunto em texto aritmético. A API recebe o texto no campo expression de um JSON enviado por POST a /api/calculations.

A API aceita multiplicação por *, × ou ·, divisão por / ou ÷ e subtração por hífen ou −. Potências usam ^. Use um operador explícito entre os valores. Espaços e tabulações separam tokens. O motor aplica potências da direita para a esquerda e calcula a potência antes do sinal unário. Multiplicação e divisão precedem soma e subtração. Operações com a mesma precedência, salvo potências, seguem da esquerda para a direita.

O campo opcional latex guarda a notação original do editor, com até 1024 caracteres. O motor calcula a partir de expression. Quando uma conta antiga tem latex nulo, o editor reconstrói a notação a partir da expressão salva.

| No editor | Texto para a API | Resultado | Igualdades na ordem |
|---|---|---|---|
| (3 + 5) × 2 | (3+5)*2 | 16 | 3 + 5 = 8 → 8 × 2 = 16 |
| Fração com 1 + 2 sobre 4 | ((1+2)/(4)) | 0,75 | 1 + 2 = 3 → 3 ÷ 4 = 0,75 |
| 0,1 + 0,2 | 0,1+0,2 | 0,3 | 0,1 + 0,2 = 0,3 |
| 1 ÷ 3 + 1 ÷ 3 | 1/3+1/3 | 2/3 | 1 ÷ 3 = 1/3 → 1 ÷ 3 = 1/3 → (1/3) + (1/3) = 2/3 |
| −2² | -2^(2) | -4 | 2 ^ 2 = 4 → −4 = -4 |

O resultado é exato. Inteiros aparecem sem casas decimais. Um decimal que termina em até 18 casas usa vírgula. Os demais resultados aparecem em forma de fração. Cada passo contém rule e equation. Novos cálculos também incluem explanation, uma justificativa em português gerada pela regra matemática. Registros anteriores podem trazer apenas rule e equation. Uma entrada composta só por um número tem uma lista de passos vazia.

Uma conta aceita retorna HTTP 201 com id, expression, result, steps e created_at. O GET em /api/calculations retorna as 30 contas mais recentes. Erros matemáticos retornam HTTP 422 com uma mensagem no campo detail. Falhas de validação do JSON, como exceder o limite do campo, usam a lista de detalhes do FastAPI. Entradas rejeitadas ficam fora do histórico.

| Entrada ou limite | Comportamento esperado |
|---|---|
| 1/0 | HTTP 422 com a mensagem “Divisão por zero não é permitida.” |
| 1+ | HTTP 422 com a mensagem “Era esperado um número ou uma expressão entre parênteses.” |
| Expressão vazia ou só com espaços | O editor pede uma expressão. O motor exige pelo menos um caractere após aparar os espaços nas extremidades. |
| Mais de 160 caracteres no texto da expressão | O editor informa o limite após a conversão. Se enviada diretamente à API, a entrada recebe HTTP 422. |
| Expoente fracionário, fora de −100 a 100 ou 0 elevado a 0 | HTTP 422 com a mensagem da regra correspondente. |
| Operação intermediária com numerador ou denominador acima de 384 bits | HTTP 422 com a mensagem “O resultado intermediário excede o limite de tamanho.” |

## Onde verificar

- O [teste do motor](../backend/test_engine.py) verifica precedência, precisão, sinais, potências, agrupamento, entradas inválidas e o limite de tamanho.
- O [teste de API e armazenamento](../scripts/check-storage.mjs) verifica o HTTP 201 e os passos da fração agrupada, os erros HTTP 422 e a ausência de novos registros após as rejeições. Em seguida, recria os serviços e confirma que a conta válida permaneceu no banco. Execute em uma instância de teste sem outros envios durante a verificação.
- O [teste da notação](../frontend/unit/notation.test.js) verifica a conversão do LaTeX do editor, as mensagens de notação inválida e a reconstrução de contas antigas sem o navegador. Execute com `npm run test:unit` na pasta frontend.
- O [Playwright](../frontend/tests/calculator.spec.js) verifica o texto que o editor envia, os passos exibidos, as mensagens de erro e o histórico pelo navegador.
