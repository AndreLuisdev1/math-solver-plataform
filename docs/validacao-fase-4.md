# Validação da fase 4

Medição de 7 de dezembro de 2026 no computador de demonstração, com Intel Core i5-4590, quatro núcleos, 15,91 GiB de RAM e Windows build 26200. O Docker 29.7.2 reportou quatro CPUs e 7,71 GiB disponíveis na máquina virtual. A aplicação rodou no Compose em uma instância de teste local.

## Percurso e acessibilidade

| Verificação | Resultado |
| --- | --- |
| Teclado | O Playwright percorreu com Tab a entrada, os símbolos, o envio, a correção de uma divisão por zero e a reabertura no histórico. O foco voltou ao editor no erro de entrada e foi ao título da resolução ao consultar uma conta salva. |
| Falha da API | Respostas 503 simuladas confirmaram que o editor preserva a expressão e o foco para novo envio. O histórico mantém a ação de tentar novamente e move o foco para o título após recuperar a lista. |
| Toque e movimento reduzido | O Chromium emulou toque e executou toques nos botões e um gesto horizontal na bancada, em tema claro e escuro. Com movimento reduzido, a troca de painel é imediata. |
| Largura e zoom | Em 320 px, a margem é de 16 px e a largura da página permanece em 320 px. O resultado de 96 dígitos de 9 elevado a 100 quebra dentro do painel. No zoom de 200% do Chromium, a área útil mediu 344 px e a calculadora resolveu o exemplo sem rolagem horizontal na página. |
| Contraste | O gerador aprovou 43 pares de contraste por tema. As capturas mostram o contorno de foco e a mensagem de divisão por zero no desktop e o resultado longo no celular. |
| Leitor de tela | A árvore de acessibilidade do Chromium expôs os nomes dos controles, o alerta e a atualização “Resultado: 16”. O NVDA 2026.3.2 em modo portátil identificou “Expressão matemática” como campo de edição. A leitura dos anúncios de erro, sucesso e histórico pelo leitor continua pendente. O controle nativo de janela ficou indisponível para completar o percurso em primeiro plano. [Versão do NVDA usada no ensaio](https://www.nvaccess.org/post/nvda-2026-3-2/) |

Foram executados sete testes do motor, 13 testes no Playwright e uma verificação de persistência que recriou os serviços e recuperou a conta salva. As capturas estão na pasta [capturas](capturas).

## Abertura e consumo

As cinco visitas usaram o Chromium 145.0.7632.6 em modo headless, viewport de 1280 × 900, um contexto novo por visita e a mesma instância do Compose já saudável. O tempo do editor vai da navegação até a presença do MathLive inicializado no DOM. FCP é o primeiro conteúdo pintado e LCP é o maior conteúdo pintado observado antes da interação.

| Medida | Mediana | Faixa nas cinco visitas |
| --- | ---: | ---: |
| Primeiro byte do HTML | 5 ms | 3–42 ms |
| Primeiro conteúdo pintado | 216 ms | 196–280 ms |
| Maior conteúdo pintado | 220 ms | 208–296 ms |
| Editor inicializado | 342 ms | 292–397 ms |

Cada visita transferiu 1.302.767 bytes em recursos e não solicitou recursos externos. O Compose levou 14,26 s para recriar os serviços e passar nos health checks, em uma execução com imagens já locais e Docker aberto. Esse número mede a subida dos serviços, enquanto a tabela mede a abertura no navegador.

O snapshot de `docker stats --no-stream` logo após a subida registrou 75,29 MiB somados. A porcentagem de CPU reflete aquele instante de inicialização e inclui os health checks.

| Serviço | Memória | CPU |
| --- | ---: | ---: |
| Frontend | 5,31 MiB | 0,00% |
| Backend | 51,41 MiB | 15,43% |
| PostgreSQL | 18,57 MiB | 0,02% |

Os números de memória são dos contêineres. A máquina virtual do Docker e o navegador também consomem recursos do computador.
