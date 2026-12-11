import { expect, test } from '@playwright/test'

async function tabTo(page, target) {
  for (let index = 0; index < 40; index++) {
    if (await target.evaluate(element => element === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
  await expect(target).toBeFocused()
}

test('writes, corrects, calculates and reopens a calculation using the keyboard', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => customElements.get('math-field'))
  const field = page.locator('math-field')
  const submit = page.getByRole('button', { name: 'Resolver na lousa', exact: true })
  await tabTo(page, field)
  await page.keyboard.type('26')
  await tabTo(page, page.getByRole('button', { name: 'Dividir', exact: true }))
  await page.keyboard.press('Enter')
  await expect(field).toBeFocused()
  await page.keyboard.type('0')
  await tabTo(page, submit)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert').filter({ hasText: 'Divisão por zero' })).toBeVisible()
  await expect(field).toBeFocused()
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(field).toHaveAttribute('aria-describedby', 'expression-help expression-error')
  await page.keyboard.press('End')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('2')
  await expect(field).toHaveAttribute('aria-invalid', 'false')
  await tabTo(page, submit)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Resultado: 13' })).toHaveText('Resultado: 13')
  const history = page.getByRole('region', { name: 'Diário de aulas' })
  const saved = history.getByRole('button', { name: '26÷2 13', exact: true }).first()
  await tabTo(page, saved)
  await page.keyboard.press('Enter')
  await expect(saved).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'Lousa' })).toBeFocused()
  await expect(page.getByTestId('result')).toHaveText('13')
})

test('preserves the expression and focus after a failed calculation request', async ({ page }) => {
  let fail = true
  await page.route('**/api/calculations', route => {
    if (route.request().method() !== 'POST' || !fail) return route.continue()
    fail = false
    return route.fulfill({ status: 503, json: { detail: 'Unavailable' } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Usar exemplo' }).click()
  const submit = page.getByRole('button', { name: 'Resolver na lousa', exact: true })
  const field = page.locator('math-field')
  await submit.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível calcular' })).toBeVisible()
  await expect(field).toHaveAttribute('aria-invalid', 'false')
  await expect(field).toHaveJSProperty('value', '(3+5)\\times 2')
  await expect(submit).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('result')).toHaveText('16')
})

test('announces a history error and moves focus after a successful retry', async ({ page }) => {
  let remainingFailures = 2
  await page.route('**/api/calculations', route => {
    if (route.request().method() !== 'GET' || remainingFailures === 0) return route.continue()
    remainingFailures--
    return route.fulfill({ status: 503, json: { detail: 'Unavailable' } })
  })
  await page.goto('/')
  const retry = page.getByRole('button', { name: 'Tentar novamente' })
  await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível carregar o histórico' })).toBeVisible()
  await retry.focus()
  await page.keyboard.press('Enter')
  await expect(retry).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Diário de aulas' })).toBeFocused()
})

for (const colorScheme of ['light', 'dark']) {
  test.describe(colorScheme, () => {
    test.use({ viewport: { width: 320, height: 780 }, isMobile: true, hasTouch: true, colorScheme, reducedMotion: 'reduce' })

    test('keeps a long result readable on the board', async ({ page }) => {
      await page.goto('/')
      const field = page.locator('math-field')
      await page.waitForFunction(() => customElements.get('math-field'))
      await field.evaluate(element => { element.value = '9^{100}' })
      await page.getByRole('button', { name: 'Resolver na lousa', exact: true }).tap()
      const result = page.getByTestId('result')
      await expect(result).toHaveText((9n ** 100n).toString())
      await result.scrollIntoViewIfNeeded()
      await expect(result).toBeInViewport()
      expect(await result.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(await result.evaluate(element => element.clientWidth))
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    })
  })
}
