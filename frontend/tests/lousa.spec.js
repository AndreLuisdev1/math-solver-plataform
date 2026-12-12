import { expect, test } from '@playwright/test'

// A escrita a giz só acontece sem a preferência de movimento reduzido.
test.use({ reducedMotion: 'no-preference' })

async function solve(page, latex) {
  await page.waitForFunction(() => customElements.get('math-field'))
  await page.locator('math-field').first().evaluate((element, value) => { element.value = value }, latex)
  const response = page.waitForResponse(answer =>
    answer.url().endsWith('/api/calculations') && answer.request().method() === 'POST')
  await page.getByRole('button', { name: 'Resolver na lousa', exact: true }).click()
  return (await response).json()
}

// Guarda, em ordem, cada passo que começou a ser escrito e quando a resposta apareceu.
const recordLesson = page => page.evaluate(() => {
  window.lesson = []
  const board = document.querySelector('#resolution-panel')
  new MutationObserver(() => {
    const writing = board.querySelector('[data-step="writing"]')
    const mark = writing ? 'passo ' + [...writing.parentElement.children].indexOf(writing) : null
    if (board.querySelector('.answer[data-shown="true"]')) {
      if (window.lesson.at(-1) !== 'resposta') window.lesson.push('resposta')
    } else if (mark && window.lesson.at(-1) !== mark) window.lesson.push(mark)
  }).observe(board, { subtree: true, attributes: true, childList: true })
})

test('writes each step of 2x + 3 = 11 in order and ends with x = 4', async ({ page }) => {
  await page.goto('/')
  await recordLesson(page)
  const data = await solve(page, '2x+3=11')
  const board = page.getByRole('region', { name: 'Lousa' })
  const steps = board.getByRole('listitem')
  await expect(steps).toHaveCount(3)
  await expect(page.locator('.answer')).toHaveAttribute('data-shown', 'false')
  await expect(page.getByRole('button', { name: 'Pular animação' })).toBeVisible()

  await expect(page.locator('.answer')).toHaveAttribute('data-shown', 'true', { timeout: 10_000 })
  expect(await page.evaluate(() => window.lesson)).toEqual(['passo 0', 'passo 1', 'passo 2', 'resposta'])
  await expect(page.getByTestId('result')).toHaveText('x = 4')
  await expect(page.locator('.problem')).toHaveText('2x+3=11')

  // O texto da lousa é o mesmo da API e pode ser selecionado.
  for (const [index, step] of data.steps.entries()) {
    await expect(steps.nth(index).locator('span')).toHaveText(step.rule)
    await expect(steps.nth(index).locator('strong')).toHaveText(step.equation)
    await expect(steps.nth(index).locator('p')).toHaveText(step.explanation)
  }
  const selected = await page.evaluate(() => {
    getSelection().selectAllChildren(document.querySelector('#resolution-panel ol'))
    return getSelection().toString()
  })
  expect(selected).toContain('Subtraia 3 dos dois lados')
  await expect(page.getByRole('button', { name: 'Repetir explicação' })).toBeVisible()
})

test('skips to the whole lesson and repeats it from the first step', async ({ page }) => {
  await page.goto('/')
  await solve(page, 'x^3-6x^2+11x-6=0')
  const control = page.getByRole('button', { name: 'Pular animação' })
  await control.click()
  await expect(page.locator('[data-step="written"]')).toHaveCount(9)
  await expect(page.locator('.answer')).toHaveAttribute('data-shown', 'true')
  const replay = page.getByRole('button', { name: 'Repetir explicação' })
  await expect(replay).toBeFocused()

  await replay.click()
  await expect(page.locator('[data-step="writing"]')).toHaveCount(1)
  await expect(page.locator('#resolution-panel li').first()).toHaveAttribute('data-step', 'writing')
  await expect(page.locator('.answer')).toHaveAttribute('data-shown', 'false')
  await expect(page.getByRole('button', { name: 'Pular animação' })).toBeFocused()
})

test('shows the whole lesson at once with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await solve(page, '2x+3=11')
  await expect(page.locator('[data-step="written"]')).toHaveCount(3)
  await expect(page.locator('.answer')).toHaveAttribute('data-shown', 'true')
  await expect(page.getByRole('button', { name: 'Pular animação' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Repetir explicação' })).toHaveCount(0)
})

test('stops writing when reduced motion is turned on during the lesson', async ({ page }) => {
  await page.goto('/')
  await solve(page, '2x+3=11')
  await expect(page.locator('[data-step="writing"]')).toHaveCount(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('[data-step="written"]')).toHaveCount(3)
  await expect(page.locator('.answer')).toHaveAttribute('data-shown', 'true')
})

for (const colorScheme of ['light', 'dark']) {
  test(`fits the board in 320 px in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width: 320, height: 780 })
    await page.goto('/')
    await solve(page, 'x^3-6x^2+11x-6=0')
    await page.getByRole('button', { name: 'Pular animação' }).click()
    await expect(page.getByTestId('result')).toHaveText('x = 1 ou x = 2 ou x = 3')
    const board = page.locator('#resolution-panel')
    expect(await board.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
}
