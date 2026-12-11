# Plano da v2: equações, gráficos e trigonometria

A v2 continua com o percurso **escrever → calcular → entender → retomar**, agora com uma incógnita, funções trigonométricas e gráficos. O motor em Python segue como única fonte de verdade: o frontend não calcula nada. A aplicação continua local, via Docker Compose, sem IA e sem serviços pagos.

## Decisões de base

| Tema | Decisão proposta | Motivo |
|---|---|---|
| Motor | Estender `backend/engine.py` com a incógnita `x`, constantes (`π`) e funções (`sen`, `cos`, `tan`). Não trocar por uma biblioteca de álgebra. | Os passos explicados em português são o diferencial. Uma biblioteca de álgebra resolve, mas não gera esse raciocínio. |
| Exatidão | Manter `Fraction` para racionais. Valores notáveis de ângulo (0°, 30°, 45°, 60°, 90°...) dão resultado exato. Os demais mostram aproximação decimal, identificada como tal. | O README promete aritmética exata. Seno de 20° não é racional, então a aproximação precisa ser explícita. |
| Unidade de ângulo | Seletor **graus / radianos**, com **graus** como padrão nas contas e **radianos** nos gráficos. | A decisão é sua. Veja as perguntas abertas. |
| Gráficos | O backend calcula os pontos (`POST /api/plots`). O frontend desenha em SVG nativo com Vue, sem biblioteca de gráficos. | Mantém um só motor e respeita a regra de CSS e Vue nativos. |
| Histórico | Uma coluna `kind` (`calculation`, `equation`, `plot`) na tabela existente. Registros antigos têm `kind` nulo e a interface os trata como contas. | Menor mudança que preserva o histórico atual. |
| Editor | Estender `notation.js` para `x`, `=`, `\sin`, `\cos`, `\tan` e `\pi`. | O MathLive já produz esse LaTeX. |

## Fase 6 · Incógnita, constantes e funções — concluída

[PR #11](https://github.com/AndreLuisdev1/math-solver-plataform/pull/11)

**Entrega.** O motor aceita `x`, `π` e as funções trigonométricas em expressões. Avaliar uma expressão com `x` pede um valor para `x`. O frontend converte o novo LaTeX e documenta a notação em `docs/contrato-calculo.md`. Os passos explicam as funções, por exemplo "O seno de 30° vale 1/2".

**Aceite.** `sen(30°) + 1/2` dá `1` com os dois passos explicados. `sen(20°)` mostra o valor aproximado, marcado como tal. Entradas inválidas, como `sen()` ou `x` sem valor, devolvem HTTP 422 com mensagem clara. Os testes do motor, da notação e do Playwright cobrem os casos, e as contas da v1 continuam com o mesmo resultado.

## Fase 7 · Equações — concluída

[PR #12](https://github.com/AndreLuisdev1/math-solver-plataform/pull/12)

**Entrega.** Resolver equações de 1º grau (`2x + 3 = 11`) e de 2º grau (`x² − 5x + 6 = 0`) com passos e justificativas em português. Para o 2º grau, mostrar o discriminante e a fórmula. Detectar e explicar os casos sem solução e com infinitas soluções. O histórico guarda o tipo e permite **Usar no editor**.

**Aceite.** `2x + 3 = 11` mostra "subtraia 3 dos dois lados" e "divida os dois lados por 2" e chega a `x = 4`. `x² − 5x + 6 = 0` chega a `x = 2` e `x = 3`. `x + 1 = x + 2` explica que não há solução. A solução é conferida substituindo-a na equação original.

## Fase 8 · Gráficos — concluída

[PR #13](https://github.com/AndreLuisdev1/math-solver-plataform/pull/13)

**Entrega.** Traçar `y = f(x)` em um painel com eixos, grade, zoom e arraste, pontos de interesse marcados (raízes e interseção com o eixo y) e descrição em texto para leitores de tela. Funções com salto, como `tan`, interrompem a linha na assíntota. O gráfico respeita os dois temas e o movimento reduzido. Equações da Fase 7 podem ser traçadas.

**Aceite.** `y = x² − 5x + 6` mostra a parábola cortando o eixo x em 2 e 3, e esses valores batem com a Fase 7. `y = tan(x)` não liga os ramos nas assíntotas. A navegação funciona só pelo teclado e a 320 px o gráfico cabe sem rolagem da página. O Playwright cobre o percurso.

## Fase 9 · Fechar a v2 — concluída

[Validação da v2](validacao-v2.md) · [README](../README.md)

**Entrega.** Atualizar o README com a demonstração nova, as capturas nos dois temas e os limites. Medir a abertura e o consumo outra vez e registrar em um relatório curto. Decisão: os gráficos não ficam no histórico. A API de gráficos não guarda estado e o gráfico é desenhado de novo a partir da equação ou da função salva.

**Aceite.** Seguir apenas o README permite escrever uma equação, ver os passos, traçar o gráfico a partir dela e recuperar a equação e a resolução após recriar os serviços. Os checks `verificar` e `banco` passam na `main`.

## Fora da v2

Sistemas de equações, equações com mais de uma incógnita, equações de grau 3 ou maior, derivadas e integrais, gráficos 3D, sincronização e contas de usuário.

## Perguntas abertas

1. **Ângulos:** graus como padrão nas contas e radianos nos gráficos, como proposto, ou radianos em tudo?
2. **Idioma das funções:** mostrar `sen` (português) ou `sin`? O MathLive escreve `\sin`, e a proposta é exibir `sen` na resolução.
3. **Ordem:** a sequência 6 → 7 → 8 segue as dependências (o gráfico precisa da incógnita e a equação precisa das funções). Algum item tem prioridade para o portfólio?
