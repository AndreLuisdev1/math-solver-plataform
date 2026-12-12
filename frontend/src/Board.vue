<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

// prepare: chamada no começo de cada aula animada. Devolve quantos milissegundos esperar antes da primeira linha.
const props = defineProps({ item: { type: Object, default: null }, prepare: { type: Function, default: null } })
// line: começou a escrever a linha (índice) · end: a aula animada terminou e a resposta apareceu.
const emit = defineEmits(['line', 'end'])

// Quantos passos já estão escritos e se o passo seguinte está sendo escrito agora.
const written = ref(0)
const inLine = ref(false)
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

// A fala do professor: o passo atual durante a aula e a resposta no fim.
const caption = computed(() => {
  if (!steps.value.length || reduced.value) return null
  if (!writing.value) return { lead: label.value + ':', text: answer.value }
  const step = steps.value[written.value]
  return { lead: `Passo ${written.value + 1} de ${steps.value.length}.`, text: step.explanation || step.rule }
})

function stepState(index) {
  if (index < written.value) return 'written'
  return index === written.value && inLine.value ? 'writing' : 'waiting'
}

function writeLine() {
  const step = steps.value[written.value]
  inLine.value = true
  emit('line', written.value)
  timer = setTimeout(() => {
    inLine.value = false
    written.value += 1
    if (writing.value) writeLine()
    else emit('end')
  }, writeTime(step) + PAUSE)
}

function replay() {
  clearTimeout(timer)
  inLine.value = false
  written.value = reduced.value ? steps.value.length : 0
  if (writing.value) timer = setTimeout(writeLine, props.prepare?.() ?? 0)
}

function skip() {
  const interrupted = writing.value
  clearTimeout(timer)
  inLine.value = false
  written.value = steps.value.length
  if (interrupted) emit('end')
}

function onMotionChange() {
  reduced.value = motion.matches
  if (reduced.value) skip()
}

// Depois de a página atualizar: o professor decide se anda vendo a lousa já com o tamanho da aula nova.
watch(() => props.item, replay, { flush: 'post' })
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
    <!-- A fala repete o texto da lousa, que o leitor de tela já lê. -->
    <p v-if="caption" class="caption" aria-hidden="true"><b>{{ caption.lead }}</b> {{ caption.text }}</p>
    <!-- Um só botão: o foco continua nele quando a aula termina ou recomeça. -->
    <button v-if="item && steps.length && !reduced" type="button" class="example" @click="writing ? skip() : replay()">
      {{ writing ? 'Pular animação' : 'Repetir explicação' }}
    </button>
  </div>
</template>
