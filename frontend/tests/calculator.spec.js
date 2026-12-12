import { expect, test } from '@playwright/test'

async function enter(page, latex) {
  await page.waitForFunction(() => customElements.get('math-field'))
  const expressionPanel = page.getByRole('group', { name: 'Painéis da calculadora' }).getByRole('button', { name: 'Expressão' })
  if (await expressionPanel.isVisible()) {
    await expressionPanel.click()
    await expect(expressionPanel).toHaveAttribute('aria-pressed', 'true')
  }
  await page.locator('math-field').evaluate((element, value) => { element.value = value }, latex)
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
}

test('resolve, explains and restores a calculation from history', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => customElements.get('math-field'))
  await page.getByRole('button', { name: 'Usar exemplo' }).click()
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
  await expect(page.getByTestId('result')).toHaveText('16')
  await expect(page.getByText('3 + 5 = 8', { exact: true })).toBeVisible()
  await expect(page.getByText('8 × 2 = 16', { exact: true })).toBeVisible()
  const steps = page.locator('#resolution-panel ol li')
  await expect(steps.first()).toContainText('Resolva primeiro o que está entre parênteses.')
  const saved = page.getByRole('region', { name: 'Histórico' })
    .getByRole('button', { name: /\(3\+5\)×2\s*16/ }).first()
  await expect(saved).toBeVisible()
  await page.reload()
  await saved.click()
  await expect(page.getByTestId('result')).toHaveText('16')
  await expect(steps.first()).toContainText('Resolva primeiro o que está entre parênteses.')

  await enter(page, '3+5\\times 2')
  await expect(page.getByTestId('result')).toHaveText('13')
  await expect(steps.first()).toContainText('5 × 2 = 10')
  await expect(steps.first()).toContainText('Multiplique antes de somar ou subtrair no mesmo grupo.')
})

test('opens a saved calculation with steps from before explanations', async ({ page }) => {
  await page.route('**/api/calculations', route => route.fulfill({ json: [{
    id: 1,
    expression: '2+3',
    result: '5',
    steps: [{ rule: 'Somar', equation: '2 + 3 = 5' }],
    created_at: '2026-12-07T00:00:00Z',
  }] }))
  await page.goto('/')
  await page.getByRole('region', { name: 'Histórico' }).getByRole('button', { name: /2\+3\s*5/ }).click()
  await expect(page.getByTestId('result')).toHaveText('5')
  await expect(page.getByText('2 + 3 = 5', { exact: true })).toBeVisible()
  await expect(page.locator('#resolution-panel ol li p')).toHaveCount(0)
})

test('preserves fraction grouping and reports division by zero on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 })
  await page.goto('/')
  const calculation = page.waitForResponse(response =>
    response.url().endsWith('/api/calculations') && response.request().method() === 'POST')
  await enter(page, '\\frac{1+2}{4}')
  const response = await calculation
  expect(response.request().postDataJSON()).toMatchObject({ expression: '((1+2)/(4))' })
  expect(response.status()).toBe(201)
  await expect(page.getByTestId('result')).toHaveText('0,75')
  await expect(page.getByText('1 + 2 = 3', { exact: true })).toBeVisible()
  await expect(page.getByText('3 ÷ 4 = 0,75', { exact: true })).toBeVisible()
  await enter(page, '1\\div\\frac{2}{3}')
  await expect(page.getByTestId('result')).toHaveText('1,5')
  await enter(page, '\\frac{1}{0}')
  await expect(page.getByRole('alert').filter({ hasText: 'Divisão por zero' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('reuses a saved expression on mobile and keeps the original result', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await enter(page, '(3+5)\\times 2')
  await expect(page.getByTestId('result')).toHaveText('16')
  await page.reload()
  const history = page.getByRole('region', { name: 'Histórico' })
  const original = history.getByRole('button', { name: /\(3\+5\)×2\s*16/ }).first()
  await original.click()
  await expect(page.getByTestId('result')).toHaveText('16')
  const reuse = history.getByRole('button', { name: 'Usar no editor: (3+5)*2', exact: true }).first()
  await reuse.focus()
  await page.keyboard.press('Enter')
  const field = page.locator('math-field')
  await expect(field).toBeFocused()
  await expect(field).toHaveJSProperty('value', '(3+5)\\times 2')
  await expect(page.getByRole('button', { name: 'Expressão', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('End')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('3')
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
  await expect(page.getByTestId('result')).toHaveText('24')
  await expect(history.getByRole('button', { name: /\(3\+5\)×3\s*24/ }).first()).toBeVisible()
  await expect(original).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('restores a stacked fraction and can edit a legacy power', async ({ page, request }) => {
  const legacy = await request.post('/api/calculations', { data: { expression: '2^(1+2)' } })
  expect(legacy.status()).toBe(201)
  const legacyFraction = await request.post('/api/calculations', { data: { expression: '((2+3)/(4))' } })
  expect(legacyFraction.status()).toBe(201)
  await page.goto('/')
  await enter(page, '\\frac{1+2}{4}')
  await page.reload()
  const history = page.getByRole('region', { name: 'Histórico' })
  await history.getByRole('button', { name: 'Usar no editor: ((1+2)/(4))', exact: true }).first().click()
  const field = page.locator('math-field')
  await expect(field).toHaveJSProperty('value', '\\frac{1+2}{4}')
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
  await expect(page.getByTestId('result')).toHaveText('0,75')

  await history.getByRole('button', { name: 'Usar no editor: ((2+3)/(4))', exact: true }).first().click()
  await expect(field).toHaveJSProperty('value', '\\frac{2+3}{4}')
  await expect(field).toBeFocused()

  const usePower = history.getByRole('button', { name: 'Usar no editor: 2^(1+2)', exact: true }).first()
  const useFraction = await history.getByRole('button', { name: 'Usar no editor: ((2+3)/(4))', exact: true }).first().elementHandle()
  // Switch again within the same event turn, before MathLive settles the previous focus.
  await usePower.evaluate((power, fraction) => {
    fraction.focus()
    fraction.click()
    power.focus()
    power.click()
  }, useFraction)
  await expect(field).toBeFocused()
  await expect(field).toHaveJSProperty('value', '2^{1+2}')
  await field.press('End')
  await field.press('Shift+Equal')
  await field.press('1')
  await expect(field).toHaveJSProperty('value', '2^{1+2}+1')
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
  await expect(page.getByTestId('result')).toHaveText('9')
})

test('shows what to correct in incomplete and oversized expressions', async ({ page }) => {
  await page.goto('/')
  await enter(page, '1+')
  await expect(page.getByRole('alert').filter({ hasText: 'Era esperado um número' })).toBeVisible()
  await enter(page, '10' + '+1'.repeat(79) + '0')
  await expect(page.getByRole('alert').filter({ hasText: 'até 160 caracteres' })).toBeVisible()
})

test('follows the system and persists the chosen theme without horizontal overflow', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('/')
  const picker = page.getByRole('group', { name: 'Tema' })
  const system = picker.getByRole('button', { name: 'Sistema' })
  const light = picker.getByRole('button', { name: 'Claro' })
  const dark = picker.getByRole('button', { name: 'Escuro' })
  await expect(system).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await light.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
  await page.reload()
  await expect(light).toHaveAttribute('aria-pressed', 'true')
  await dark.click()
  await page.reload()
  await expect(dark).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('keeps both panels equal and moves to the mobile result', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const editor = page.locator('#editor-panel')
  const resolution = page.locator('#resolution-panel')
  const dimensions = async locator => {
    const { width, height } = await locator.boundingBox()
    return { width, height }
  }
  expect(await dimensions(editor)).toEqual(await dimensions(resolution))

  await page.setViewportSize({ width: 320, height: 780 })
  const panelNav = page.getByRole('group', { name: 'Painéis da calculadora' })
  const expressionButton = panelNav.getByRole('button', { name: 'Expressão' })
  const resolutionButton = panelNav.getByRole('button', { name: 'Resolução' })
  await expect(expressionButton).toHaveAttribute('aria-pressed', 'true')
  await enter(page, '(3+5)\\times 2')
  await expect(resolutionButton).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('result')).toBeInViewport()
  await expect(page.getByTestId('result')).toHaveText('16')
  expect(await dimensions(editor)).toEqual(await dimensions(resolution))
  await page.locator('.workbench').evaluate(rail => rail.scrollTo({ left: 0, behavior: 'instant' }))
  await expect(expressionButton).toHaveAttribute('aria-pressed', 'true')
  await resolutionButton.focus()
  await page.keyboard.press('Enter')
  await expect(resolutionButton).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
