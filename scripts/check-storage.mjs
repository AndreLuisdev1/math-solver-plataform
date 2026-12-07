import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

const endpoint = new URL('/api/calculations', process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:' + (process.env.APP_PORT || '8085'))
const send = (expression, latex) => fetch(endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Connection: 'close' },
  body: JSON.stringify({ expression, latex }),
  signal: AbortSignal.timeout(10_000),
})
const readHistory = async () => {
  const response = await fetch(endpoint, { headers: { Connection: 'close' }, signal: AbortSignal.timeout(10_000) })
  assert.equal(response.status, 200)
  return response.json()
}

const legacyId = Number(execFileSync('docker', [
  'compose', 'exec', '-T', 'db', 'psql', '-U', 'calculator', '-d', 'calculator', '-Atq',
  '-c', "INSERT INTO calculations (expression, result, steps) VALUES ('2+3', '5', '[{\"rule\":\"Somar\",\"equation\":\"2 + 3 = 5\"}]') RETURNING id",
], { encoding: 'utf8' }).trim())
assert.ok(Number.isSafeInteger(legacyId) && legacyId > 0)

const expression = '((1+2)/(4))'
const latex = '\\frac{1+2}{4}'
const response = await send(expression, latex)
assert.equal(response.status, 201)
const saved = await response.json()
assert.equal(saved.expression, expression)
assert.equal(saved.latex, latex)
assert.equal(saved.result, '0,75')
assert.deepEqual(saved.steps, [
  { rule: 'Somar', equation: '1 + 2 = 3', explanation: 'Resolva primeiro o que está entre parênteses.' },
  { rule: 'Dividir', equation: '3 ÷ 4 = 0,75', explanation: 'Divida antes de somar ou subtrair no mesmo grupo.' },
])

const history = await readHistory()
assert.deepEqual(history[0], saved)
const legacy = history.find(item => item.id === legacyId)
assert.equal(legacy.latex, null)
assert.deepEqual(legacy.steps, [{ rule: 'Somar', equation: '2 + 3 = 5' }])
for (const [invalid, detail] of [
  ['1/0', 'Divisão por zero não é permitida.'],
  ['1+', 'Era esperado um número ou uma expressão entre parênteses.'],
  ['1'.repeat(161), 'string_too_long'],
]) {
  const rejected = await send(invalid)
  assert.equal(rejected.status, 422, invalid)
  const body = await rejected.json()
  assert.equal(Array.isArray(body.detail) ? body.detail[0].type : body.detail, detail)
}
assert.deepEqual(await readHistory(), history)

execFileSync('docker', ['compose', 'down'], { stdio: 'inherit' })
execFileSync('docker', ['compose', 'up', '--no-build', '-d', '--wait'], { stdio: 'inherit' })
assert.deepEqual((await readHistory()).find(item => item.id === saved.id), saved)
console.log('O histórico e os passos sobreviveram à recriação dos serviços.')
