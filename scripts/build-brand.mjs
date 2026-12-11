import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const read = (path, encoding = 'utf8') => readFile(new URL(path, root), encoding)
const design = JSON.parse(await read('frontend/src/tokens.json'))
const aliases = (values, depth = 2) => Object.entries(values).map(([name, value]) =>
  ' '.repeat(depth) + '--' + name + ': ' + value.replace(/\{([^}]+)\}/g, 'var(--$1)') + ';',
).join('\n')
const css = [
  '/* Gerado por node scripts/build-brand.mjs. Edite tokens.json. */',
  ':root {\n  color-scheme: light;\n' + aliases({
    ...design.primitive, ...design.semantic, ...design.theme.light, ...design.component,
  }) + '\n}',
  ':root[data-theme="dark"] {\n  color-scheme: dark;\n' + aliases(design.theme.dark) + '\n}',
  '@media (prefers-color-scheme: dark) {\n  :root:not([data-theme]) {\n    color-scheme: dark;\n' +
    aliases(design.theme.dark, 4) + '\n  }\n}',
  '@media (prefers-reduced-motion: reduce) {\n  :root { --motion-fast: 0ms; --motion-standard: 0ms; --motion-entrance: 0ms; }\n}',
].join('\n\n') + '\n'

function luminance(color) {
  assert.match(color, /^#[\da-f]{6}$/i)
  const components = color.slice(1).match(/../g).map(hex => {
    const channel = parseInt(hex, 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * components[0] + 0.7152 * components[1] + 0.0722 * components[2]
}

function resolve(values, key, visited = new Set()) {
  assert.ok(Object.hasOwn(values, key), 'Token desconhecido: ' + key)
  assert.ok(!visited.has(key), 'Referência circular: ' + key)
  const reference = values[key].match(/^\{([^}]+)\}$/)
  return reference ? resolve(values, reference[1], visited.add(key)) : values[key]
}

const themes = Object.entries(design.theme).map(([name, values]) => {
  const tokens = { ...design.primitive, ...design.semantic, ...values, ...design.component }
  for (const key of Object.keys(tokens)) resolve(tokens, key)
  const pairs = design.contrast.flatMap(({label, foreground, backgrounds, min}) => backgrounds.map(background => {
    const fg = resolve(tokens, foreground)
    const bg = resolve(tokens, background)
    const levels = [luminance(fg), luminance(bg)].sort((a, b) => b - a)
    const ratio = (levels[0] + 0.05) / (levels[1] + 0.05)
    assert.ok(ratio >= min, [name, label, foreground, background, ratio].join(' / '))
    return { label, foreground, background, fg, bg, ratio, min }
  }))
  return { name, tokens, pairs }
})

const accent = resolve(themes[0].tokens, 'button-bg')
const foreground = resolve(themes[0].tokens, 'color-text')
const symbolPath = 'M22 8H10l6 8-6 8h12'
function mark(x, y, mono = false) {
  return '<g transform="translate(' + x + ' ' + y + ')"><rect width="32" height="32" rx="6" fill="' +
    (mono ? 'currentColor' : accent) + '"/><path d="' + symbolPath +
    '" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>'
}
function wordmark(x, y, anchor, mono = false) {
  return '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor +
    '" fill="' + (mono ? 'currentColor' : foreground) + '" font-family="system-ui, sans-serif" font-size="22" font-weight="600">Math Solver</text>'
}
function logo(viewBox, name, description, content) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + viewBox +
    '" role="img" aria-labelledby="title desc"><title id="title">' + name +
    '</title><desc id="desc">' + description + '</desc>' + content + '</svg>\n'
}
const logos = [
  ['principal', 'Principal', logo('0 0 176 96', 'Math Solver', 'Símbolo sigma azul acima do nome Math Solver', mark(72, 10) + wordmark(88, 76, 'middle'))],
  ['horizontal', 'Horizontal', logo('0 0 195 48', 'Math Solver horizontal', 'Símbolo sigma azul à esquerda do nome Math Solver', mark(8, 8) + wordmark(50, 32, 'start'))],
  ['simbolo', 'Símbolo', logo('0 0 48 48', 'Símbolo do Math Solver', 'Sigma branca em um quadrado azul', mark(8, 8))],
  ['monocromatico', 'Monocromático', logo('0 0 195 48', 'Math Solver monocromático', 'Símbolo e nome Math Solver em uma só cor de tinta', mark(8, 8, true) + wordmark(50, 32, 'start', true))],
]

const fontSpecs = [
  ['Inter Local', 'inter', 'inter-latin-wght-normal.woff2', '100 900'],
  ['Source Serif Local', 'source-serif-4', 'source-serif-4-latin-wght-normal.woff2', '200 900'],
]
const fonts = await Promise.all(fontSpecs.map(async ([family, pkg, file, weight]) => {
  const bytes = await read('frontend/node_modules/@fontsource-variable/' + pkg + '/files/' + file, null)
  return '@font-face{font-family:"' + family + '";src:url(data:font/woff2;base64,' +
    bytes.toString('base64') + ') format("woff2");font-weight:' + weight + ';font-display:swap;}'
}))
const math = await read('frontend/node_modules/mathlive/fonts/KaTeX_Main-Regular.woff2', null)
fonts.push('@font-face{font-family:KaTeX_Main;src:url(data:font/woff2;base64,' + math.toString('base64') + ') format("woff2");font-display:swap;}')
const chalk = await read('frontend/src/fonts/shantell-sans-lousa.woff2', null)
fonts.push('@font-face{font-family:"Giz Local";src:url(data:font/woff2;base64,' + chalk.toString('base64') + ') format("woff2");font-weight:400 600;font-display:swap;}')
const colorGroups = themes.map(({name, pairs}) => '<section><h3>' + (name === 'light' ? 'Claro' : 'Escuro') + '</h3>' +
  '<table><thead><tr><th scope="col">Uso</th><th scope="col">Amostra e valores</th><th scope="col">Contraste</th></tr></thead><tbody>' +
  pairs.map(({label, foreground, background, fg, bg, ratio, min}) => '<tr><th scope="row">' + label +
    '</th><td><span class="sample" style="color:' + fg + ';background:' + bg + '">Aa</span> <code>' +
    fg + ' / ' + bg + '</code><small>' + foreground + ' / ' + background + '</small></td><td>' +
    ratio.toFixed(2).replace('.', ',') + ':1 <small>Mín. ' + min.toFixed(1).replace('.', ',') + ':1</small></td></tr>').join('\n') +
  '</tbody></table></section>').join('\n')
const swatches = Object.entries(design.primitive).filter(([name]) => name.startsWith('p-color-')).map(([name, value]) =>
  '<li><i style="background:' + value + '"></i><code>' + name.slice(8) + '</code><small>' + value + '</small></li>').join('')

const demoStyle = `*{box-sizing:border-box}body{margin:0;background:var(--color-canvas);color:var(--color-text);font:var(--text-body)/var(--leading-body) var(--font-body)}
main{width:min(100% - 2 * var(--page-gutter),var(--layout-width));margin:auto;padding-bottom:var(--p-space-56)}
h1,h2,h3,p{overflow-wrap:anywhere}h1,h2{font-family:var(--font-display);font-weight:var(--weight-title);line-height:var(--leading-title)}
h1{font-size:clamp(var(--text-display-min),7vw,var(--text-display-max));margin:var(--p-space-32) 0 var(--p-space-8)}
h2{font-size:var(--text-result)}h3{font-size:var(--text-subtitle)}section{margin-block:var(--section-gap)}
header,nav,.specimens{display:flex;flex-wrap:wrap;align-items:center;gap:var(--p-space-12)}
header{justify-content:space-between;border-bottom:1px solid var(--color-line);padding:var(--p-space-16) 0}
p,small{color:var(--color-muted)}small{display:block;font-size:var(--text-small)}
a{color:var(--link-fg);text-underline-offset:3px}button,input,select{font:inherit}
button,select,input{min-height:var(--control-target);border:1px solid var(--field-border);border-radius:var(--field-radius);background:var(--field-bg);color:var(--field-fg);padding:var(--p-space-8)}
input{width:100%}button{cursor:pointer}button.primary{background:var(--button-bg);color:var(--button-fg);border-color:var(--button-bg)}
button.primary:hover{background:var(--button-hover)}button.primary:active{background:var(--button-active)}
button.secondary,select{background:var(--button-secondary-bg);color:var(--button-secondary-fg)}
button.secondary:hover{background:var(--button-secondary-hover)}
button:disabled{background:var(--button-disabled-bg);color:var(--button-disabled-fg);cursor:default}
:focus-visible,.focus-example{outline:var(--focus-width) solid var(--focus-ring);outline-offset:var(--focus-offset)}
.layout{display:grid;gap:var(--stack-gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))}
.card{min-width:0;margin:0;background:var(--card-bg);color:var(--card-fg);border:1px solid var(--card-border);border-radius:var(--card-radius);padding:var(--p-space-16);box-shadow:var(--card-shadow)}
.logo-paper{min-height:7rem;display:grid;place-items:center;background:#fff;border-radius:var(--radius-mark);padding:var(--p-space-12)}
.logo-paper img{max-width:100%;height:4.5rem}figcaption{padding-top:var(--p-space-8)}
.swatches{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr));gap:var(--p-space-8);padding:0;list-style:none}
.swatches li{background:var(--card-bg);border-radius:var(--radius-mark);padding:var(--p-space-8);overflow-wrap:anywhere}.swatches i{display:block;height:1.25rem;border:1px solid var(--card-border);border-radius:var(--radius-mark)}
.sample{display:inline-block;padding:var(--p-space-4);border:1px solid var(--card-border);border-radius:var(--radius-mark);margin-right:var(--p-space-4)}
code{font-family:var(--font-code);overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;table-layout:fixed;text-align:left}
th,td{overflow-wrap:anywhere;border-bottom:1px solid var(--color-line);padding:var(--p-space-8);vertical-align:top}table th:last-child,table td:last-child{width:22%}
.alert{padding:var(--p-space-12);border-radius:var(--radius-control);background:var(--alert-bg);color:var(--alert-fg)}
.formula{font-family:var(--font-formula);font-size:var(--text-editor)}.result{color:var(--result-fg);background:var(--result-bg);padding:var(--p-space-12);font:var(--weight-title) var(--text-result) var(--font-display)}
.specimens svg{width:1.25rem;height:1.25rem;vertical-align:middle}.specimens span{display:inline-flex;gap:var(--p-space-4);align-items:center}
@media(max-width:36rem){th,td{padding:var(--p-space-4)}}`
const icons = [
  ['Soma', 'M12 5v14M5 12h14'], ['Subtração', 'M5 12h14'], ['Multiplicação', 'm6 6 12 12M18 6 6 18'],
  ['Divisão', 'M5 12h14m-7-6h.01m-.01 12h.01'],
].map(([label, path]) => '<span><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="' + path + '"/></svg>' + label + '</span>').join('')
const figures = logos.map(([key, label, svg]) => '<figure class="card"><div class="logo-paper"><img src="data:image/svg+xml;base64,' +
  Buffer.from(svg).toString('base64') + '" alt="Math Solver — ' + label + '"></div><figcaption>' + label + '</figcaption></figure>').join('')
const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Guia de marca · Math Solver</title>
<style>${fonts.join('\n')}\n${css}\n${demoStyle}</style>
</head>
<body>
<main>
<header><strong>Math Solver</strong><label>Tema <select id="tema"><option value="">Sistema</option><option value="light">Claro</option><option value="dark">Escuro</option></select></label></header>
<h1>Guia de marca</h1>
<p>Proposta para aprovação. Os componentes e as contas nesta página são exemplos.</p>
<nav aria-label="Seções"><a href="#logos">Logos</a><a href="#paleta">Paleta</a><a href="#tipo">Tipografia</a><a href="#componentes">Componentes</a><a href="#voz">Tom de voz</a></nav>
<section id="logos"><h2>Logos</h2><div class="layout">${figures}</div></section>
<section id="paleta"><h2>Paleta e contraste</h2><h3>Cores primitivas</h3><ul class="swatches">${swatches}</ul><p>Texto com mínimo de 4,5:1. Foco e limites de controles com mínimo de 3:1.</p>${colorGroups}</section>
<section id="tipo"><h2>Tipografia</h2>
<div class="layout"><div class="card"><h3>Inter</h3><small>14 px · ajuda e legendas</small><p>16 px · instruções e texto</p><p style="font-size:var(--text-subtitle)">18 px · título de seção</p></div>
<div class="card"><h3>Source Serif 4</h3><div class="result">36 px · 16</div><p style="font:var(--text-display-min) var(--font-display)">38–72 px · título</p></div>
<div class="card"><h3>KaTeX Main</h3><div class="formula">(3 + 5) × 2 = 16</div><small>24 px · expressões</small></div></div></section>
<section id="componentes"><h2>Componentes</h2><div class="layout">
<section class="card"><h3>Botões e foco</h3><div class="specimens"><button type="button" class="primary">Calcular</button><button type="button" class="secondary">Usar exemplo</button><button type="button" disabled>Calculando</button><button class="secondary focus-example" type="button">Foco visível</button></div></section>
<section class="card"><h3>Campo e alerta</h3><label for="conta">Expressão</label><input id="conta" aria-describedby="ajuda" value="1 ÷ 0"><small id="ajuda">Exemplo de entrada inválida</small><p class="alert">Divisão por zero não é permitida</p></section>
<section class="card"><h3>Card, navegação e link</h3><nav aria-label="Exemplo de navegação"><a href="#componentes" aria-current="location">Calculadora</a><a href="#voz">Guia de voz</a></nav><p>Exemplo de resultado exato</p><div class="result">16</div></section>
<section class="card"><h3>Ícones</h3><div class="specimens">${icons}</div></section>
</div></section>
<section id="voz"><h2>Tom de voz</h2><div class="layout"><article class="card"><h3>Claro</h3><p>Diga: Digite uma expressão.</p><p>Evite: Insira um input para processar.</p></article>
<article class="card"><h3>Preciso</h3><p>Diga: Divisão por zero não é permitida.</p><p>Evite: Ops, algo deu errado!</p></article>
<article class="card"><h3>Didático</h3><p>Diga: Some 3 e 5 antes de multiplicar por 2.</p><p>Evite: Simplifique a conta e pronto.</p></article></div></section>
</main>
<script>document.querySelector('#tema').addEventListener('change', (event) => { const tema = event.target.value; if (tema) document.documentElement.dataset.theme = tema; else document.documentElement.removeAttribute('data-theme'); });</script>
</body>
</html>
`
const logosList = logos.map(([key, , svg]) => ['brand/logos/' + key + '.svg', svg])
const tweakcnRoles = {
  background: 'color-canvas',
  foreground: 'color-text',
  card: 'card-bg',
  'card-foreground': 'card-fg',
  popover: 'card-bg',
  'popover-foreground': 'card-fg',
  primary: 'button-bg',
  'primary-foreground': 'button-fg',
  secondary: 'button-secondary-bg',
  'secondary-foreground': 'button-secondary-fg',
  muted: 'color-field',
  'muted-foreground': 'color-muted',
  accent: 'color-soft',
  'accent-foreground': 'color-soft-text',
  destructive: 'color-danger',
  border: 'color-line',
  input: 'field-border',
  ring: 'focus-ring',
  radius: 'radius-control',
}

const tweakcn = '/* Prévia para tweakcn. Fonte: frontend/src/tokens.json. */\n' +
  themes.map(({ name, tokens }) => (name === 'light' ? ':root' : '.dark') + ' {\n' +
    Object.entries(tweakcnRoles).map(([role, token]) => '  --' + role + ': ' + resolve(tokens, token) + ';').join('\n') +
    '\n}\n').join('\n')

const outputs = [['brand/tweakcn.css', tweakcn], ['frontend/src/tokens.css', css], ['brand/demo.html', html], ...logosList]
const licenseSpecs = [['inter', 'Inter-OFL.txt'], ['source-serif-4', 'Source-Serif-4-OFL.txt']]
for (const [pkg, file] of licenseSpecs) outputs.push(['brand/licenses/' + file, (await read('frontend/node_modules/@fontsource-variable/' + pkg + '/LICENSE')).replaceAll('\r\n', '\n')])
outputs.push(['brand/licenses/MathLive-LICENSE.txt', (await read('frontend/node_modules/mathlive/LICENSE.txt').catch(() => read('frontend/node_modules/mathlive/LICENSE'))).replaceAll('\r\n', '\n')])
for (const [path, content] of outputs) {
  if (process.argv.includes('--check')) {
    assert.equal((await read(path)).replaceAll('\r\n', '\n'), content, 'Artefato desatualizado: ' + path)
  } else {
    const file = new URL(path, root)
    await mkdir(new URL('./', file), { recursive: true })
    await writeFile(file, content, 'utf8')
  }
}
console.log(themes.map(({name,pairs}) => name + ': ' + pairs.length + ' contrastes aprovados').join(' | '))
