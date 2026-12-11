# Math Solver Platform

Ponytail, Superpowers, Graphify e Playwright são parte permanente do fluxo deste projeto.

- Superpowers organiza a definição, a implementação e a verificação. Ponytail orienta a menor mudança que entrega todo o resultado.
- Use Graphify local em modo somente código para navegar pela arquitetura. Preserve a configuração e os testes do Playwright no repositório e no CI.
- No frontend, use Cue Design (Cue Kit gratuito) como referência de composição e interação, tweakcn para explorar os dois temas e Better Interface para revisar a interface renderizada com as skills de domínio. Trabalhe com Vue e CSS nativo.
- Leia o DESIGN.md antes de editar a interface. A fonte dos tokens é frontend/src/tokens.json. Aplique alterações de tema no JSON, execute node scripts/build-brand.mjs e valide os dois temas. brand/tweakcn.css é só uma exportação para o editor, sem vínculo com a aplicação em execução.
- Para a cena 3D, use as skills `threejs-*` em .claude/skills (origem e commit em .claude/skills/THREEJS-SKILLS.md). O three.js e os modelos entram no build, nunca por CDN.
- Não aplique orquestradores visuais concorrentes por padrão. As imagens fazem parte do build e o conteúdo animado também existe com movimento reduzido.
- Use uma branch por tarefa e siga o fluxo de PR do DESIGN.md.
