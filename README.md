# Math Solver Platform

Calculadora local em português para escrever fórmulas, entender a ordem das operações e retomar contas do histórico. A resolução usa regras matemáticas e aritmética exata. O projeto roda em Docker e a aplicação fica disponível apenas no computador.

![Calculadora no desktop em tema escuro, com os passos da conta e a versão editada no histórico](docs/capturas/v1-desktop-escuro.png)

[Desktop claro](docs/capturas/v1-desktop-claro.png) · [Celular claro](docs/capturas/v1-celular-claro.png) · [Celular escuro](docs/capturas/v1-celular-escuro.png)

## Rodar a partir do código

Você precisa ter o Docker com Compose instalado e em execução, além de acesso à internet no primeiro build. Clone o projeto e suba os serviços.

~~~sh
git clone https://github.com/AndreLuisdev1/math-solver-plataform.git
cd math-solver-plataform
docker compose up --build -d --wait
~~~

Abra http://localhost:8085. Se a porta estiver ocupada, defina `APP_PORT=8086` em um arquivo `.env` na mesma pasta do `compose.yaml` e acesse http://localhost:8086.

## Demonstração

1. Escolha **Usar exemplo** para preencher a expressão `(3 + 5) × 2` e selecione **Calcular**.
2. Confira o resultado **16**. A resolução mostra `3 + 5 = 8` e explica por que os parênteses vêm primeiro. Em seguida, mostra `8 × 2 = 16`.
3. No histórico, escolha **Usar no editor** na conta de resultado 16. Troque o 2 por 3 e calcule. O histórico mostra **24** e mantém a conta original com **16**.
4. Execute `docker compose down` e suba novamente pelo mesmo método e na mesma pasta. Recarregue a página e selecione a conta de resultado 24 para recuperar a resolução salva.

## Arquitetura

- **Vue e MathLive** cuidam da edição visual. O frontend transforma a notação do editor em texto aritmético e envia a expressão à API. [Conversão de notação](frontend/src/notation.js)
- **FastAPI e Python** validam os símbolos e aplicam uma gramática explícita. O motor usa `Fraction` para calcular exatamente e gera os passos e as justificativas a partir das operações. [Motor matemático](backend/engine.py)
- **PostgreSQL** guarda expressão, resultado e LaTeX para reedição. Os passos usam JSONB, e o volume Docker preserva o histórico. [API e persistência](backend/main.py)
- **Nginx e Docker Compose** servem o frontend e encaminham as chamadas da API na mesma origem. O Compose publica a interface em `127.0.0.1`. [Serviços e rede](compose.yaml)

## Limites da v1

A calculadora aceita as quatro operações, parênteses, frações, números negativos, decimais e potências inteiras de −100 a 100. Também aceita `x` (com o valor informado no campo ao lado do editor), `π`, `sen`, `cos` e `tan`, com ângulos em graus ou radianos. Valores que não são racionais, como sen 45° ou π, aparecem com 12 casas decimais e o sinal `≈`. A expressão aceita até 160 caracteres e o histórico exibe as 30 contas mais recentes. Resultados com decimais que terminam em até 18 casas usam vírgula. Nos demais casos, o motor preserva o valor em forma de fração.

Uma expressão com sinal de igual vira uma equação: resolvemos as de 1º e 2º grau com passos, conferência da solução e os casos sem solução. O botão **Traçar gráfico** desenha `y = f(x)` ou uma equação, com as raízes marcadas, arrastar, aproximar e uma descrição em texto. Os ângulos do gráfico são em radianos e os gráficos não ficam no histórico. Equações de grau 3 ou maior, sistemas, equações com funções e sincronização entre dispositivos ainda não existem. [Notação, exemplos e erros](docs/contrato-calculo.md) · [Planejamento](PLANEJAMENTO.md)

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

O relatório da fase de usabilidade registra as verificações de teclado, toque e contraste e as medições no computador de demonstração. [Validação de usabilidade e desempenho](docs/validacao-fase-4.md)

## Revisão visual e mapa

O fluxo visual usa [Cue Design](https://www.cuedesign.space/) para referências, [tweakcn](https://tweakcn.com/) para prévia de temas e [Better Interface](https://www.ui-skills.com/skills/jakubkrehel/better-interface) para revisar a tela. O arquivo brand/tweakcn.css pode ser importado no editor. As mudanças aprovadas entram em tokens.json.

O [Floorplan](https://github.com/haydenschmitty/floorplan) descreve o editor, o cálculo, o histórico e o processo de verificação e entrega. Com as skills instaladas localmente em .agents/skills, peça ao Codex para atualizar o mapa ou abra floorplan/index.html. Para iniciar o servidor do mapa, rode node floorplan/serve.mjs. O mapa gerado fica fora do Git.

## Identidade visual

Veja o [DESIGN.md](DESIGN.md) e abra a [demo de marca](brand/demo.html) para comparar os dois temas. Os tokens são definidos em frontend/src/tokens.json. Após npm ci no frontend, rode node scripts/build-brand.mjs na raiz para atualizar os arquivos gerados.
