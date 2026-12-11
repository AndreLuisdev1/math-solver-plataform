<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { bounds, initialView, niceTicks, panBy, pathFor, shiftBy, tickLabel, tickStep, toScreen, zoomBy } from './plot.js'

const props = defineProps({ request: { type: Object, required: true } })
const emit = defineEmits(['ready', 'error'])

const container = ref(null)
const width = ref(640)
const height = computed(() => Math.round(Math.min(440, Math.max(260, width.value * 0.62))))
const view = ref(initialView(640, 400))
const data = ref(null)
const failure = ref('')
let latest = 0
let timer
let observer
let dragging = null

const range = computed(() => bounds(view.value, width.value, height.value))
const screen = (x, y) => toScreen(view.value, x, y, width.value, height.value)
const xTicks = computed(() => niceTicks(range.value.xMin, range.value.xMax, width.value / 60))
const yTicks = computed(() => niceTicks(range.value.yMin, range.value.yMax, height.value / 60))
const path = computed(() => (data.value ? pathFor(data.value.segments, view.value, width.value, height.value) : ''))
const origin = computed(() => screen(0, 0))
const markers = computed(() => (data.value?.points ?? []).map(point => ({ ...point, at: screen(point.x, point.y) }))
  .filter(({ at }) => at[0] >= 0 && at[0] <= width.value && at[1] >= 0 && at[1] <= height.value))

// Labels alternate above and below their point, and a label with no room is left to the description.
const labelled = computed(() => {
  const ends = [-Infinity, -Infinity]
  return [...markers.value].sort((a, b) => a.at[0] - b.at[0]).map(point => {
    const half = point.label.length * 3.8 + 4
    const x = Math.min(Math.max(point.at[0], half + 4), width.value - half - 4)
    const level = ends.findIndex(end => x - half >= end)
    if (level === -1) return point
    ends[level] = x + half + 4
    return { ...point, labelX: x, labelY: point.at[1] + (level === 0 ? -11 : 22) }
  })
})
// Keep tick numbers off the corners, where the two axes' labels would collide.
const xLabels = computed(() => xTicks.value.filter(tick => screen(tick, 0)[0] >= 30 && screen(tick, 0)[0] <= width.value - 18))
const yLabels = computed(() => yTicks.value.filter(tick => screen(0, tick)[1] >= 12 && screen(0, tick)[1] <= height.value - 22))

async function load(initial) {
  const id = ++latest
  const { xMin, xMax, yMin, yMax } = range.value
  try {
    const response = await fetch('/api/plots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expression: props.request.expression, x_min: xMin, x_max: xMax, y_min: yMin, y_max: yMax }),
    })
    if (id !== latest) return
    if (response.status === 422) {
      const { detail } = await response.json()
      const message = typeof detail === 'string' ? detail : 'Confira a expressão digitada.'
      if (initial) emit('error', { message, invalid: true })
      else failure.value = message
      return
    }
    if (!response.ok) throw new Error()
    data.value = await response.json()
    failure.value = ''
    if (initial) {
      await nextTick()
      emit('ready', data.value)
    }
  } catch {
    if (id !== latest) return
    if (initial) emit('error', { message: 'Não foi possível traçar o gráfico. Selecione Traçar gráfico para tentar de novo.', invalid: false })
    else failure.value = 'Não foi possível atualizar o gráfico.'
  }
}

function start() {
  clearTimeout(timer)
  data.value = null
  failure.value = ''
  view.value = initialView(width.value, height.value)
  load(true)
}

function refresh() {
  clearTimeout(timer)
  if (data.value) timer = setTimeout(() => load(false), 150)
}

function change(next) {
  view.value = next
  refresh()
}

function pointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  dragging = { x: event.clientX, y: event.clientY }
  event.currentTarget.setPointerCapture(event.pointerId)
}

function pointerMove(event) {
  if (!dragging) return
  change(panBy(view.value, event.clientX - dragging.x, event.clientY - dragging.y))
  dragging = { x: event.clientX, y: event.clientY }
}

function pointerUp() {
  dragging = null
}

// A plain wheel keeps scrolling the page. Ctrl or a trackpad pinch zooms the graph.
function wheel(event) {
  if (!event.ctrlKey && !event.metaKey) return
  event.preventDefault()
  const box = event.currentTarget.getBoundingClientRect()
  change(zoomBy(view.value, event.deltaY < 0 ? 1.2 : 1 / 1.2, width.value, height.value, [event.clientX - box.left, event.clientY - box.top]))
}

const controls = [
  ['+', 'Aproximar', () => change(zoomBy(view.value, 1.5, width.value, height.value))],
  ['−', 'Afastar', () => change(zoomBy(view.value, 1 / 1.5, width.value, height.value))],
  ['←', 'Ver à esquerda', () => change(shiftBy(view.value, -0.25, 0, width.value, height.value))],
  ['→', 'Ver à direita', () => change(shiftBy(view.value, 0.25, 0, width.value, height.value))],
  ['↑', 'Ver acima', () => change(shiftBy(view.value, 0, 0.25, width.value, height.value))],
  ['↓', 'Ver abaixo', () => change(shiftBy(view.value, 0, -0.25, width.value, height.value))],
]

onMounted(() => {
  width.value = Math.max(240, Math.floor(container.value.clientWidth))
  start()
  observer = new ResizeObserver(() => {
    const next = Math.max(240, Math.floor(container.value.clientWidth))
    if (next !== width.value) {
      width.value = next
      refresh()
    }
  })
  observer.observe(container.value)
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  observer?.disconnect()
  latest++
})

watch(() => props.request.id, start)
</script>

<template>
  <div ref="container" class="graph-body">
    <template v-if="data">
      <p id="graph-formula" class="graph-formula">{{ data.title }}</p>
      <svg
        class="plot" :width="width" :height="height" :viewBox="`0 0 ${width} ${height}`" role="img"
        aria-labelledby="graph-formula" aria-describedby="graph-description"
        @pointerdown="pointerDown" @pointermove="pointerMove" @pointerup="pointerUp" @pointercancel="pointerUp" @wheel="wheel"
      >
        <defs>
          <clipPath id="plot-clip"><rect :width="width" :height="height"/></clipPath>
        </defs>
        <rect class="plot-bg" :width="width" :height="height"/>
        <g class="plot-grid" aria-hidden="true">
          <line v-for="tick in xTicks" :key="'gx' + tick" :x1="screen(tick, 0)[0]" :x2="screen(tick, 0)[0]" y1="0" :y2="height"/>
          <line v-for="tick in yTicks" :key="'gy' + tick" x1="0" :x2="width" :y1="screen(0, tick)[1]" :y2="screen(0, tick)[1]"/>
        </g>
        <g class="plot-axes" aria-hidden="true">
          <line v-if="origin[1] >= 0 && origin[1] <= height" x1="0" :x2="width" :y1="origin[1]" :y2="origin[1]"/>
          <line v-if="origin[0] >= 0 && origin[0] <= width" :x1="origin[0]" :x2="origin[0]" y1="0" :y2="height"/>
        </g>
        <g clip-path="url(#plot-clip)" aria-hidden="true">
          <path class="plot-curve" data-testid="graph-curve" :d="path"/>
        </g>
        <g class="plot-ticks" aria-hidden="true">
          <text v-for="tick in xLabels" :key="'tx' + tick" :x="screen(tick, 0)[0]" :y="height - 6" text-anchor="middle">{{ tickLabel(tick, tickStep(xTicks)) }}</text>
          <text v-for="tick in yLabels" :key="'ty' + tick" x="6" :y="screen(0, tick)[1] - 5">{{ tickLabel(tick, tickStep(yTicks)) }}</text>
        </g>
        <g class="plot-points" aria-hidden="true">
          <g v-for="point in labelled" :key="point.kind + point.x" :data-testid="'graph-point-' + point.kind">
            <circle :cx="point.at[0]" :cy="point.at[1]" r="5"/>
            <text v-if="point.labelX !== undefined" :x="point.labelX" :y="point.labelY" text-anchor="middle">{{ point.label }}</text>
          </g>
        </g>
      </svg>
      <p id="graph-description" class="graph-description">{{ data.description }}</p>
      <p v-if="failure" class="feedback error" role="alert">{{ failure }}</p>
      <div class="graph-controls" role="group" aria-label="Controles do gráfico">
        <button v-for="[label, name, action] in controls" :key="name" type="button" :aria-label="name" :title="name" @click="action">{{ label }}</button>
        <button type="button" class="reset" @click="change(initialView(width, height))">Restaurar vista</button>
      </div>
      <p class="field-help">Arraste para mover. Use Ctrl com a roda do mouse para aproximar.</p>
    </template>
  </div>
</template>
