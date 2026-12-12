import { expect, test } from '@playwright/test'

async function fill(page, latex) {
  await page.waitForFunction(() => customElements.get('math-field'))
  const expressionPanel = page.getByRole('group', { name: 'Painéis da calculadora' }).getByRole('button', { name: 'Expressão' })
  if (await expressionPanel.isVisible()) {
    await expressionPanel.click()
    await expect(expressionPanel).toHaveAttribute('aria-pressed', 'true')
  }
  await page.locator('math-field').evaluate((element, value) => { element.value = value }, latex)
}

async function draw(page, latex) {
  await fill(page, latex)
  await page.getByRole('button', { name: 'Traçar gráfico', exact: true }).click()
}

const graph = page => page.getByRole('region', { name: 'Gráfico' })
const description = page => page.locator('#graph-description')

test('draws a parabola that crosses the axis where the equation has its solutions', async ({ page }) => {
  await page.goto('/')
  const request = page.waitForRequest(request => request.url().endsWith('/api/plots'))
  await draw(page, 'y=x^2-5x+6')
  const body = (await request).postDataJSON()
  expect(body).toMatchObject({ expression: 'y=x^2-5x+6' })
  expect(body.x_min).toBeLessThanOrEqual(-10)
  expect(body.y_max).toBeGreaterThanOrEqual(7)
  await expect(graph(page).getByText('y = x^2 − 5x + 6', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: 'y = x^2 − 5x + 6' })).toBeVisible()
  await expect(description(page)).toContainText('cruza o eixo x em x = 2 e x = 3')
  await expect(description(page)).toContainText('eixo y em y = 6')
  const roots = page.getByTestId('graph-point-root')
  await expect(roots).toHaveCount(2)
  await expect(roots.nth(0)).toContainText('x = 2')
  await expect(roots.nth(1)).toContainText('x = 3')
  await expect(page.getByTestId('graph-point-intercept')).toContainText('y = 6')
  expect(await page.getByTestId('graph-curve').getAttribute('d')).toMatch(/^M[\d.\-]+ [\d.\-]+L/)

  await fill(page, 'x^2-5x+6=0')
  await page.getByRole('button', { name: 'Calcular', exact: true }).click()
  await expect(page.getByTestId('result')).toHaveText('x = 2 ou x = 3')
})

test('plots an equation as the difference of its sides', async ({ page }) => {
  await page.goto('/')
  await draw(page, 'x^2-5x+6=0')
  await expect(graph(page).getByText('y = x^2 − 5x + 6', { exact: true })).toBeVisible()
  await expect(page.getByTestId('graph-point-root')).toHaveCount(2)
})

test('does not connect the branches of the tangent across its asymptotes', async ({ page }) => {
  await page.goto('/')
  await draw(page, 'y=\\tan\\left(x\\right)')
  await expect(description(page)).toContainText('A linha é interrompida')
  // One sub-path per branch: the exact breaks are checked in the plot engine tests.
  await expect.poll(async () => ((await page.getByTestId('graph-curve').getAttribute('d')) ?? '').split('M').length - 1).toBeGreaterThanOrEqual(7)
})

test('moves and zooms with the keyboard and refreshes the description', async ({ page }) => {
  await page.goto('/')
  await draw(page, 'y=x^2-5x+6')
  const initial = await description(page).innerText()
  const zoomIn = page.getByRole('button', { name: 'Aproximar', exact: true })
  await zoomIn.focus()
  await page.keyboard.press('Enter')
  await expect(description(page)).not.toHaveText(initial)
  const zoomed = await description(page).innerText()
  await page.getByRole('button', { name: 'Ver à direita', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(description(page)).not.toHaveText(zoomed)
  await page.getByRole('button', { name: 'Restaurar vista', exact: true }).focus()
  await page.keyboard.press('Space')
  await expect(description(page)).toHaveText(initial)
})

test('moves the view by dragging', async ({ page }) => {
  await page.goto('/')
  await draw(page, 'y=x^2-5x+6')
  const initial = await description(page).innerText()
  const plot = page.getByRole('img', { name: 'y = x^2 − 5x + 6' })
  const box = await plot.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 - box.width / 4, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(description(page)).not.toHaveText(initial)
})

test('announces the graph and keeps the editor usable after an invalid expression', async ({ page }) => {
  await page.goto('/')
  await draw(page, 'y=\\sin\\left(x\\right)')
  await expect(page.locator('p.visually-hidden[role="status"]')).toContainText('Gráfico: y = sen(x)')
  await draw(page, '2+3')
  await expect(page.getByRole('alert').filter({ hasText: 'Inclua x para traçar o gráfico' })).toBeVisible()
  await expect(page.locator('math-field')).toBeFocused()
  await expect(graph(page)).toHaveCount(0)
  await draw(page, 'x^{')
  await expect(page.getByRole('alert').filter({ hasText: 'Complete a fração ou a potência' })).toBeVisible()
})

test('shows a message when the plot request fails', async ({ page }) => {
  await page.route('**/api/plots', route => route.fulfill({ status: 503, json: { detail: 'Unavailable' } }))
  await page.goto('/')
  await draw(page, 'x')
  await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível traçar o gráfico' })).toBeVisible()
  await expect(graph(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Traçar gráfico', exact: true })).toBeVisible()
})

for (const colorScheme of ['light', 'dark']) {
  test(`fits a 320 px page in the ${colorScheme} theme`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 780 }, isMobile: true, hasTouch: true, colorScheme, reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto('/')
    await draw(page, 'y=x^2-5x+6')
    const plot = page.getByRole('img', { name: 'y = x^2 − 5x + 6' })
    await expect(plot).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    const box = await plot.boundingBox()
    expect(box.x).toBeGreaterThanOrEqual(16)
    expect(box.x + box.width).toBeLessThanOrEqual(304)
    const colors = await page.evaluate(() => {
      const style = selector => getComputedStyle(document.querySelector(selector))
      return { line: style('.plot-curve').stroke, background: style('.plot-bg').fill }
    })
    expect(colors.line).not.toBe(colors.background)
    await context.close()
  })
}
