<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import still from './assets/professor.webp'

// still: imagem parada · loading: cena carregando sobre a imagem · ready: cena 3D
const state = ref('still')
// idle · walking · writing · pointing · returning · reacting
const action = ref('idle')
// Quantas linhas o professor já começou a escrever na aula atual.
const strokes = ref(0)
let lesson = 0
let reaction
let pendingStroke = false
// Folga para o professor terminar de virar para a lousa antes da primeira linha.
const SETTLE = 200
const canvas = ref(null)
let scene = null
let visible = false
let alive = true
const cleanups = []
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
const darkScheme = window.matchMedia('(prefers-color-scheme: dark)')

function hasWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

function listen(target, event, handler, options) {
  target.addEventListener(event, handler, options)
  cleanups.push(() => target.removeEventListener(event, handler, options))
}

// Fora da tela a cena para de renderizar, e uma caminhada em curso termina na hora.
function play() {
  if (visible && !document.hidden) return scene?.start()
  scene?.settle()
  scene?.stop()
}
const applyTheme = () => scene?.setTheme(getComputedStyle(document.documentElement).colorScheme.includes('dark') ? 'dark' : 'light')

async function load() {
  if (!alive || scene || state.value === 'loading' || motion.matches || !hasWebGL()) return
  state.value = 'loading'
  try {
    const { createTeacherScene } = await import('./teacher-scene.js')
    const created = await createTeacherScene(canvas.value)
    if (!alive || motion.matches) return created.dispose()
    scene = created
  } catch {
    state.value = 'still'
    return
  }

  const element = canvas.value
  const resize = new ResizeObserver(() => { scene.resize(); scene.render() })
  const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play() })
  const theme = new MutationObserver(applyTheme)
  resize.observe(element)
  view.observe(element)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  cleanups.push(() => { resize.disconnect(); view.disconnect(); theme.disconnect() })
  listen(document, 'visibilitychange', play)
  listen(darkScheme, 'change', applyTheme)

  applyTheme()
  scene.resize()
  scene.render()
  state.value = 'ready'
}

function unload() {
  cleanups.splice(0).forEach(cleanup => cleanup())
  scene?.dispose()
  scene = null
  visible = false
  lesson += 1
  action.value = 'idle'
  state.value = 'still'
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
// Medido na hora: a lousa pode começar a aula logo depois de a página rolar, antes do aviso do IntersectionObserver.
function onScreen() {
  if (document.hidden || !canvas.value) return false
  const { top, bottom } = canvas.value.getBoundingClientRect()
  return bottom > 0 && top < window.innerHeight
}

// Fora da tela a cena não renderiza: o professor vai direto ao lugar e a aula não espera por ele.
function goTo(place) {
  if (onScreen()) return scene.walkTo(place)
  scene.jumpTo(place)
  return Promise.resolve()
}

// A lousa chama no começo de cada aula. O professor vai até ela, e a lousa espera o tempo devolvido.
function prepare() {
  if (!scene) return 0
  const current = ++lesson
  strokes.value = 0
  pendingStroke = false
  const time = onScreen() ? scene.walkTime('board') : 0
  action.value = time > 0 ? 'walking' : 'writing'
  goTo('board').then(() => {
    if (current !== lesson || !scene) return
    action.value = 'writing'
    if (pendingStroke) line()
  })
  return time > 0 ? time + SETTLE : 0
}

// O braço acompanha o início de cada linha escrita.
function line() {
  if (!scene) return
  // A linha começou antes de ele chegar: o braço se mexe assim que ele chegar.
  pendingStroke = action.value === 'walking'
  if (action.value !== 'writing') return
  strokes.value += 1
  scene.write()
}

// A aula terminou: aponta a resposta e volta para o lugar.
async function finish() {
  if (!scene || !['walking', 'writing'].includes(action.value)) return
  const current = lesson
  action.value = 'pointing'
  scene.point()
  await wait(1600)
  if (current !== lesson || !scene) return
  action.value = 'returning'
  await goTo('home')
  if (current === lesson && scene) action.value = 'idle'
}

// Um erro de entrada: o professor recua e volta ao que fazia. Andando, ele não para para reagir.
function react() {
  if (!scene || action.value === 'walking' || action.value === 'returning') return
  const previous = action.value === 'reacting' ? 'idle' : action.value
  action.value = 'reacting'
  scene.react()
  clearTimeout(reaction)
  reaction = setTimeout(() => { if (action.value === 'reacting') action.value = previous }, 900)
}

defineExpose({ prepare, line, finish, react })

function onMotionChange() {
  if (motion.matches) unload()
  else load()
}

onMounted(() => {
  motion.addEventListener('change', onMotionChange)
  const idle = window.requestIdleCallback ?? (callback => setTimeout(callback, 200))
  idle(load, { timeout: 2000 })
})

onBeforeUnmount(() => {
  alive = false
  clearTimeout(reaction)
  motion.removeEventListener('change', onMotionChange)
  unload()
})
</script>

<template>
  <div class="teacher" :data-state="state" :data-action="action" :data-strokes="strokes" aria-hidden="true">
    <img class="teacher-still" :src="still" alt="" width="384" height="578" decoding="async">
    <canvas ref="canvas" class="teacher-canvas"></canvas>
  </div>
</template>
