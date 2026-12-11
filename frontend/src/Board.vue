<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({ item: { type: Object, default: null } })

// Quantos passos já estão escritos. Enquanto escreve, o passo seguinte é o que está sendo escrito.
const written = ref(0)
const heading = ref(null)
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
const reduced = ref(motion.matches)
let timer

const steps = computed(() => props.item?.steps ?? [])
const writing = computed(() => Boolean(props.item) && written.value < steps.value.length)
const label = computed(() => (props.item?.kind === 'equation' || props.item?.kind === 'system' ? 'Solução' : 'Resultado'))
// O enunciado na lousa: × e ÷, sinal de menos e expoentes numéricos sobrescritos.
const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const problem = computed(() => (props.item?.expression ?? '')
  .replaceAll('*', '×').replaceAll('/', '÷').replaceAll('-', '−')
  .replace(/\^(\d+)/g, (_, digits) => [...digits].map(digit => SUPERSCRIPT[digit]).join(''))
  .split(';').map(part => part.trim()))
// Mantém cada sinal junto do número, para a resposta longa quebrar entre as soluções.
const answer = computed(() => (props.item?.result ?? '').replace(/ ([=≈]) /g, '\u00a0$1\u00a0'))

// Tempo para escrever a igualdade: proporcional ao tamanho, entre 0,5 e 1,4 s.
const writeTime = step => Math.min(1400, Math.max(500, step.equation.length * 45))
const PAUSE = 350

function stepState(index) {
  if (index < written.value) return 'written'
  return index === written.value && writing.value ? 'writing' : 'waiting'
}

function next() {
  const step = steps.value[written.value]
  timer = setTimeout(() => {
    written.value += 1
    if (writing.value) next()
  }, writeTime(step) + PAUSE)
}

function replay() {
  clearTimeout(timer)
  written.value = reduced.value ? steps.value.length : 0
  if (writing.value) next()
}

function skip() {
  clearTimeout(timer)
  written.value = steps.value.length
}

function onMotionChange() {
  reduced.value = motion.matches
  if (reduced.value) skip()
}

watch(() => props.item, replay)
onMounted(() => motion.addEventListener('change', onMotionChange))
onBeforeUnmount(() => {
  clearTimeout(timer)
  motion.removeEventListener('change', onMotionChange)
})

defineExpose({
  focus: options => heading.value.focus(options),
  scrollIntoView: options => heading.value.scrollIntoView(options),
})
</script>

<template>
  <section id="resolution-panel" class="board" aria-labelledby="resolution-heading" :data-writing="String(writing)">
    <svg class="chalk-filter" aria-hidden="true" focusable="false">
      <filter id="giz" x="-2%" y="-10%" width="104%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" seed="4" result="noise" />
        <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.95" result="grain" />
        <feComposite in="SourceGraphic" in2="grain" operator="in" result="chalk" />
        <feDisplacementMap in="chalk" in2="noise" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
    <h2 id="resolution-heading" ref="heading" tabindex="-1">Lousa</h2>
    <template v-if="item">
      <p class="problem"><span v-for="(line, index) in problem" :key="index">{{ line }}</span></p>
      <ol v-if="steps.length" class="steps">
        <li v-for="(step, index) in steps" :key="item.id + '-' + index" :data-step="stepState(index)"
          :style="{ '--write-time': writeTime(step) + 'ms' }">
          <span>{{ step.rule }}</span>
          <strong>{{ step.equation }}</strong>
          <p v-if="step.explanation">{{ step.explanation }}</p>
        </li>
      </ol>
      <p v-else class="empty">Esta expressão já é um número.</p>
      <div class="answer" :data-shown="String(!writing)">
        <span>{{ label }}</span>
        <output aria-live="off" data-testid="result">{{ answer }}</output>
      </div>
    </template>
    <p v-else class="empty">A resolução aparece aqui depois do cálculo.</p>
  </section>
  <div class="lesson-controls">
    <!-- Um só botão: o foco continua nele quando a aula termina ou recomeça. -->
    <button v-if="item && steps.length && !reduced" type="button" class="example" @click="writing ? skip() : replay()">
      {{ writing ? 'Pular animação' : 'Repetir explicação' }}
    </button>
  </div>
</template>
