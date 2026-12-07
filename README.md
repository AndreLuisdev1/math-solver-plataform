# Math Solver Platform

Calculadora local em português com edição visual de fórmulas, cálculo passo a passo e histórico. O editor MathLive roda no Vue. O FastAPI resolve as expressões e o PostgreSQL guarda os passos em JSONB. Toda a execução acontece na máquina.

Consulte o [escopo e as fases de desenvolvimento](PLANEJAMENTO.md) para ver o que já foi entregue, a próxima tarefa e os critérios para concluir a v1.

## Rodar

Com o Docker Desktop em execução, use na raiz do projeto:

```sh
docker compose up --build -d --wait
```

Abra http://localhost:8085. A porta pode ser alterada por `APP_PORT` em um arquivo `.env`. Para encerrar, use `docker compose down`. O volume do banco mantém as contas entre reinicializações.

Experimente `(3 + 5) × 2`. O resultado é `16`, com uma etapa para a soma e outra para a multiplicação. A primeira versão suporta as quatro operações, parênteses, frações, números negativos, decimais e potências com expoentes inteiros de −100 a 100. Resultados são exatos. A saída usa decimal quando ele termina em até 18 casas e fração nos outros casos. Expressões têm até 160 caracteres e a interface mostra as 30 contas mais recentes.

Veja a [notação aceita e o contrato de cálculo](docs/contrato-calculo.md) para exemplos de entradas, passos, erros e limites.

No histórico, selecione uma conta para consultar a resolução ou escolha **Usar no editor** para editar a expressão. Calcular outra vez cria uma nova conta no histórico.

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

O GitHub Actions executa o [workflow de CI](.github/workflows/ci.yml) em pull requests para a main e em pushes na main e em branches feat/. O job verificar procura segredos, audita dependências, constrói a aplicação e executa os testes de cálculo e navegador. O job banco grava uma conta e confirma que os passos sobrevivem à recriação dos serviços.

Depois que os dois jobs passam na main, o job entregar gera o artefato math-solver-local-linux-amd64, com o Compose e as três imagens Docker. Baixe e descompacte o artefato na aba Actions. Com o Docker Desktop em modo de contêineres Linux, rode na pasta extraída:

    docker image load -i imagens.tar.gz
    docker compose up --no-build --pull never -d --wait

Abra http://localhost:8085. A entrega é um pacote para uso no computador, sem publicação de um site.

## Revisão visual e mapa

O fluxo visual usa [Cue Design](https://www.cuedesign.space/) para referências, [tweakcn](https://tweakcn.com/) para prévia de temas e [Better Interface](https://www.ui-skills.com/skills/jakubkrehel/better-interface) para revisar a tela. O arquivo brand/tweakcn.css pode ser importado no editor. As mudanças aprovadas entram em tokens.json.

O [Floorplan](https://github.com/haydenschmitty/floorplan) descreve o editor, o cálculo, o histórico e o processo de verificação e entrega. Com as skills instaladas localmente em .agents/skills, peça ao Codex para atualizar o mapa ou abra floorplan/index.html. Para iniciar o servidor do mapa, rode node floorplan/serve.mjs. O mapa gerado fica fora do Git.

## Identidade visual

Veja o [DESIGN.md](DESIGN.md) e abra a [demo de marca](brand/demo.html) para comparar os dois temas. Os tokens são definidos em frontend/src/tokens.json. Após npm ci no frontend, rode node scripts/build-brand.mjs na raiz para atualizar os arquivos gerados.
