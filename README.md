# Math Solver Platform

Calculadora local em português para escrever fórmulas, entender a ordem das operações e retomar contas do histórico. A resolução usa regras matemáticas e aritmética exata. O projeto roda em Docker e a aplicação fica disponível apenas no computador.

![Calculadora no desktop em tema escuro, com os passos da conta e a versão editada no histórico](docs/capturas/v1-desktop-escuro.png)

[Desktop claro](docs/capturas/v1-desktop-claro.png) · [Celular claro](docs/capturas/v1-celular-claro.png) · [Celular escuro](docs/capturas/v1-celular-escuro.png)

## Rodar com o pacote Docker

Use Docker com Compose e contêineres Linux em uma máquina x86-64. Entre no GitHub, abra uma execução bem-sucedida da branch `main` e baixe o artefato **math-solver-local-linux-amd64**. O GitHub guarda esses artefatos por 14 dias. Se nenhuma execução recente tiver o artefato, quem tem acesso de escrita gera um novo em **Actions → CI → Run workflow** na `main`. Sem esse acesso, siga a seção Rodar a partir do código. [Execuções do CI na main](https://github.com/AndreLuisdev1/math-solver-plataform/actions/workflows/ci.yml?query=branch%3Amain)

Descompacte o arquivo e execute na pasta que contém `compose.yaml` e `imagens.tar.gz`.

~~~sh
docker image load -i imagens.tar.gz
docker compose up --no-build --pull never -d --wait
~~~

Abra http://localhost:8085. Com o pacote baixado e o Docker em execução, esses comandos usam as imagens do arquivo e funcionam offline. Para encerrar, use `docker compose down`. O volume `history` preserva as contas quando os serviços são recriados.

## Rodar a partir do código

Com Docker e Compose em execução e acesso à internet para o primeiro build, clone o projeto e suba os serviços.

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

A calculadora aceita as quatro operações, parênteses, frações, números negativos, decimais e potências inteiras de −100 a 100. A expressão aceita até 160 caracteres e o histórico exibe as 30 contas mais recentes. Resultados com decimais que terminam em até 18 casas usam vírgula. Nos demais casos, o motor preserva o valor em forma de fração.

A v1 cobre aritmética de uso individual. Equações com incógnitas, gráficos, trigonometria e sincronização entre dispositivos ficam fora desse recorte. [Notação, exemplos e erros](docs/contrato-calculo.md) · [Planejamento](PLANEJAMENTO.md)

## Testar

```sh
docker compose exec backend python -m unittest -v
cd frontend
npm ci
npx playwright install chromium
npm run test:e2e
```

Com a aplicação em execução, o Playwright usa Chromium e um único trabalhador. Se a porta for diferente de 8085, configure `PLAYWRIGHT_BASE_URL`.

## Grafo do código

Quando o CLI do Graphify estiver disponível, execute `graphify extract . --code-only` na raiz com `GRAPHIFY_BACKEND=none`. A saída local fica em `graphify-out/`.

## Integração e entrega contínuas

O GitHub Actions executa `verificar` e `banco` em pull requests para a `main` e em pushes na `main` e em branches `feat/`. O primeiro job procura segredos, audita dependências, constrói a aplicação e executa os testes de cálculo e navegador. O segundo confirma a persistência ao recriar os serviços. [Workflow de CI](.github/workflows/ci.yml)

Na `main`, o job `entregar` empacota o Compose e as três imagens para uso local. O relatório da fase anterior registra as medições no computador de demonstração e a validação de fala ainda pendente no leitor de tela. [Validação de usabilidade e desempenho](docs/validacao-fase-4.md)

### Ensaio da entrega

Usei o artefato da execução da `main` no commit `c1bf5e4`. O pacote rodou em uma pasta com os arquivos extraídos e um volume novo. O Chromium aceitou apenas requisições ao localhost durante a demonstração. Após recriar os contêineres, o histórico devolveu os dois registros com os mesmos resultados e passos. Em um ensaio separado, o HTML, a API e a consulta do histórico responderam dentro de uma rede interna do Docker, isolada da rede externa. [Execução com verificar, banco e entregar aprovados](https://github.com/AndreLuisdev1/math-solver-plataform/actions/runs/47910376108)

SHA-256 de `imagens.tar.gz` no ensaio

```text
394d8700918c89392215ce3340a437c0f4054935da07c813f9ed03ca371412b7
```

## Revisão visual e mapa

O fluxo visual usa [Cue Design](https://www.cuedesign.space/) para referências, [tweakcn](https://tweakcn.com/) para prévia de temas e [Better Interface](https://www.ui-skills.com/skills/jakubkrehel/better-interface) para revisar a tela. O arquivo brand/tweakcn.css pode ser importado no editor. As mudanças aprovadas entram em tokens.json.

O [Floorplan](https://github.com/haydenschmitty/floorplan) descreve o editor, o cálculo, o histórico e o processo de verificação e entrega. Com as skills instaladas localmente em .agents/skills, peça ao Codex para atualizar o mapa ou abra floorplan/index.html. Para iniciar o servidor do mapa, rode node floorplan/serve.mjs. O mapa gerado fica fora do Git.

## Identidade visual

Veja o [DESIGN.md](DESIGN.md) e abra a [demo de marca](brand/demo.html) para comparar os dois temas. Os tokens são definidos em frontend/src/tokens.json. Após npm ci no frontend, rode node scripts/build-brand.mjs na raiz para atualizar os arquivos gerados.
