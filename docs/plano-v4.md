# Plano da v4: a sala de aula com o professor 3D

Na v4, a calculadora vira uma sala de aula. Um professor 3D fica ao redor de uma lousa: a conta digitada aparece escrita a giz, passo a passo, e a justificativa de cada passo vira a fala do professor. O percurso continua **escrever → calcular → entender → retomar**. O motor em Python e a API não mudam: a v4 é uma nova apresentação dos mesmos passos.

## Decisões de base

| Tema | Decisão | Motivo |
|---|---|---|
| Personagem | Modelo pronto, sob licença CC0, da Quaternius. Na Fase 14 ficou claro que a versão gratuita do Universal Base Characters só traz corpos sem roupa. As opções passaram a ser o personagem de terno do [Ultimate Modular Men Pack](https://quaternius.com/packs/ultimatemodularcharacters.html) e a personagem de terno do [Ultimate Modular Women Pack](https://quaternius.com/packs/ultimatemodularwomen.html), ambos com 24 animações. Na Fase 15, o pacote masculino veio com glTF por personagem. A cota do Google Drive do autor bloqueou o download anônimo, e o mesmo terno (Business Man, com as 24 animações) foi baixado do poly.pizza, que hospeda os modelos CC0 da Quaternius. | A decisão é sua. A CC0 permite guardar o `.glb` no repositório público e no build sem restrição. O Mixamo fica de fora porque os termos dele não permitem redistribuir os arquivos de animação, e o repositório é público. |
| Animação de escrever | Feita no próprio three.js, girando os ossos do braço sobre a animação parada, enquanto não houver uma animação CC0 de escrita. | Os pacotes trazem andar, parar e gesticular, mas não escrever. |
| Onde o professor fica | Na sala, ao redor da lousa. Ele anda entre posições fixas (mesa, lousa, canto), sem cruzar o resto da página. | A decisão é sua. Andar por cima do conteúdo taparia a conta e o histórico e não caberia em 320 px. |
| Motor 3D | three.js puro dentro de um componente Vue, carregado sob demanda depois da primeira pintura. Sem TresJS. | Uma dependência a menos. As skills `threejs-*` cobrem a API do r186. |
| A lousa | Continua sendo HTML: os passos são texto real escrito com um efeito de giz em SVG, sobre a lousa em perspectiva CSS. O 3D é a moldura e o professor. | O leitor de tela, a seleção de texto, o zoom e o teclado continuam funcionando, e o texto não depende do WebGL. |
| Editor | O campo MathLive continua, como o caderno ou a mesa do professor. A interface de sistemas da v3 (dois campos) é mantida. | A pessoa precisa digitar a conta. |
| Fonte de giz | Shantell Sans (OFL), num subconjunto próprio em WOFF2 com latim e os símbolos das resoluções. O pacote do fontsource corta ≈, ≠, √, π e os subscritos, por isso o subconjunto é gerado a partir da fonte original e versionado em `frontend/src/fonts`. | O DESIGN.md exige fontes locais com `font-display: swap`. |
| Sem movimento e sem WebGL | A lousa mostra todos os passos de uma vez e o professor aparece em uma imagem parada, renderizada a partir do mesmo modelo e incluída no build. Há um botão para pular a animação. | O DESIGN.md exige que todo conteúdo animado exista com movimento reduzido. Navegadores sem WebGL caem no mesmo caminho. |
| Temas | Claro e escuro continuam, com uma paleta de sala de aula transcrita para `frontend/src/tokens.json` depois de explorada no tweakcn. Os 46 pares de contraste são revistos e os da lousa entram como pares novos. | O fluxo de tema do projeto. |
| Desempenho | O modelo comprimido com glTF-Transform (meshopt ou Draco, texturas em WebP) fica abaixo de 1,5 MB. O primeiro conteúdo pintado não pode passar de 300 ms de mediana na máquina de medição (hoje 220 ms), porque o 3D só carrega depois. | O computador de demonstração tem GPU integrada. |

## Fase 14 · Direção visual da sala de aula — concluída

[PR #21](https://github.com/AndreLuisdev1/math-solver-plataform/pull/21) e [PR #22](https://github.com/AndreLuisdev1/math-solver-plataform/pull/22) · [Maquete](../brand/sala-de-aula.html). Você aprovou a direção e escolheu o personagem de terno do Ultimate Modular Men Pack.

**Entrega.** Explorar a paleta da sala nos dois temas no tweakcn e transcrever para `tokens.json`. Escolher a fonte de giz, desenhar a composição (lousa, mesa, posição do professor, editor e histórico) em desktop e em 320 px e atualizar o DESIGN.md. Baixar os pacotes da Quaternius, conferir formatos, triângulos e animações e escolher o professor com você.

**Aceite.** Você aprova a paleta, a composição e o personagem. O `build-brand --check` passa com os pares novos da lousa. O DESIGN.md descreve a sala, o professor, o movimento reduzido e o novo papel do painel de resolução.

## Fase 15 · Cena 3D e professor parado — concluída

[PR #23](https://github.com/AndreLuisdev1/math-solver-plataform/pull/23). A abertura virou a sala, com o professor de pé no piso. O modelo tem 6.634 triângulos e seis animações e pesa 500 KB (281 KB com gzip). O three.js vem num pedaço separado de 165 KB com gzip. Em `127.0.0.1`, a mediana do primeiro conteúdo pintado ficou em 200 ms em 10 visitas, e a cena fica pronta em 690 ms. Os detalhes estão na seção Cena 3D do [DESIGN.md](../DESIGN.md).

**Entrega.** Componente Vue com o three.js carregado sob demanda: sala, luz, câmera e o professor na animação parada. O `.glb` é comprimido no build, com o tamanho registrado. A imagem parada do professor é gerada a partir do modelo. A cena para de renderizar fora da tela e com a aba oculta, e a alternativa sem WebGL e com movimento reduzido funciona.

**Aceite.** A página abre com a mesma estrutura de antes e o professor aparece depois, sem deslocar o layout. O Playwright confirma o caminho com WebGL e o caminho com movimento reduzido. A medição de abertura respeita o limite de 300 ms. Todos os testes atuais continuam passando.

## Fase 16 · A lousa e a escrita a giz — concluída

[PR #24](https://github.com/AndreLuisdev1/math-solver-plataform/pull/24). A lousa entrou na sala no lugar do painel de resolução, e o editor e o histórico foram para a mesa abaixo dela, com os nomes da maquete: Caderno, **Resolver na lousa** e Diário de aulas. A navegação entre os painéis no celular saiu. Os testes de conteúdo do Playwright rodam com movimento reduzido e leem a lousa pronta. A escrita animada tem a própria suíte, em `lousa.spec.js`. Os detalhes estão na seção Lousa do [DESIGN.md](../DESIGN.md).

**Entrega.** A resolução vira a lousa: cada passo da API é escrito a giz em sequência, com a regra, a igualdade e a justificativa. A resposta final fica destacada na lousa. Equações, sistemas e contas usam o mesmo componente. Com movimento reduzido, tudo aparece de uma vez.

**Aceite.** `2x + 3 = 11` escreve os três passos na ordem e termina em `x = 4`. O texto da lousa é o mesmo da API, legível por leitor de tela e selecionável. O botão de pular mostra tudo na hora. A lousa cabe em 320 px sem rolagem horizontal, nos dois temas.

## Fase 17 · Professor animado e sincronizado — em revisão

O professor anda até a lousa, mexe o braço no início de cada linha, aponta a resposta e volta. Ele reage a erros de entrada, e uma legenda mostra a explicação do passo. A sequência e a sincronia do braço (menos de 250 ms de diferença) são verificadas no Playwright com o WebGL do SwiftShader. A fluidez numa GPU integrada precisa da sua conferência num navegador comum. Os detalhes estão na seção Professor animado do [DESIGN.md](../DESIGN.md).

**Entrega.** O professor anda até a lousa quando o cálculo começa, escreve a cada passo, aponta a resposta final, reage a um erro de entrada e volta ao lugar. As falas mostram a justificativa de cada passo em balão ou legenda. As animações se misturam sem cortes, e um novo cálculo interrompe a aula anterior com elegância.

**Aceite.** O movimento do braço acompanha o início de cada linha escrita. Um erro mostra a mensagem de correção e a reação, com o foco no editor como hoje. Com movimento reduzido não há caminhada nem escrita animada. O Playwright cobre a sequência de estados. O uso numa GPU integrada fica fluido, e você confirma isso num navegador comum, porque o Chromium headless renderiza o WebGL por software.

## Fase 18 · Fechar a v4

**Entrega.** README com a demonstração nova e capturas nos dois temas, `docs/validacao-v4.md` com as medições de abertura, tamanho do modelo e memória e as licenças do modelo e da fonte registradas.

**Aceite.** Seguir o README permite resolver uma conta, ver o professor escrever na lousa e retomar do histórico após recriar os serviços. Os checks `verificar` e `banco` passam na `main`.

## Fora da v4

Voz e sincronia labial do professor, personagem próprio ou encomendado, o professor andando pela página inteira, gráficos 3D, sistemas 3×3 e equações de grau 4 ou maior.

## Perguntas abertas

1. **Estilo:** sala low-poly e colorida, combinando com os modelos da Quaternius, ou mais sóbria, como uma lousa verde realista?
2. **O painel atual:** a lousa substitui o painel de resolução de vez, ou fica uma opção "modo clássico" para quem prefere a tela antiga? A proposta é substituir, com o modo sem movimento como alternativa.
3. **Falas:** a justificativa aparece em um balão perto do professor ou como legenda embaixo da lousa? A proposta é legenda, que é mais legível no celular.
