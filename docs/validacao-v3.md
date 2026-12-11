# Validação da v3

Medição de 11 de dezembro de 2026 no mesmo computador das fases anteriores: Intel Core i5-4590, quatro núcleos, 15,91 GiB de RAM e Windows build 26200. O Docker 29.7.2 reportou quatro CPUs e 7,71 GiB. A aplicação foi construída a partir do commit `873a452` da `main` e rodou em uma instância isolada do Compose, com volume novo e outra porta, enquanto os serviços do projeto ficaram parados. Outros contêineres de outros projetos estavam em execução no computador.

## Percurso e acessibilidade

| Verificação | Resultado |
| --- | --- |
| Equações de 3º grau | O Playwright resolveu `x³ − 6x² + 11x − 6 = 0` (raízes 1, 2 e 3, com candidatos, Briot-Ruffini e conferência), `x³ − 8 = 0` (uma raiz real), `x³ − 2 = 0` e `x³ − 3x + 1 = 0` (raízes aproximadas, sem conferência). O limite agora é o 3º grau e `x⁴ = 16` mostra a mensagem. A resolução cabe em 320 px. |
| Sistemas | O Playwright resolveu sistemas por substituição (`x + y = 5` e `x − y = 1`) e por eliminação (`2x + 3y = 13` e `3x − 2y = 0`), além de um sistema sem solução e outro com infinitas soluções. |
| Gráfico das retas | O gráfico traça as duas retas e marca o cruzamento em (2, 3), o mesmo par da solução. A descrição para leitor de tela cobre cruzamento, retas paralelas, mesma reta e cruzamento fora da janela. |
| Editor | **Adicionar equação** foca o segundo campo, e **Remover equação** volta ao campo único. O botão **y** insere no campo em foco. Um erro foca a equação que precisa de correção e marca só ela com `aria-invalid`. Pelo teclado, Tab, Enter e a digitação bastam para resolver um sistema. |
| Histórico | **Usar no editor** num sistema salvo recria os dois campos. Depois de recriar os serviços, o sistema e a equação de 3º grau voltaram com o mesmo resultado e o mesmo número de passos (5 e 9). |
| Largura | Em 320 px, a página manteve a largura de 320 px com dois campos, o resultado e o gráfico, nos temas claro e escuro. |
| Contraste | O gerador aprovou 46 pares por tema. A v3 não criou tokens novos. |
| Leitor de tela | O resultado do sistema é anunciado como "Solução: x = 3 e y = 2" e a descrição do gráfico fica em uma região de status. A fala em um leitor de tela real não foi verificada. |
| Toque | O arraste por toque no gráfico não foi exercitado em um celular real. |

Foram executados 81 testes do motor (18 de contas, 26 de equações, 21 de gráficos e 16 de sistemas), 20 testes de unidade do frontend, 48 testes no Playwright, a verificação de contraste e a verificação de persistência, que recriou os serviços. Os testes rodaram na instância isolada. O ensaio da demonstração do README também rodou nela, com volume novo: digitou pelo teclado as equações de 2º e 3º grau, o sistema, o gráfico e `sin(x)` com x = 30, recriou os serviços e reabriu cada item do histórico. As capturas estão na pasta [capturas](capturas).

## Abertura e consumo

Cinco visitas no Chromium 145 em modo headless, viewport de 1280 × 900, um contexto novo por visita e o mesmo método das fases 4 e 9, usando `127.0.0.1`. O histórico tinha 5 itens.

| Medida | Mediana | Faixa nas cinco visitas | v2 |
| --- | ---: | ---: | ---: |
| Primeiro byte do HTML | 4,1 ms | 3–15,4 ms | 20,5 ms |
| Primeiro conteúdo pintado | 220 ms | 200–232 ms | 300 ms |
| Maior conteúdo pintado | 228 ms | 216–248 ms | 312 ms |
| Editor inicializado | 147,7 ms | 132–161,8 ms | 211,5 ms |

Cada visita transferiu 1.314.437 bytes e não solicitou recursos externos, contra 1.329.756 na v2. A v3 acrescentou código (3º grau, sistemas e a interface do segundo campo), então a diferença para menos deve vir do tamanho do histórico entregue, que era menor nesta medição. Não isolei essa causa. Os tempos de abertura ficaram abaixo dos da v2 e na mesma faixa da fase 4 (216 ms de primeiro conteúdo pintado). Isso sugere que o aumento visto na v2 vinha da variação entre execuções e da carga da máquina, e não do código das equações. Não repeti a medição da v2 para confirmar.

O Compose levou 19,5 s, 19,9 s e 19,6 s para recriar os serviços e passar nos health checks, contra 15,58 s na v2 e 14,26 s na fase 4. Esse tempo ficou cerca de 4 s maior e eu não investiguei a causa. A máquina tinha outros contêineres em execução, o que pode contribuir.

### Tempo da API

Vinte chamadas em sequência feitas pelo navegador, na mesma instância.

| Chamada | Mediana | Faixa |
| --- | ---: | ---: |
| Gráfico de `(x²−5x+6)·sen(x)/(1+x²)+tan(x/3)`, com 800 pontos e a busca de raízes | 13 ms | 11,8–34 ms |
| Gráfico do sistema `2x+3y=13; 3x−2y=0` | 5,9 ms | 5,3–7,1 ms |
| Conta `(3+5)×2`, com gravação no banco | 34,7 ms | 32,1–62,4 ms |
| Equação `x² − 5x + 6 = 0`, com gravação no banco | 39,5 ms | 30,6–48,5 ms |
| Equação `x³ − 6x² + 11x − 6 = 0` (raiz racional), com gravação | 34,8 ms | 32,2–53,8 ms |
| Equação `x³ − 3x + 1 = 0` (raízes numéricas), com gravação | 34,5 ms | 31,6–43,7 ms |
| Sistema `2x+3y=13; 3x−2y=0`, com gravação | 35,1 ms | 31,9–43,5 ms |

O tempo das chamadas com gravação é dominado pelo banco, e o motor de 3º grau e de sistemas não altera a ordem de grandeza. Do clique em **Traçar gráfico** até a curva aparecer, uma medição levou 86 ms, e até as duas retas e o cruzamento aparecerem, 75 ms.

## Consumo dos contêineres

O snapshot de `docker stats --no-stream` registrou 64,01 MiB somados, contra 64,87 MiB na v2. A CPU reflete aquele instante.

| Serviço | Memória | CPU |
| --- | ---: | ---: |
| Frontend | 4,82 MiB | 0,00% |
| Backend | 40,29 MiB | 0,21% |
| PostgreSQL | 18,9 MiB | 0,04% |

Os números de memória são dos contêineres. A máquina virtual do Docker e o navegador também consomem recursos do computador. As medições vêm de um computador, do Chromium em modo headless e de uma instância sem outro uso do aplicativo, então servem de referência e não de garantia para outros ambientes.
