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

const announcement = page => page.locator('p.visually-hidden[role="status"]')

test('solves a first degree equation, explains it and checks the answer', async ({ page }) => {
  await page.goto('/')
  const calculation = page.waitForResponse(response =>
    response.url().endsWith('/api/calculations') && response.request().method() === 'POST')
  await enter(page, '2x+3=11')
  const response = await calculation
  expect(response.request().postDataJSON()).toMatchObject({ expression: '2x+3=11' })
  expect((await response.json()).kind).toBe('equation')
  await expect(page.getByTestId('result')).toHaveText('x = 4')
  await expect(page.locator('.answer span')).toHaveText('Solução')
  await expect(announcement(page)).toHaveText('Solução: x = 4')
  const steps = page.locator('#resolution-panel ol li')
  await expect(steps).toHaveCount(3)
  await expect(steps.nth(0)).toContainText('Isolar o termo com x')
  await expect(steps.nth(0)).toContainText('2x = 8')
  await expect(steps.nth(0)).toContainText('Subtraia 3 dos dois lados. Do lado direito, 11 − 3 = 8.')
  await expect(steps.nth(1)).toContainText('x = 4')
  await expect(steps.nth(2)).toContainText('11 = 11')
})

test('solves a quadratic equation with the discriminant', async ({ page }) => {
  await page.goto('/')
  await enter(page, 'x^2-5x+6=0')
  await expect(page.getByTestId('result')).toHaveText('x = 2 ou x = 3')
  await expect(page.getByText('Δ = (-5)² − 4 × 1 × 6 = 1', { exact: true })).toBeVisible()
  await expect(page.getByText('x₁ = (5 + 1) ÷ (2 × 1) = 3', { exact: true })).toBeVisible()
  await expect(page.getByText('x₂ = (5 − 1) ÷ (2 × 1) = 2', { exact: true })).toBeVisible()
  await enter(page, 'x^2-2=0')
  await expect(page.getByTestId('result')).toHaveText('x ≈ -1,414213562373 ou x ≈ 1,414213562373')
  await enter(page, 'x^2+4=0')
  await expect(page.getByTestId('result')).toHaveText('Sem solução real')
})

test('solves a cubic equation with the rational root and Briot-Ruffini', async ({ page }) => {
  await page.goto('/')
  await enter(page, 'x^3-6x^2+11x-6=0')
  await expect(page.getByTestId('result')).toHaveText('x = 1 ou x = 2 ou x = 3')
  await expect(page.getByText('±1, ±2, ±3, ±6', { exact: true })).toBeVisible()
  await expect(page.getByText('P(1) = 0', { exact: true })).toBeVisible()
  await expect(page.getByText('(x − 1)(x² − 5x + 6) = 0', { exact: true })).toBeVisible()
  await enter(page, 'x^3-8=0')
  await expect(page.getByTestId('result')).toHaveText('x = 2')
  await expect(page.getByText('O quociente não tem raiz real, então x = 2 é a única solução real.')).toBeVisible()
  await enter(page, 'x^3-2=0')
  await expect(page.getByTestId('result')).toHaveText('x ≈ 1,259921049895')
  await enter(page, 'x^3-3x+1=0')
  await expect(page.getByTestId('result')).toHaveText('x ≈ -1,879385241572 ou x ≈ 0,347296355334 ou x ≈ 1,532088886238')
})

test('explains equations without a solution and with every number as a solution', async ({ page }) => {
  await page.goto('/')
  await enter(page, 'x+1=x+2')
  await expect(page.getByTestId('result')).toHaveText('Sem solução')
  await expect(page.getByText('Os dois lados nunca ficam iguais, então a equação não tem solução.')).toBeVisible()
  await enter(page, '2\\left(x+1\\right)=2x+2')
  await expect(page.getByTestId('result')).toHaveText('Qualquer número real')
})

test('reuses a saved equation in the editor', async ({ page }) => {
  await page.goto('/')
  await enter(page, '3\\left(x+1\\right)=2x+7')
  await expect(page.getByTestId('result')).toHaveText('x = 4')
  await page.reload()
  await page.getByRole('button', { name: 'Usar no editor: 3(x+1)=2x+7' }).first().click()
  await expect(page.locator('math-field')).toBeFocused()
  await expect.poll(() => page.locator('math-field').evaluate(element => element.value)).toContain('=')
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
  await expect(page.getByTestId('result')).toHaveText('x = 4')
})

test('shows what to correct in an invalid equation', async ({ page }) => {
  await page.goto('/')
  await enter(page, 'x^{4}=16')
  await expect(page.getByRole('alert').filter({ hasText: 'até o 3º grau' })).toBeVisible()
  await expect(page.locator('math-field')).toBeFocused()
  await enter(page, '2=3')
  await expect(page.getByRole('alert').filter({ hasText: 'Inclua x na equação' })).toBeVisible()
})

test('inserts the equals sign from the symbol buttons', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => customElements.get('math-field'))
  await page.getByRole('button', { name: 'Inserir x', exact: true }).click()
  await page.getByRole('button', { name: 'Inserir igual', exact: true }).click()
  await expect.poll(() => page.locator('math-field').evaluate(element => element.value)).toBe('x=')
})

test('keeps a long cubic resolution inside a 320 px page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('/')
  await enter(page, 'x^3-6x^2+11x-6=0')
  await expect(page.getByTestId('result')).toHaveText('x = 1 ou x = 2 ou x = 3')
  await expect(page.getByTestId('result')).toBeInViewport()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('keeps a long quadratic resolution inside a 320 px page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('/')
  await enter(page, 'x^2-5x+6=0')
  await expect(page.getByTestId('result')).toHaveText('x = 2 ou x = 3')
  await expect(page.getByTestId('result')).toBeInViewport()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
