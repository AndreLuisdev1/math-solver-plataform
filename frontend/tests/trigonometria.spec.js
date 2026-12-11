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

test('calculates an exact sine in degrees and explains the step', async ({ page }) => {
  await page.goto('/')
  const calculation = page.waitForResponse(response =>
    response.url().endsWith('/api/calculations') && response.request().method() === 'POST')
  await enter(page, '\\sin\\left(30\\right)+\\frac{1}{2}')
  const response = await calculation
  expect(response.request().postDataJSON()).toMatchObject({ expression: 'sen(30)+((1)/(2))', angle: 'deg' })
  await expect(page.getByTestId('result')).toHaveText('1')
  const steps = page.locator('#resolution-panel ol li')
  await expect(steps.first()).toContainText('Calcular o seno')
  await expect(steps.first()).toContainText('sen(30°) = 0,5')
  await expect(steps.first()).toContainText('O seno de 30° vale 0,5.')
})

test('marks irrational values as approximate', async ({ page }) => {
  await page.goto('/')
  await enter(page, '\\sin\\left(45\\right)')
  await expect(page.getByTestId('result')).toHaveText('≈ 0,707106781187')
  await expect(page.locator('#resolution-panel ol li').first()).toContainText('não é um número racional')
  await enter(page, '2\\times \\pi')
  await expect(page.getByTestId('result')).toHaveText('≈ 6,28318530718')
})

test('sends radians when the angle unit changes', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('radio', { name: 'Radianos' }).check()
  const calculation = page.waitForResponse(response =>
    response.url().endsWith('/api/calculations') && response.request().method() === 'POST')
  await enter(page, '\\sin\\left(1\\right)')
  expect((await calculation).request().postDataJSON()).toMatchObject({ angle: 'rad' })
  await expect(page.getByTestId('result')).toHaveText('≈ 0,841470984808')
  await expect(page.getByText('sen(1 rad) ≈ 0,841470984808', { exact: true })).toBeVisible()
})

test('asks for x, calculates with it and restores it from the history', async ({ page }) => {
  await page.goto('/')
  await enter(page, '7x')
  await expect(page.getByRole('alert').filter({ hasText: 'use um operador' })).toBeVisible()
  await enter(page, 'x+7')
  const alert = page.getByRole('alert').filter({ hasText: 'Informe o valor de x' })
  await expect(alert).toBeVisible()
  const field = page.getByLabel('Valor de x')
  await expect(field).toBeFocused()
  await expect(field).toHaveAttribute('aria-invalid', 'true')

  await field.fill('3')
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
  await expect(page.getByTestId('result')).toHaveText('10')
  await expect(page.getByText('x = 3', { exact: true })).toBeVisible()
  await expect(page.getByText('3 + 7 = 10', { exact: true })).toBeVisible()

  await field.fill('')
  await page.getByRole('radio', { name: 'Radianos' }).check()
  await page.getByRole('button', { name: /Usar no editor: x\+7/ }).first().click()
  await expect(field).toHaveValue('3')
  await expect(page.getByRole('radio', { name: 'Graus' })).toBeChecked()
  await expect(page.locator('math-field')).toBeFocused()
})

test('rejects an invalid value of x with a message and focus on the field', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Valor de x').fill('abc')
  await enter(page, 'x+1')
  await expect(page.getByRole('alert').filter({ hasText: 'valor de x como um número' })).toBeVisible()
  await expect(page.getByLabel('Valor de x')).toBeFocused()
})

test('reports a tangent that does not exist', async ({ page }) => {
  await page.goto('/')
  await enter(page, '\\tan\\left(90\\right)')
  await expect(page.getByRole('alert').filter({ hasText: 'A tangente não existe' })).toBeVisible()
})

test('inserts functions from the symbol buttons', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => customElements.get('math-field'))
  for (const name of ['Inserir seno', 'Inserir pi', 'Inserir x']) {
    await page.getByRole('button', { name, exact: true }).click()
  }
  await expect.poll(() => page.locator('math-field').evaluate(element => element.value)).toMatch(/\\sin.*\\pi.*x/)
})
