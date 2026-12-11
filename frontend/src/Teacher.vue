<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import still from './assets/professor.webp'

// still: imagem parada · loading: cena carregando sobre a imagem · ready: cena 3D
const state = ref('still')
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

const play = () => (visible && !document.hidden ? scene?.start() : scene?.stop())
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
  state.value = 'still'
}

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
  motion.removeEventListener('change', onMotionChange)
  unload()
})
</script>

<template>
  <div class="teacher" :data-state="state" aria-hidden="true">
    <img class="teacher-still" :src="still" alt="" width="386" height="576" decoding="async">
    <canvas ref="canvas" class="teacher-canvas"></canvas>
  </div>
</template>
