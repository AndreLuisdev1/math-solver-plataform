import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bounds, initialView, niceTicks, panBy, pathFor, shiftBy, tickLabel, toScreen, zoomBy } from '../src/plot.js'

const size = { width: 640, height: 400 }

test('a vista inicial mostra pelo menos x de -10 a 10 e y de -7 a 7', () => {
  for (const [width, height] of [[288, 260], [640, 448], [1000, 700], [1000, 440]]) {
    const { xMin, xMax, yMin, yMax } = bounds(initialView(width, height), width, height)
    assert.ok(xMin <= -10 && xMax >= 10, [width, height, xMin, xMax].join(' '))
    assert.ok(yMin <= -7 && yMax >= 7, [width, height, yMin, yMax].join(' '))
  }
  const exact = bounds(initialView(640, 448), 640, 448)
  assert.deepEqual([exact.xMin, exact.xMax, exact.yMin, exact.yMax], [-10, 10, -7, 7])
})

test('converte coordenadas do gráfico em coordenadas da tela', () => {
  const view = { cx: 0, cy: 0, scale: 32 }
  assert.deepEqual(toScreen(view, 0, 0, size.width, size.height), [320, 200])
  assert.deepEqual(toScreen(view, 10, 6.25, size.width, size.height), [640, 0])
  assert.deepEqual(toScreen(view, -10, -6.25, size.width, size.height), [0, 400])
})

test('o zoom mantém o ponto sob o cursor no mesmo lugar', () => {
  const view = { cx: 3, cy: -2, scale: 32 }
  const pointer = [500, 120]
  const before = { x: view.cx + (pointer[0] - 320) / view.scale, y: view.cy - (pointer[1] - 200) / view.scale }
  const zoomed = zoomBy(view, 2, size.width, size.height, pointer)
  assert.equal(zoomed.scale, 64)
  assert.ok(Math.abs(zoomed.cx + (pointer[0] - 320) / zoomed.scale - before.x) < 1e-9)
  assert.ok(Math.abs(zoomed.cy - (pointer[1] - 200) / zoomed.scale - before.y) < 1e-9)
  const centered = zoomBy(view, 0.5, size.width, size.height)
  assert.equal(centered.cx, 3)
  assert.equal(centered.cy, -2)
})

test('o zoom respeita os limites da janela aceita pela API', () => {
  const view = { cx: 0, cy: 0, scale: 32 }
  assert.equal(zoomBy(view, 1e9, size.width, size.height).scale, 20000)
  assert.equal(zoomBy(view, 1e-9, size.width, size.height).scale, 0.05)
})

test('arrastar e deslocar movem a vista', () => {
  const view = { cx: 0, cy: 0, scale: 32 }
  const dragged = panBy(view, 64, -32)
  assert.equal(dragged.cx, -2)
  assert.equal(dragged.cy, -1)
  const shifted = shiftBy(view, 0.25, -0.5, size.width, size.height)
  assert.equal(shifted.cx, 5)
  assert.equal(shifted.cy, -6.25)
})

test('escolhe marcas de eixo legíveis', () => {
  assert.deepEqual(niceTicks(-10, 10, 8), [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10])
  assert.deepEqual(niceTicks(0, 1, 5), [0, 0.2, 0.4, 0.6, 0.8, 1])
  assert.deepEqual(niceTicks(-1.3, 7.2, 4), [0, 2, 4, 6])
  assert.deepEqual(niceTicks(0, 0.3, 3), [0, 0.1, 0.2, 0.3])
})

test('formata os rótulos com vírgula e sem zeros extras', () => {
  assert.equal(tickLabel(2, 2), '2')
  assert.equal(tickLabel(-4, 2), '-4')
  assert.equal(tickLabel(0.5, 0.5), '0,5')
  assert.equal(tickLabel(0.25, 0.05), '0,25')
  assert.equal(tickLabel(0, 0.5), '0')
  assert.equal(tickLabel(-0, 2), '0')
  assert.equal(tickLabel(1500000, 500000), '1500000')
})

test('desenha um trecho por segmento, sem ligar as quebras', () => {
  const view = { cx: 0, cy: 0, scale: 32 }
  const path = pathFor([[[0, 0], [1, 1]], [[2, 2], [3, 3]]], view, size.width, size.height)
  assert.equal(path, 'M320 200L352 168M384 136L416 104')
  assert.equal(pathFor([], view, size.width, size.height), '')
})
