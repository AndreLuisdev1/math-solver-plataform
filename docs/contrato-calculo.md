# Contrato de cálculo

No editor, use números inteiros, decimais com vírgula ou ponto, sinais, parênteses, as quatro operações, frações empilhadas e potências. O MathLive gera LaTeX e o frontend converte esse subconjunto em texto aritmético. A API recebe o texto no campo expression de um JSON enviado por POST a /api/calculations.

A API aceita multiplicação por *, × ou ·, divisão por / ou ÷ e subtração por hífen ou −. Potências usam ^. Use um operador explícito entre os valores. Espaços e tabulações separam tokens. O motor aplica potências da direita para a esquerda e calcula a potência antes do sinal unário. Multiplicação e divisão precedem soma e subtração. Operações com a mesma precedência, salvo potências, seguem da esquerda para a direita.

Além dos números, a expressão aceita `x`, `π` (ou `pi`) e as funções `sen` (ou `sin`), `cos` e `tan`. Toda função leva o argumento entre parênteses, como em `sen(30)`. O campo opcional `x` da requisição traz o valor de `x`, um número com vírgula ou ponto. O campo opcional `angle` vale `deg` (graus, o padrão) ou `rad` (radianos) e define a unidade do argumento das funções. Uma conta com `x` e sem o valor devolve HTTP 422.

## Equações

Uma expressão com um único sinal de igual é tratada como equação em x e resolvida pelo mesmo endpoint. A resposta traz `kind` igual a `equation`. O campo `result` guarda a solução (`x = 4`, `x = 2 ou x = 3`, `Sem solução`, `Sem solução real` ou `Qualquer número real`) e `steps` traz o caminho com as justificativas. Os campos `x` e `angle` da requisição são ignorados e as equações guardam esses dois valores como nulos. Contas guardam `kind` igual a `calculation`, e registros anteriores à v2 têm `kind` nulo.

As equações aceitam números, `x`, parênteses, as quatro operações e potências inteiras. Diferente das contas, aqui o produto pode ser implícito entre um número, `x` ou parênteses, como em `2x`, `3(x+1)` e `(x+1)(x−1)`. Equações de 1º grau seguem o caminho: simplificar os lados, juntar os termos com x, isolar o termo com x, dividir pelo coeficiente e conferir. As de 2º grau usam o discriminante e a fórmula de Bhaskara. As de 3º grau procuram uma raiz racional pelos candidatos p/q, dividem o polinômio por (x − raiz) com Briot-Ruffini e resolvem o quociente como 2º grau. Sem raiz racional, como em x³ − 2 = 0, as raízes vêm do método trigonométrico (três raízes reais) ou do método de Cardano (uma raiz real). Quando as raízes são racionais, o resultado é exato e a solução é conferida. Quando não são, como em x² − 2 = 0, as raízes usam 12 casas decimais e o sinal `≈`, e a conferência não é feita. Raízes repetidas aparecem uma vez só. Equações com coeficientes inteiros acima de 1.000.000 (após tirar os denominadores) pulam a busca de raiz racional e usam o cálculo numérico.

| No editor | Texto para a API | Resultado | Passos principais |
|---|---|---|---|
| 2x + 3 = 11 | 2x+3=11 | x = 4 | 2x = 8 → x = 4 → 11 = 11 |
| 3(x + 1) = 2x + 7 | 3(x+1)=2x+7 | x = 4 | 3x + 3 = 2x + 7 → x + 3 = 7 → x = 4 → 15 = 15 |
| x² − 5x + 6 = 0 | x^2-5x+6=0 | x = 2 ou x = 3 | a = 1, b = -5, c = 6 → Δ = 1 → x₁ = 3 → x₂ = 2 → conferência |
| x + 1 = x + 2 | x+1=x+2 | Sem solução | 1 = 2 → 1 ≠ 2 |
| x² + 4 = 0 | x^2+4=0 | Sem solução real | Δ = -16 → Δ < 0 |

| Entrada ou limite | Comportamento esperado |
|---|---|
| Equação de grau maior que 3, como x⁴ = 16 | HTTP 422 com a mensagem “Só resolvemos equações até o 3º grau.” |
| Equação sem x, como 2 = 3 | HTTP 422 com a mensagem “Inclua x na equação para encontrar a solução.” |
| Mais de um sinal de igual ou lado vazio | HTTP 422 pedindo um único sinal de igual e algo dos dois lados. |
| x no denominador, como 1/x = 2 | HTTP 422 com a mensagem “Não dividimos por expressões com x.” |
| sen, cos, tan ou π | HTTP 422 com a mensagem “Equações ainda não aceitam sen, cos, tan nem π.” |

## Sistemas de equações

Duas equações lineares em `x` e `y`, separadas por ponto e vírgula, formam um sistema. O mesmo POST /api/calculations resolve o sistema e a resposta traz `kind` igual a `system`. O campo `expression` guarda as duas equações separadas por `; ` e `result` traz `x = 3 e y = 2`, `Sem solução` ou `Infinitas soluções`. O limite de 160 caracteres vale para o sistema inteiro, e os campos `x` e `angle` da requisição são ignorados.

Cada equação aceita números, `x`, `y`, parênteses, as quatro operações e o produto implícito (`2x`, `3(x+1)`), com termos dos dois lados do igual. Potências só valem com constantes ou com expoente 0 ou 1. O motor escolhe o caminho: se uma equação tem uma só incógnita, resolve essa e leva o valor à outra; se algum coeficiente é 1 ou −1, isola essa incógnita e substitui na outra equação; nos demais casos multiplica as equações para igualar os coeficientes de x e as soma ou subtrai. Quando as retas se cruzam, a solução é exata e conferida nas duas equações originais. Retas paralelas dão `Sem solução` e retas iguais dão `Infinitas soluções`, com a explicação no último passo.

| No editor (uma equação por campo) | Texto para a API | Resultado | Caminho |
|---|---|---|---|
| x + y = 5 e x − y = 1 | x+y=5; x-y=1 | x = 3 e y = 2 | substituição: x = 5 − y → y = 2 → x = 3 |
| 2x + 3y = 13 e 3x − 2y = 0 | 2x+3y=13; 3x-2y=0 | x = 2 e y = 3 | eliminação: 13y = 39 → y = 3 → x = 2 |
| x + y = 1 e x + y = 2 | x+y=1; x+y=2 | Sem solução | 0 ≠ 1 |
| 2x + 2y = 2 e x + y = 1 | 2x+2y=2; x+y=1 | Infinitas soluções | 0 = 0 |

| Entrada ou limite | Comportamento esperado |
|---|---|
| Uma equação só, três equações ou uma delas vazia | HTTP 422 com a mensagem “Escreva duas equações separadas por ponto e vírgula.” |
| Sistema sem x ou sem y | HTTP 422 com a mensagem “Use x e y no sistema para encontrar a solução.” |
| x², x·y ou x no denominador | HTTP 422 com a mensagem “Só resolvemos sistemas de equações de 1º grau, sem potências nem produtos entre x e y.” ou “Não dividimos por expressões com x ou y.” |
| sen, cos, tan ou π | HTTP 422 com a mensagem “Sistemas ainda não aceitam sen, cos, tan nem π.” |

## Gráficos

O botão **Traçar gráfico** envia o texto do editor a POST /api/plots junto da janela visível: `x_min`, `x_max`, `y_min` e `y_max`. A API é só de cálculo: não grava nada e não cria registro no histórico. O frontend desenha as curvas em SVG e pede os pontos de novo quando a pessoa arrasta, aproxima ou afasta o gráfico.

A função pode vir como `y = f(x)` ou apenas `f(x)`. Uma equação com sinal de igual, como `x² − 5x + 6 = 0`, é traçada como a diferença dos lados, então as raízes do gráfico são as soluções da equação. A expressão aceita `x`, `π`, `sen`, `cos`, `tan`, as quatro operações, potências e o produto implícito (`2x`, `2(x+1)`). Os ângulos são sempre em radianos, e o seletor de graus vale só para as contas. A janela precisa ter largura e altura entre 0,000001 e 1.000.000.

Com duas equações separadas por `;`, a API traça as duas retas (uma entrada em `segments` para cada uma, cortadas a uma janela de distância da janela visível) e devolve o ponto `intersection` em `points`, com a legenda `(x, y)`. Retas paralelas ou iguais não têm ponto e a `description` explica o caso. Um cruzamento fora da janela aparece só na descrição. A resposta traz `title` (a função em texto), `segments` (as linhas, como listas de pares x e y), `points` (as raízes e o cruzamento com o eixo y, com `kind`, `x`, `y` e `label`), `description` (um texto em português que também serve ao leitor de tela) e `angle_unit`. O motor avalia 800 pontos, quebra a linha onde a função não existe ou salta de sinal por uma assíntota, como na tangente e em 1/x, e limita os valores muito acima da janela. As raízes são aproximações numéricas, mostradas com até 6 casas decimais.

| No editor | Resultado |
|---|---|
| y = x² − 5x + 6 | Uma curva, raízes em x = 2 e x = 3 e cruzamento em y = 6 |
| x² − 5x + 6 = 0 | O mesmo gráfico: y = x² − 5x + 6 |
| y = tan(x) | Um trecho por ramo, sem ligar os lados de cada assíntota |
| y = 1/x | Dois ramos, sem raízes e sem cruzamento com o eixo y |
| y = x^0,5 | Só para x ≥ 0, onde a raiz existe |
| x + y = 5 e x − y = 1 (duas equações) | Duas retas e o ponto `intersection` com a legenda (3, 2) |

| Entrada ou limite | Comportamento esperado |
|---|---|
| Expressão sem x, como 2 + 3 | HTTP 422 com a mensagem “Inclua x para traçar o gráfico.” |
| y dentro da função, como y = x + y | HTTP 422 pedindo y = ... ou uma equação só com x. |
| Janela vazia, invertida ou acima do limite | HTTP 422 com a mensagem “Use uma janela de visualização válida.” |

O campo opcional latex guarda a notação original do editor, com até 1024 caracteres. O motor calcula a partir de expression. Quando uma conta antiga tem latex nulo, o editor reconstrói a notação a partir da expressão salva.

| No editor | Texto para a API | Resultado | Igualdades na ordem |
|---|---|---|---|
| (3 + 5) × 2 | (3+5)*2 | 16 | 3 + 5 = 8 → 8 × 2 = 16 |
| Fração com 1 + 2 sobre 4 | ((1+2)/(4)) | 0,75 | 1 + 2 = 3 → 3 ÷ 4 = 0,75 |
| 0,1 + 0,2 | 0,1+0,2 | 0,3 | 0,1 + 0,2 = 0,3 |
| 1 ÷ 3 + 1 ÷ 3 | 1/3+1/3 | 2/3 | 1 ÷ 3 = 1/3 → 1 ÷ 3 = 1/3 → (1/3) + (1/3) = 2/3 |
| −2² | -2^(2) | -4 | 2 ^ 2 = 4 → −4 = -4 |
| sen(30) + 1 ÷ 2, em graus | sen(30)+((1)/(2)) | 1 | sen(30°) = 0,5 → 1 ÷ 2 = 0,5 → 0,5 + 0,5 = 1 |
| sen(45), em graus | sen(45) | ≈ 0,707106781187 | sen(45°) ≈ 0,707106781187 |
| x + 7, com x = 3 | x+7 | 10 | x = 3 → 3 + 7 = 10 |

O resultado é exato. Inteiros aparecem sem casas decimais. Um decimal que termina em até 18 casas usa vírgula. Os demais resultados aparecem em forma de fração.

Seno, cosseno e tangente são exatos quando o valor é racional, como sen 30° = 0,5, cos 60° = 0,5 e tan 45° = 1. Isso vale para graus inteiros, e em radianos só para o ângulo 0. Nos demais casos, como sen 45° (√2/2) e sen 20°, e sempre que a conta usa π, o motor aproxima o valor com 12 casas decimais. O passo mostra `≈` em vez de `=` e o resultado começa com `≈`. Os passos seguintes calculam em cima do valor aproximado. Cada passo contém rule e equation. Novos cálculos também incluem explanation, uma justificativa em português gerada pela regra matemática. Registros anteriores podem trazer apenas rule e equation. Uma entrada composta só por um número tem uma lista de passos vazia.

Uma conta aceita retorna HTTP 201 com id, expression, result, steps e created_at. O GET em /api/calculations retorna as 30 contas mais recentes. Erros matemáticos retornam HTTP 422 com uma mensagem no campo detail. Falhas de validação do JSON, como exceder o limite do campo, usam a lista de detalhes do FastAPI. Entradas rejeitadas ficam fora do histórico.

| Entrada ou limite | Comportamento esperado |
|---|---|
| 1/0 | HTTP 422 com a mensagem “Divisão por zero não é permitida.” |
| 1+ | HTTP 422 com a mensagem “Era esperado um número ou uma expressão entre parênteses.” |
| Expressão vazia ou só com espaços | O editor pede uma expressão. O motor exige pelo menos um caractere após aparar os espaços nas extremidades. |
| Mais de 160 caracteres no texto da expressão | O editor informa o limite após a conversão. Se enviada diretamente à API, a entrada recebe HTTP 422. |
| Expoente fracionário, fora de −100 a 100 ou 0 elevado a 0 | HTTP 422 com a mensagem da regra correspondente. |
| x sem valor | HTTP 422 com a mensagem “Informe o valor de x para calcular.” |
| Valor de x que não é um número | HTTP 422 com a mensagem “Digite o valor de x como um número, por exemplo 3 ou -1,5.” |
| tan(90), tan(270) e equivalentes em graus | HTTP 422 com a mensagem “A tangente não existe para este ângulo.” |
| Função sem parênteses, como sen 30 | HTTP 422 com a mensagem “Use parênteses depois de sen, por exemplo sen(30).” |
| Ângulo acima de 1.000.000 | HTTP 422 com a mensagem “Use um ângulo com no máximo 1.000.000.” |
| Multiplicação implícita, como 2x ou 2π | HTTP 422. Escreva o operador, como em 2 × x. |
| Operação intermediária com numerador ou denominador acima de 384 bits | HTTP 422 com a mensagem “O resultado intermediário excede o limite de tamanho.” |

## Onde verificar

- O [teste do motor](../backend/test_engine.py) verifica precedência, precisão, sinais, potências, agrupamento, entradas inválidas e o limite de tamanho. O [teste das equações](../backend/test_equations.py) verifica os passos, as soluções exatas e aproximadas, os casos sem solução e as mensagens de erro.
- O [teste de API e armazenamento](../scripts/check-storage.mjs) verifica o HTTP 201 e os passos da fração agrupada, os erros HTTP 422 e a ausência de novos registros após as rejeições. Em seguida, recria os serviços e confirma que a conta válida permaneceu no banco. Execute em uma instância de teste sem outros envios durante a verificação.
- O [teste dos gráficos](../backend/test_plots.py) verifica as raízes, as quebras nas assíntotas, os domínios, a janela e o tempo de resposta. O [teste da geometria](../frontend/unit/plot.test.js) verifica a vista, o zoom, o arraste e as marcas dos eixos.
- O [teste da notação](../frontend/unit/notation.test.js) verifica a conversão do LaTeX do editor, as mensagens de notação inválida e a reconstrução de contas antigas sem o navegador. Execute com `npm run test:unit` na pasta frontend.
- O [Playwright](../frontend/tests/calculator.spec.js) verifica o texto que o editor envia, os passos exibidos, as mensagens de erro e o histórico pelo navegador.
