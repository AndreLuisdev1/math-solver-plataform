// Geometry for the graph. The view is a centre in graph units plus a scale in pixels per unit.
const MIN_SCALE = 0.05
const MAX_SCALE = 20000
const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places

// Fits at least x from -10 to 10 and y from -7 to 7 in the box.
export function initialView(width, height) {
  return { cx: 0, cy: 0, scale: Math.min(width / 20, height / 14) }
}

export function bounds({ cx, cy, scale }, width, height) {
  const halfWidth = width / (2 * scale)
  const halfHeight = height / (2 * scale)
  return {
    xMin: round(cx - halfWidth, 9),
    xMax: round(cx + halfWidth, 9),
    yMin: round(cy - halfHeight, 9),
    yMax: round(cy + halfHeight, 9),
  }
}

export function toScreen({ cx, cy, scale }, x, y, width, height) {
  return [width / 2 + (x - cx) * scale, height / 2 - (y - cy) * scale]
}

export function zoomBy(view, factor, width, height, pointer = [width / 2, height / 2]) {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * factor))
  const x = view.cx + (pointer[0] - width / 2) / view.scale
  const y = view.cy - (pointer[1] - height / 2) / view.scale
  return { cx: x - (pointer[0] - width / 2) / scale, cy: y + (pointer[1] - height / 2) / scale, scale }
}

export function panBy(view, dx, dy) {
  return { ...view, cx: view.cx - dx / view.scale, cy: view.cy + dy / view.scale }
}

// Moves the view by a fraction of its width and height. Positive values go right and up.
export function shiftBy(view, fractionX, fractionY, width, height) {
  return { ...view, cx: view.cx + (fractionX * width) / view.scale, cy: view.cy + (fractionY * height) / view.scale }
}

export function niceTicks(min, max, target) {
  const raw = (max - min) / Math.max(1, target)
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const normal = raw / magnitude
  const step = (normal < 1.5 ? 1 : normal < 3 ? 2 : normal < 7 ? 5 : 10) * magnitude
  const ticks = []
  for (let k = Math.ceil(min / step - 1e-9); k <= Math.floor(max / step + 1e-9); k++) {
    ticks.push(Number((k * step).toPrecision(12)))
  }
  return ticks
}

export function tickStep(ticks) {
  return ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : 1
}

export function tickLabel(value, step) {
  const decimals = Math.min(8, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)))
  let text = value.toFixed(decimals)
  if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '')
  return (text === '-0' ? '0' : text).replace('.', ',')
}

export function pathFor(segments, view, width, height) {
  return segments.map(segment => segment.map(([x, y], index) => {
    const [px, py] = toScreen(view, x, y, width, height)
    return (index === 0 ? 'M' : 'L') + round(px, 2) + ' ' + round(py, 2)
  }).join('')).join('')
}
