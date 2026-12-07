import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

const endpoint = new URL('/api/calculations', process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:' + (process.env.APP_PORT || '8085'))
const send = expression => fetch(endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Connection: 'close' },
  body: JSON.stringify({ expression }),
  signal: AbortSignal.timeout(10_000),
})
const readHistory = async () => {
  const response = await fetch(endpoint, { headers: { Connection: 'close' }, signal: AbortSignal.timeout(10_000) })
  assert.equal(response.status, 200)
  return response.json()
}

const response = await send('(7+2)*3')
assert.equal(response.status, 201)
const saved = await response.json()
assert.equal(saved.result, '27')
assert.deepEqual(saved.steps.map(step => step.equation), ['7 + 2 = 9', '9 × 3 = 27'])
assert.equal((await send('1/0')).status, 422)
assert.ok(!(await readHistory()).some(item => item.id > saved.id && item.expression === '1/0'))

execFileSync('docker', ['compose', 'down'], { stdio: 'inherit' })
execFileSync('docker', ['compose', 'up', '--no-build', '-d', '--wait'], { stdio: 'inherit' })
assert.deepEqual((await readHistory()).find(item => item.id === saved.id), saved)
console.log('O histórico e os passos sobreviveram à recriação dos serviços.')
