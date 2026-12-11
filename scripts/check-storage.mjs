import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

const endpoint = new URL('/api/calculations', process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:' + (process.env.APP_PORT || '8085'))
const send = (expression, latex, extra = {}) => fetch(endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Connection: 'close' },
  body: JSON.stringify({ expression, latex, ...extra }),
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

assert.equal(saved.x, null)
assert.equal(saved.angle, 'deg')

const withX = await send('sen(x)+1', undefined, { x: '30', angle: 'deg' })
assert.equal(withX.status, 201)
const savedWithX = await withX.json()
assert.equal(savedWithX.result, '1,5')
assert.equal(savedWithX.x, '30')
assert.equal(savedWithX.angle, 'deg')
assert.equal(savedWithX.steps[0].equation, 'x = 30')

assert.equal(saved.kind, 'calculation')

const equation = await send('x^2-5x+6=0')
assert.equal(equation.status, 201)
const savedEquation = await equation.json()
assert.equal(savedEquation.result, 'x = 2 ou x = 3')
assert.equal(savedEquation.kind, 'equation')
assert.equal(savedEquation.x, null)
assert.equal(savedEquation.steps[1].equation, 'Δ = (-5)² − 4 × 1 × 6 = 1')

const system = await send('x+y=5; x-y=1')
assert.equal(system.status, 201)
const savedSystem = await system.json()
assert.equal(savedSystem.result, 'x = 3 e y = 2')
assert.equal(savedSystem.kind, 'system')
assert.equal(savedSystem.expression, 'x+y=5; x-y=1')
assert.equal(savedSystem.steps[0].equation, 'x = 5 − y')

const history = await readHistory()
assert.deepEqual(history[0], savedSystem)
assert.deepEqual(history[1], savedEquation)
assert.deepEqual(history[2], savedWithX)
assert.deepEqual(history[3], saved)
const legacy = history.find(item => item.id === legacyId)
assert.equal(legacy.latex, null)
assert.equal(legacy.x, null)
assert.equal(legacy.angle, null)
assert.equal(legacy.kind, null)
assert.deepEqual(legacy.steps, [{ rule: 'Somar', equation: '2 + 3 = 5' }])
for (const [invalid, detail] of [
  ['1/0', 'Divisão por zero não é permitida.'],
  ['1+', 'Era esperado um número ou uma expressão entre parênteses.'],
  ['x+1', 'Informe o valor de x para calcular.'],
  ['tan(90)', 'A tangente não existe para este ângulo.'],
  ['x^4=16', 'Só resolvemos equações até o 3º grau.'],
  ['2=3', 'Inclua x na equação para encontrar a solução.'],
  ['x+y=5;', 'Escreva duas equações separadas por ponto e vírgula.'],
  ['x+y=5; x=1; y=2', 'Escreva duas equações separadas por ponto e vírgula.'],
  ['x^2+y=5; x-y=1', 'Só resolvemos sistemas de equações de 1º grau, sem potências nem produtos entre x e y.'],
  ['1'.repeat(161), 'string_too_long'],
]) {
  const rejected = await send(invalid)
  assert.equal(rejected.status, 422, invalid)
  const body = await rejected.json()
  assert.equal(Array.isArray(body.detail) ? body.detail[0].type : body.detail, detail)
}
assert.deepEqual(await readHistory(), history)

const plotResponse = await fetch(new URL('/api/plots', endpoint), {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Connection: 'close' },
  body: JSON.stringify({ expression: 'y=x^2-5x+6', x_min: -10, x_max: 10, y_min: -7, y_max: 7 }),
  signal: AbortSignal.timeout(10_000),
})
assert.equal(plotResponse.status, 200)
const plot = await plotResponse.json()
assert.deepEqual(plot.points.filter(point => point.kind === 'root').map(point => point.label), ['x = 2', 'x = 3'])
assert.equal(plot.angle_unit, 'rad')
assert.deepEqual(await readHistory(), history, 'O gráfico não deve criar registro no histórico.')

execFileSync('docker', ['compose', 'down'], { stdio: 'inherit' })
execFileSync('docker', ['compose', 'up', '--no-build', '-d', '--wait'], { stdio: 'inherit' })
const recovered = await readHistory()
assert.deepEqual(recovered.find(item => item.id === saved.id), saved)
assert.deepEqual(recovered.find(item => item.id === savedWithX.id), savedWithX)
assert.deepEqual(recovered.find(item => item.id === savedEquation.id), savedEquation)
assert.deepEqual(recovered.find(item => item.id === savedSystem.id), savedSystem)
console.log('O histórico e os passos sobreviveram à recriação dos serviços.')
