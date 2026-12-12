import { expect, test } from '@playwright/test'

async function ready(page) {
  await page.waitForFunction(() => customElements.get('math-field'))
  const expressionPanel = page.getByRole('group', { name: 'Painéis da calculadora' }).getByRole('button', { name: 'Expressão' })
  if (await expressionPanel.isVisible()) {
    await expressionPanel.click()
    await expect(expressionPanel).toHaveAttribute('aria-pressed', 'true')
  }
}

async function system(page, first, second) {
  await ready(page)
  if (await page.locator('math-field').count() === 1) {
    await page.getByRole('button', { name: 'Adicionar equação', exact: true }).click()
  }
  await expect(page.locator('math-field')).toHaveCount(2)
  await page.locator('math-field').nth(0).evaluate((element, value) => { element.value = value }, first)
  await page.locator('math-field').nth(1).evaluate((element, value) => { element.value = value }, second)
}

const calculate = page => page.getByRole('button', { name: 'Calcular', exact: true }).click()

test('adds a second equation, solves the system and explains each step', async ({ page }) => {
  await page.goto('/')
  await ready(page)
  await expect(page.getByRole('textbox', { name: 'Expressão matemática' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Adicionar equação', exact: true }).click()
  await expect(page.getByText('Equação 1', { exact: true })).toBeVisible()
  await expect(page.getByText('Equação 2', { exact: true })).toBeVisible()
  await expect(page.locator('math-field').nth(1)).toBeFocused()
  await expect(page.locator('#x-value')).toHaveCount(0)
  await system(page, 'x+y=5', 'x-y=1')
  const calculation = page.waitForResponse(response =>
    response.url().endsWith('/api/calculations') && response.request().method() === 'POST')
  await calculate(page)
  const response = await calculation
  expect(response.request().postDataJSON()).toMatchObject({ expression: 'x+y=5; x-y=1', latex: 'x+y=5\\\\x-y=1' })
  expect((await response.json()).kind).toBe('system')
  await expect(page.getByTestId('result')).toHaveText('x = 3 e y = 2')
  await expect(page.locator('.answer span')).toHaveText('Solução')
  await expect(page.locator('p.visually-hidden[role="status"]')).toHaveText('Solução: x = 3 e y = 2')
  const steps = page.locator('#resolution-panel ol li')
  await expect(steps).toHaveCount(6)
  await expect(steps.nth(0)).toContainText('Isolar x')
  await expect(steps.nth(0)).toContainText('x = 5 − y')
  await expect(steps.nth(5)).toContainText('5 = 5; 1 = 1')
})

test('explains a system without a solution and one with infinitely many', async ({ page }) => {
  await page.goto('/')
  await system(page, 'x+y=1', 'x+y=2')
  await calculate(page)
  await expect(page.getByTestId('result')).toHaveText('Sem solução')
  await expect(page.getByText('retas paralelas que nunca se cruzam')).toBeVisible()
  await system(page, '2x+2y=2', 'x+y=1')
  await calculate(page)
  await expect(page.getByTestId('result')).toHaveText('Infinitas soluções')
})

test('eliminates a variable when no coefficient is one', async ({ page }) => {
  await page.goto('/')
  await system(page, '2x+3y=13', '3x-2y=0')
  await calculate(page)
  await expect(page.getByTestId('result')).toHaveText('x = 2 e y = 3')
  await expect(page.getByText('6x + 9y = 39; 6x − 4y = 0', { exact: true })).toBeVisible()
})

test('draws both lines and marks where they cross', async ({ page }) => {
  await page.goto('/')
  await system(page, 'x+y=5', 'x-y=1')
  const request = page.waitForRequest(request => request.url().endsWith('/api/plots'))
  await page.getByRole('button', { name: 'Traçar gráfico', exact: true }).click()
  expect((await request).postDataJSON()).toMatchObject({ expression: 'x+y=5; x-y=1' })
  await expect(page.getByRole('region', { name: 'Gráfico' }).getByText('x + y = 5 e x − y = 1', { exact: true })).toBeVisible()
  await expect(page.locator('#graph-description')).toContainText('As retas se cruzam em (3, 2).')
  await expect(page.getByTestId('graph-point-intersection')).toContainText('(3, 2)')
  const curve = await page.getByTestId('graph-curve').getAttribute('d')
  expect(curve.match(/M/g)).toHaveLength(2)
})

test('inserts y from the symbol buttons into the field that has focus', async ({ page }) => {
  await page.goto('/')
  await ready(page)
  await page.getByRole('button', { name: 'Adicionar equação', exact: true }).click()
  await page.locator('math-field').nth(0).focus()
  await page.getByRole('button', { name: 'Inserir y', exact: true }).click()
  await page.locator('math-field').nth(1).focus()
  await page.getByRole('button', { name: 'Inserir x', exact: true }).click()
  await expect.poll(() => page.locator('math-field').nth(0).evaluate(element => element.value)).toBe('y')
  await expect.poll(() => page.locator('math-field').nth(1).evaluate(element => element.value)).toBe('x')
})

test('reopens a saved system with one field for each equation', async ({ page }) => {
  await page.goto('/')
  await system(page, '2x+3y=12', 'x-y=1')
  await calculate(page)
  await expect(page.getByTestId('result')).toHaveText('x = 3 e y = 2')
  await page.reload()
  await ready(page)
  await expect(page.locator('math-field')).toHaveCount(1)
  await page.getByRole('button', { name: 'Usar no editor: 2x+3y=12; x-y=1' }).first().click()
  await expect(page.locator('math-field')).toHaveCount(2)
  await expect(page.locator('math-field').nth(0)).toBeFocused()
  await expect.poll(() => page.locator('math-field').nth(0).evaluate(element => element.value)).toBe('2x+3y=12')
  await expect.poll(() => page.locator('math-field').nth(1).evaluate(element => element.value)).toBe('x-y=1')
  await calculate(page)
  await expect(page.getByTestId('result')).toHaveText('x = 3 e y = 2')
  await page.getByRole('button', { name: 'Remover equação', exact: true }).click()
  await expect(page.locator('math-field')).toHaveCount(1)
  await expect(page.locator('#x-value')).toBeVisible()
})

test('shows what to correct and focuses the equation that needs it', async ({ page }) => {
  await page.goto('/')
  await system(page, 'x+y=5', '')
  await calculate(page)
  await expect(page.getByRole('alert').filter({ hasText: 'Escreva a equação 2.' })).toBeVisible()
  await expect(page.locator('math-field').nth(1)).toBeFocused()
  await expect(page.locator('math-field').nth(1)).toHaveAttribute('aria-invalid', 'true')
  await system(page, 'x=1', 'x=2')
  await calculate(page)
  await expect(page.getByRole('alert').filter({ hasText: 'Use x e y no sistema' })).toBeVisible()
  await expect(page.locator('math-field').nth(0)).toBeFocused()
  await system(page, 'x^2+y=5', 'x-y=1')
  await calculate(page)
  await expect(page.getByRole('alert').filter({ hasText: 'sistemas de equações de 1º grau' })).toBeVisible()
})

test('works with the keyboard alone', async ({ page }) => {
  await page.goto('/')
  await ready(page)
  const add = page.getByRole('button', { name: 'Adicionar equação', exact: true })
  await add.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('math-field').nth(1)).toBeFocused()
  await page.keyboard.type('x+y=5')
  await page.locator('math-field').nth(0).focus()
  await page.keyboard.type('x-y=1')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('result')).toHaveText('x = 3 e y = 2')
})

for (const scheme of ['light', 'dark']) {
  test(`keeps two equations and the graph inside a 320 px page in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.setViewportSize({ width: 320, height: 780 })
    await page.goto('/')
    await system(page, '2x+3y=13', '3x-2y=0')
    await calculate(page)
    await expect(page.getByTestId('result')).toHaveText('x = 2 e y = 3')
    await expect(page.getByTestId('result')).toBeInViewport()
    await page.getByRole('button', { name: 'Expressão', exact: true }).click()
    await page.getByRole('button', { name: 'Traçar gráfico', exact: true }).click()
    await expect(page.getByTestId('graph-point-intersection')).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
}
