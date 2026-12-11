<script setup>
import { nextTick, onMounted, ref } from 'vue'
import Graph from './Graph.vue'
import { EQUATION_SEPARATOR, savedLatexes, toExpression } from './notation.js'

const theme = ref(document.documentElement.dataset.theme || 'system')
const themes = [
  { id: 'system', label: 'Sistema', icon: 'M3 4h18v13H3z M8 21h8m-4-4v4' },
  { id: 'light', label: 'Claro', icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19' },
  { id: 'dark', label: 'Escuro', icon: 'M20.5 15a9 9 0 0 1-11.5-11.5A9 9 0 1 0 20.5 15z' },
]

function setTheme(value) {
  theme.value = value
  if (value === 'system') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.dataset.theme = value

  try {
    if (value === 'system') localStorage.removeItem('math-solver-theme')
    else localStorage.setItem('math-solver-theme', value)
  } catch {
    // The theme still applies when the browser blocks storage.
  }
}

const stage = ref(null)
const visiblePanel = ref(0)
const panels = ['Expressão', 'Resolução']

function showPanel(index) {
  const rail = stage.value
  if (!rail || rail.scrollWidth <= rail.clientWidth) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  rail.scrollTo({ left: rail.children[index].offsetLeft, behavior: reduced ? 'instant' : 'smooth' })
}

function reflectPanel() {
  const rail = stage.value
  visiblePanel.value = rail.scrollLeft >= rail.children[1].offsetLeft / 2 ? 1 : 0
}

const editor = ref(null)
const second = ref(null)
const systemMode = ref(false)
let lastField = 0
const active = ref(null)
const resolutionHeading = ref(null)
const resultAnnouncement = ref('')
const history = ref([])
const error = ref('')
const invalidField = ref(-1)
const historyError = ref('')
const loadingHistory = ref(true)
const historyHeading = ref(null)
const historyRetry = ref(null)
const busy = ref(false)
const plotRequest = ref(null)
const plotSection = ref(null)
const plotting = ref(false)
let plotCounter = 0
const xValue = ref('')
const xField = ref(null)
const xInvalid = ref(false)
const angle = ref('deg')
let restored
const example = String.raw`(3+5)\times 2`
const symbols = [
  ['+', '+', 'Somar'], ['−', '-', 'Subtrair'], ['×', '\\times', 'Multiplicar'], ['÷', '\\div', 'Dividir'],
  ['( )', '\\left(#0\\right)', 'Inserir parênteses'], ['xⁿ', '#@^{#?}', 'Inserir potência'], ['a⁄b', '\\frac{#@}{#?}', 'Inserir fração'],
  ['sen', '\\sin\\left(#0\\right)', 'Inserir seno'], ['cos', '\\cos\\left(#0\\right)', 'Inserir cosseno'],
  ['tan', '\\tan\\left(#0\\right)', 'Inserir tangente'], ['π', '\\pi', 'Inserir pi'], ['x', 'x', 'Inserir x'], ['y', 'y', 'Inserir y'], ['=', '=', 'Inserir igual'],
]

// Keep each sign attached to its number so a long result wraps between solutions, not inside one.
const shown = result => result.replace(/ ([=≈]) /g, '\u00a0$1\u00a0')
const resultLabel = item => (item.kind === 'equation' || item.kind === 'system' ? 'Solução' : 'Resultado')
const fields = () => (systemMode.value && second.value ? [editor.value, second.value] : [editor.value])

function insert(latex) {
  fields()[Math.min(lastField, fields().length - 1)].insert(latex, { focus: true })
}

async function addEquation() {
  systemMode.value = true
  restored = undefined
  clearError()
  await nextTick()
  lastField = 1
  focusEditor(1)
}

function removeEquation() {
  systemMode.value = false
  lastField = 0
  restored = undefined
  clearError()
  focusEditor(0)
}

function useExample() {
  editor.value.value = example
  clearError()
  focusEditor()
}

async function loadHistory() {
  loadingHistory.value = true
  try {
    const response = await fetch('/api/calculations')
    if (!response.ok) throw new Error()
    history.value = await response.json()
    if (historyRetry.value && document.activeElement === historyRetry.value) {
      historyHeading.value.focus()
    }
    historyError.value = ''
  } catch {
    historyError.value = 'Não foi possível carregar o histórico.'
  } finally {
    loadingHistory.value = false
  }
}

function select(item) {
  active.value = item
  resultAnnouncement.value = resultLabel(item) + ': ' + item.result
  clearError()
  showPanel(1)
}

function openHistoryItem(item) {
  select(item)
  resolutionHeading.value.focus({ preventScroll: true })
  resolutionHeading.value.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

async function reuse(item) {
  active.value = item
  clearError()
  const latexes = savedLatexes(item)
  systemMode.value = latexes.length > 1
  await nextTick()
  fields().forEach((field, index) => { field.value = latexes[index] })
  xValue.value = item.x ?? ''
  angle.value = item.angle ?? 'deg'
  const expressions = item.expression.split(';').map(part => part.trim())
  restored = fields().map((field, index) => ({ expression: expressions[index], latex: field.value }))
  lastField = 0
  focusEditor(0)
}

function focusEditor(index = 0) {
  const field = fields()[index]
  showPanel(0)
  // Use the field's native focus delegation so consecutive actions move focus immediately.
  HTMLElement.prototype.focus.call(field, { preventScroll: true })
  field.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function clearError() {
  error.value = ''
  invalidField.value = -1
  xInvalid.value = false
}

function rejectExpression(message, index = 0) {
  error.value = message
  if (/valor de x/.test(message)) {
    xInvalid.value = true
    xField.value.focus()
    return
  }
  invalidField.value = index
  focusEditor(index)
}

// Returns the text sent to the API and the notation to save, or null after showing what to correct.
function readInput() {
  const parts = []
  const notations = []
  for (const [index, field] of fields().entries()) {
    const latex = field.value
    let expression
    try {
      expression = restored?.[index]?.latex === latex ? restored[index].expression : toExpression(latex)
    } catch (exception) {
      rejectExpression(exception.message, index)
      return null
    }
    if (!expression.trim()) {
      rejectExpression(systemMode.value ? `Escreva a equação ${index + 1}.` : 'Digite uma expressão com até 160 caracteres.', index)
      return null
    }
    parts.push(expression)
    notations.push(latex)
  }
  const expression = parts.join('; ')
  if (expression.length > 160) {
    rejectExpression(systemMode.value ? 'Digite um sistema com até 160 caracteres.' : 'Digite uma expressão com até 160 caracteres.')
    return null
  }
  return { expression, latex: notations.join(EQUATION_SEPARATOR) }
}

function drawPlot() {
  if (busy.value || plotting.value) return
  clearError()
  const input = readInput()
  if (input === null) return
  plotting.value = true
  plotRequest.value = { expression: input.expression, id: ++plotCounter }
}

function plotReady(data) {
  plotting.value = false
  resultAnnouncement.value = 'Gráfico: ' + data.title + '. ' + data.description
  plotSection.value.scrollIntoView({ block: 'start' })
}

function plotFailed({ message, invalid }) {
  plotting.value = false
  plotRequest.value = null
  if (invalid) rejectExpression(message)
  else error.value = message
}

async function solve() {
  if (busy.value) return
  clearError()
  const input = readInput()
  if (input === null) return
  const { expression, latex } = input
  busy.value = true
  resultAnnouncement.value = ''
  try {
    const response = await fetch('/api/calculations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expression, latex, x: systemMode.value ? null : xValue.value.trim() || null, angle: angle.value }),
    })
    if (response.status === 422) {
      const { detail } = await response.json()
      rejectExpression(typeof detail === 'string' ? detail : 'Confira a expressão digitada.')
      return
    }
    if (!response.ok) throw new Error()
    select(await response.json())
    // On narrow screens the button sits below the result, so bring the resolution into view.
    await nextTick()
    resolutionHeading.value.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    await loadHistory()
  } catch {
    error.value = 'Não foi possível calcular. Selecione Calcular para tentar de novo.'
  } finally {
    busy.value = false
  }
}

onMounted(loadHistory)
</script>

<template>
  <main class="workspace">
    <header class="masthead">
      <div class="brand">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M22 8H10l6 8-6 8h12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        Math Solver
      </div>
      <div class="theme-picker" role="group" aria-label="Tema" :data-theme-choice="theme">
        <button
          v-for="{ id, label, icon } in themes"
          :key="id"
          type="button"
          :aria-label="label"
          :aria-pressed="theme === id"
          :title="label"
          @click="setTheme(id)"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path :d="icon"/>
          </svg>
        </button>
      </div>
    </header>

    <section class="intro" aria-labelledby="title">
      <div class="intro-copy">
        <h1 id="title">Calcule passo a passo</h1>
        <p>Veja a ordem das operações e o resultado de cada etapa</p>
      </div>
      <img class="intro-art" src="/images/abertura-calculo.webp" alt="" width="1200" height="500" fetchpriority="high" decoding="async">
    </section>

    <div class="panel-nav" role="group" aria-label="Painéis da calculadora">
      <button
        v-for="(label, index) in panels"
        :key="label"
        type="button"
        :aria-pressed="visiblePanel === index"
        :aria-controls="index === 0 ? 'editor-panel' : 'resolution-panel'"
        @click="showPanel(index)"
      >{{ label }}</button>
    </div>
    <div ref="stage" class="workbench" @scroll.passive="reflectPanel">
      <form id="editor-panel" class="editor panel" aria-labelledby="editor-heading" @submit.prevent="solve">
        <h2 id="editor-heading">Expressão</h2>
        <div class="equation-field">
          <span v-if="systemMode" id="equation-1-label" class="equation-label">Equação 1</span>
          <math-field
            ref="editor"
            :aria-label="systemMode ? null : 'Expressão matemática'" :aria-labelledby="systemMode ? 'equation-1-label' : null"
            :aria-describedby="invalidField === 0 ? 'expression-help expression-error' : 'expression-help'" :aria-invalid="invalidField === 0"
            @keydown.enter.prevent="solve"
            @focusin="lastField = 0"
            @input="clearError"
          ></math-field>
        </div>
        <div v-if="systemMode" class="equation-field">
          <span id="equation-2-label" class="equation-label">Equação 2</span>
          <math-field
            ref="second"
            aria-labelledby="equation-2-label"
            :aria-describedby="invalidField === 1 ? 'expression-help expression-error' : 'expression-help'" :aria-invalid="invalidField === 1"
            @keydown.enter.prevent="solve"
            @focusin="lastField = 1"
            @input="clearError"
          ></math-field>
        </div>
        <p id="expression-help" class="field-help">Use o teclado ou os símbolos abaixo</p>

        <div class="symbols" role="group" aria-label="Símbolos matemáticos">
          <button v-for="[label, latex, name] in symbols" :aria-label="name" :key="label" type="button" @click="insert(latex)">
            {{ label }}
          </button>
        </div>

        <div v-if="!systemMode" class="options">
          <div class="option">
            <label for="x-value">Valor de x</label>
            <input
              id="x-value" ref="xField" v-model="xValue" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"
              :aria-invalid="xInvalid" :aria-describedby="xInvalid ? 'x-help expression-error' : 'x-help'" @input="clearError"
            >
            <p id="x-help" class="field-help">Só é preciso quando a conta usa x. Numa equação, o x é descoberto</p>
          </div>
          <fieldset class="option">
            <legend>Ângulos em</legend>
            <div class="choices">
              <label><input v-model="angle" type="radio" name="angle" value="deg"> Graus</label>
              <label><input v-model="angle" type="radio" name="angle" value="rad"> Radianos</label>
            </div>
          </fieldset>
        </div>

        <p id="expression-error" class="feedback" :class="{ error }" role="alert">{{ error }}</p>
        <div class="actions">
          <button class="primary" type="submit" :aria-disabled="busy">{{ busy ? 'Calculando…' : 'Calcular' }}</button>
          <button type="button" class="example" :aria-disabled="plotting" @click="drawPlot">{{ plotting ? 'Traçando…' : 'Traçar gráfico' }}</button>
          <button type="button" class="example" @click="systemMode ? removeEquation() : addEquation()">{{ systemMode ? 'Remover equação' : 'Adicionar equação' }}</button>
          <button type="button" class="example" @click="useExample">Usar exemplo</button>
        </div>
      </form>

      <section id="resolution-panel" class="resolution panel" aria-labelledby="resolution-heading">
        <h2 id="resolution-heading" ref="resolutionHeading" tabindex="-1">Resolução</h2>
        <template v-if="active">
          <Transition name="result" mode="out-in" appear>
            <div :key="active.id" class="answer">
              <span>{{ resultLabel(active) }}</span>
              <output aria-live="off" data-testid="result">{{ shown(active.result) }}</output>
            </div>
          </Transition>
          <ol v-if="active.steps.length" class="steps">
            <li v-for="(step, index) in active.steps" :key="index">
              <span>{{ step.rule }}</span>
              <strong>{{ step.equation }}</strong>
              <p v-if="step.explanation">{{ step.explanation }}</p>
            </li>
          </ol>
          <p v-else class="empty">Esta expressão já é um número.</p>
        </template>
        <p v-else class="empty">A resolução aparece aqui depois do cálculo.</p>
      </section>
    </div>
    <p class="visually-hidden" role="status" aria-atomic="true">{{ resultAnnouncement }}</p>

    <section v-if="plotRequest" ref="plotSection" class="graph panel" aria-labelledby="graph-heading">
      <h2 id="graph-heading">Gráfico</h2>
      <Graph :request="plotRequest" @ready="plotReady" @error="plotFailed" />
    </section>

    <section class="history" aria-labelledby="history-heading">
      <h2 id="history-heading" ref="historyHeading" tabindex="-1">Histórico</h2>
      <p class="feedback history-error" role="alert">{{ historyError }}</p>
      <button v-if="historyError" ref="historyRetry" class="example" type="button" :aria-disabled="loadingHistory"
        @click="!loadingHistory && loadHistory()">{{ loadingHistory ? 'Carregando histórico…' : 'Tentar novamente' }}</button>
      <ul v-else-if="history.length" class="history-list">
        <li v-for="item in history" :key="item.id">
          <button class="history-entry" type="button" :aria-pressed="active?.id === item.id" @click="openHistoryItem(item)">
            <span>{{ item.expression.replaceAll('*', '×').replaceAll('/', '÷') }}</span>
            <strong>{{ shown(item.result) }}</strong>
          </button>
          <button class="example history-reuse" type="button" :disabled="busy"
            :aria-label="'Usar no editor: ' + item.expression" @click="reuse(item)">Usar no editor</button>
        </li>
      </ul>
      <p v-else-if="loadingHistory" class="empty" role="status">Carregando histórico…</p>
      <p v-else class="empty">As contas que você resolver ficam salvas aqui.</p>
    </section>
  </main>
</template>
