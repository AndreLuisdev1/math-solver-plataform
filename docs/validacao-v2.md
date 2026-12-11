# Validação da v2

Medição de 11 de dezembro de 2026 no mesmo computador da fase 4: Intel Core i5-4590, quatro núcleos, 15,91 GiB de RAM e Windows build 26200. O Docker 29.7.2 reportou quatro CPUs e 7,71 GiB. A aplicação foi construída a partir do commit `112b299` da `main` e rodou em uma instância isolada do Compose, com volume novo e outra porta, enquanto os demais serviços do projeto ficaram parados.

## Percurso e acessibilidade

| Verificação | Resultado |
| --- | --- |
| Equações | O Playwright resolveu equações de 1º e 2º grau, os casos sem solução e as mensagens de erro. Também reabriu uma equação salva pelo histórico e conferiu o botão **=** e a página em 320 px. |
| Gráficos e raízes | A parábola de `y = x² − 5x + 6` mostra as raízes em 2 e 3, as mesmas da solução da equação `x² − 5x + 6 = 0`. A equação traçada dá o mesmo gráfico. |
| Assíntotas | O motor de gráficos quebra a linha em todas as assíntotas de `tan(x)` e nos dois ramos de `1/x`. O navegador confirma um trecho por ramo. |
| Teclado | O Playwright acionou **Aproximar**, **Ver à direita** e **Restaurar vista** com Enter e Espaço, e a descrição do gráfico acompanhou cada mudança de vista. Os botões têm nome acessível e alvo de 44 px. |
| Mouse | O arraste com o mouse move a vista e pede os pontos de novo. O zoom por roda exige Ctrl, para não prender a rolagem da página. |
| Largura | Em 320 px, a página manteve a largura de 320 px e o gráfico ficou dentro das margens de 16 px nos temas claro e escuro. |
| Contraste | O gerador aprovou 46 pares por tema. Os três pares novos cobrem os eixos e rótulos, a curva e os pontos do gráfico. |
| Falhas | Uma resposta 503 do gráfico mantém a tela utilizável e mostra uma mensagem. Uma expressão sem x devolve o foco ao editor. |
| Leitor de tela | O gráfico é exposto como uma imagem com a função como nome e um texto descrevendo raízes, cruzamento com o eixo y e interrupções. O texto também é anunciado em uma região de status. A fala em um leitor de tela real não foi verificada. |
| Toque | O gráfico usa `touch-action: pan-y`, então o gesto vertical rola a página e o horizontal move o gráfico. O arraste por toque não foi exercitado em um celular real. |

Foram executados 47 testes do motor (18 de contas, 15 de equações e 14 de gráficos), 18 testes de unidade do frontend, 36 testes no Playwright, a verificação de contraste e uma verificação de persistência que recriou os serviços. No ensaio final, as três contas gravadas antes de duas recriações dos serviços continuaram no banco com os mesmos resultados e passos. As capturas estão na pasta [capturas](capturas).

## Abertura e consumo

Cinco visitas no Chromium 145 em modo headless, viewport de 1280 × 900, um contexto novo por visita e o mesmo método da fase 4. O endereço usado foi `127.0.0.1`: com `localhost`, o Chromium tenta o IPv6 antes, o Compose publica só em IPv4 e cada visita ganha cerca de 300 ms de espera.

| Medida | Mediana | Faixa nas cinco visitas | Fase 4 |
| --- | ---: | ---: | ---: |
| Primeiro byte do HTML | 20,5 ms | 3,5–137,7 ms | 5 ms |
| Primeiro conteúdo pintado | 300 ms | 256–668 ms | 216 ms |
| Maior conteúdo pintado | 312 ms | 276–680 ms | 220 ms |
| Editor inicializado | 211,5 ms | 178,6–453,5 ms | 342 ms |

Cada visita transferiu 1.329.756 bytes e não solicitou recursos externos. Na fase 4 foram 1.302.767 bytes, ou seja, 26.989 bytes a mais, que vêm do código das equações e do gráfico. O Compose levou 15,58 s para recriar os serviços e passar nos health checks, contra 14,26 s na fase 4. A abertura ficou na mesma ordem de grandeza e abaixo de 700 ms no pior caso, mas o primeiro conteúdo pintado subiu cerca de 80 ms na mediana. As faixas têm um valor alto isolado, provavelmente da visita com o cache frio, e eu não investiguei se a diferença vem do código novo ou da variação entre execuções.

### Tempo da API

Vinte chamadas em sequência feitas pelo navegador, na mesma instância.

| Chamada | Mediana | Faixa |
| --- | ---: | ---: |
| Gráfico de `(x²−5x+6)·sen(x)/(1+x²)+tan(x/3)`, com 800 pontos e a busca de raízes | 16,5 ms | 12,5–76,8 ms |
| Equação `x² − 5x + 6 = 0`, com gravação no banco | 45,5 ms | 34,2–61,6 ms |
| Conta `(3+5)×2`, com gravação no banco | 43,1 ms | 33,6–67,4 ms |

O gráfico não grava nada, e por isso responde em menos da metade do tempo. Do clique em **Traçar gráfico** até a curva aparecer, uma medição levou 184 ms.

## Consumo dos contêineres

O snapshot de `docker stats --no-stream` logo após a subida registrou 64,87 MiB somados, contra 75,29 MiB na fase 4. A CPU reflete aquele instante e inclui os health checks.

| Serviço | Memória | CPU |
| --- | ---: | ---: |
| Frontend | 4,94 MiB | 0,00% |
| Backend | 41,18 MiB | 0,18% |
| PostgreSQL | 18,75 MiB | 3,75% |

Os números de memória são dos contêineres. A máquina virtual do Docker e o navegador também consomem recursos do computador. As medições vêm de um computador, do Chromium em modo headless e de uma instância sem outro uso, então servem de referência e não de garantia para outros ambientes.
