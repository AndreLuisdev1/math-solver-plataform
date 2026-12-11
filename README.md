# Math Solver Platform

Calculadora local em português para escrever fórmulas, entender a ordem das operações, resolver equações e sistemas, ver o gráfico de uma função e retomar contas do histórico. A resolução usa regras matemáticas e aritmética exata. O projeto roda em Docker e a aplicação fica disponível apenas no computador.

![Calculadora no desktop em tema escuro, com o sistema 2x + 3y = 13 e 3x − 2y = 0 resolvido passo a passo e o gráfico das duas retas](docs/capturas/v3-sistemas-desktop-escuro.png)

[Desktop claro](docs/capturas/v3-sistemas-desktop-claro.png) · [Celular claro](docs/capturas/v3-sistemas-celular-claro.png) · [Celular escuro](docs/capturas/v3-sistemas-celular-escuro.png)

## Rodar a partir do código

Você precisa ter o Docker com Compose instalado e em execução, além de acesso à internet no primeiro build. Clone o projeto e suba os serviços.

~~~sh
git clone https://github.com/AndreLuisdev1/math-solver-plataform.git
cd math-solver-plataform
docker compose up --build -d --wait
~~~

Abra http://localhost:8085. Se a porta estiver ocupada, defina `APP_PORT=8086` em um arquivo `.env` na mesma pasta do `compose.yaml` e acesse http://localhost:8086.

## Demonstração

1. **Uma conta.** Escolha **Usar exemplo** para preencher `(3 + 5) × 2` e selecione **Resolver na lousa**. Os passos são escritos a giz, o resultado é **16**, e a lousa explica por que os parênteses vêm primeiro.
2. **Uma equação.** Limpe o editor e escreva `x² − 5x + 6 = 0`. Pelo teclado, digite `x^2-5x+6=0`: o `^` abre o expoente e o editor o fecha quando você digita o operador seguinte. Também dá para usar os botões **xⁿ** e **=**. Selecione **Resolver na lousa**. A solução é **x = 2 ou x = 3**, com os coeficientes, o discriminante Δ = 1, as duas raízes e a conferência.
3. **O gráfico.** Selecione **Traçar gráfico**. A parábola cruza o eixo x em 2 e 3, os mesmos valores da solução, e o eixo y em 6. Arraste para mover, use os botões **+**, **−** e as setas para aproximar e mudar a vista, e **Restaurar vista** para voltar.
4. **Equação de 3º grau.** Escreva `x^3-6x^2+11x-6=0` e calcule. A solução é **x = 1 ou x = 2 ou x = 3**: a resolução lista os candidatos a raiz racional (±1, ±2, ±3, ±6), testa até achar x = 1, divide o polinômio por (x − 1) com Briot-Ruffini e resolve o quociente como 2º grau. Com `x^3-2=0`, que não tem raiz racional, a solução aparece como **x ≈ 1,259921049895**.
5. **Um sistema.** Selecione **Adicionar equação** e escreva `2x+3y=13` no primeiro campo e `3x-2y=0` no segundo. Calcule: a solução é **x = 2 e y = 3**, por eliminação, com a conferência nas duas equações. **Traçar gráfico** desenha as duas retas e marca o cruzamento em (2, 3). **Remover equação** volta ao campo único.
6. **Funções.** Escreva `sen(x)`, informe `30` em **Valor de x** e calcule. O resultado é **0,5**, com a justificativa de que o seno de 30° vale 0,5. Com `sen(45)`, o resultado aparece como **≈ 0,707106781187**, porque o valor não é racional.
7. **Retomar.** No diário de aulas, escolha **Usar no editor** na equação ou no sistema. O editor recebe `x² − 5x + 6 = 0` de volta, ou os dois campos de um sistema, e uma conta com x devolve também o valor de x e a unidade dos ângulos.
8. **Persistência.** Execute `docker compose down` e suba novamente pelo mesmo método e na mesma pasta. Recarregue a página e selecione a equação ou o sistema para recuperar a resolução salva. Os gráficos não ficam no histórico: eles são desenhados de novo a partir da equação.

## Arquitetura

- **Vue e MathLive** cuidam da edição visual. O frontend transforma a notação do editor em texto aritmético e envia a expressão à API. [Conversão de notação](frontend/src/notation.js)
- **FastAPI e Python** validam os símbolos e aplicam uma gramática explícita. O motor usa `Fraction` para calcular exatamente e gera os passos e as justificativas a partir das operações. [Motor matemático](backend/engine.py)
- **Equações, sistemas e gráficos** têm módulos próprios. O solucionador lê os dois lados como polinômios de até 3º grau e escreve o caminho até a solução. [Equações](backend/equations.py) · [Sistemas](backend/systems.py) O motor de gráficos avalia a função em 800 pontos da janela visível, quebra a linha nas assíntotas e procura as raízes. [Gráficos](backend/plots.py) O desenho é um SVG nativo do Vue. [Componente do gráfico](frontend/src/Graph.vue)
- **PostgreSQL** guarda expressão, resultado e LaTeX para reedição. Os passos usam JSONB, e o volume Docker preserva o histórico. [API e persistência](backend/main.py)
- **Nginx e Docker Compose** servem o frontend e encaminham as chamadas da API na mesma origem. O Compose publica a interface em `127.0.0.1`. [Serviços e rede](compose.yaml)

## Limites

A calculadora aceita as quatro operações, parênteses, frações, números negativos, decimais e potências inteiras de −100 a 100. Também aceita `x` (com o valor informado no campo ao lado do editor), `π`, `sen`, `cos` e `tan`, com ângulos em graus ou radianos. Valores que não são racionais, como sen 45° ou π, aparecem com 12 casas decimais e o sinal `≈`. A expressão aceita até 160 caracteres e o histórico exibe as 30 contas mais recentes. Resultados com decimais que terminam em até 18 casas usam vírgula. Nos demais casos, o motor preserva o valor em forma de fração.

Uma expressão com sinal de igual vira uma equação: resolvemos as de 1º, 2º e 3º grau com passos, conferência da solução e os casos sem solução. O botão **Traçar gráfico** desenha `y = f(x)` ou uma equação, com as raízes marcadas, arrastar, aproximar e uma descrição em texto. Os ângulos do gráfico são em radianos e os gráficos não ficam no histórico. O botão **Adicionar equação** abre um segundo campo e transforma o pedido em um sistema 2×2 linear em `x` e `y`, resolvido por substituição ou eliminação, com o gráfico das duas retas e o ponto de cruzamento. Equações de grau 4 ou maior, sistemas maiores, equações com funções e sincronização entre dispositivos ainda não existem. [Notação, exemplos e erros](docs/contrato-calculo.md) · [Planejamento](PLANEJAMENTO.md)

## Testar

```sh
docker compose exec backend python -m unittest -v
cd frontend
npm ci
npm run test:unit
npx playwright install chromium
npm run test:e2e
```

Com a aplicação em execução, o Playwright usa Chromium e um único trabalhador. Se a porta for diferente de 8085, configure `PLAYWRIGHT_BASE_URL`.

## Grafo do código

Quando o CLI do Graphify estiver disponível, execute `graphify extract . --code-only` na raiz com `GRAPHIFY_BACKEND=none`. A saída local fica em `graphify-out/`.

## Integração contínua

O GitHub Actions executa `verificar` e `banco` em pull requests para a `main` e em pushes na `main` e em branches `feat/`. O primeiro job procura segredos, audita dependências, constrói a aplicação e executa os testes de cálculo e navegador. O segundo confirma a persistência ao recriar os serviços. [Workflow de CI](.github/workflows/ci.yml)

Os relatórios registram as verificações de teclado, toque e contraste e as medições no computador de demonstração. [Validação da v1](docs/validacao-fase-4.md) · [Validação da v2](docs/validacao-v2.md) · [Validação da v3](docs/validacao-v3.md)

## Revisão visual e mapa

O fluxo visual usa [Cue Design](https://www.cuedesign.space/) para referências, [tweakcn](https://tweakcn.com/) para prévia de temas e [Better Interface](https://www.ui-skills.com/skills/jakubkrehel/better-interface) para revisar a tela. O arquivo brand/tweakcn.css pode ser importado no editor. As mudanças aprovadas entram em tokens.json.

O [Floorplan](https://github.com/haydenschmitty/floorplan) descreve o editor, o cálculo, o histórico e o processo de verificação e entrega. Com as skills instaladas localmente em .agents/skills, peça ao Codex para atualizar o mapa ou abra floorplan/index.html. Para iniciar o servidor do mapa, rode node floorplan/serve.mjs. O mapa gerado fica fora do Git.

## Identidade visual

Veja o [DESIGN.md](DESIGN.md) e abra a [demo de marca](brand/demo.html) para comparar os dois temas. Os tokens são definidos em frontend/src/tokens.json. Após npm ci no frontend, rode node scripts/build-brand.mjs na raiz para atualizar os arquivos gerados.
