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
  const submit = page.getByRole('button', { name: 'Calcular', exact: true })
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
  const history = page.getByRole('region', { name: 'Histórico' })
  const saved = history.getByRole('button', { name: '26÷2 13', exact: true }).first()
  await tabTo(page, saved)
  await page.keyboard.press('Enter')
  await expect(saved).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'Resolução' })).toBeFocused()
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
  const submit = page.getByRole('button', { name: 'Calcular', exact: true })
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
  await expect(page.getByRole('heading', { name: 'Histórico' })).toBeFocused()
})

for (const colorScheme of ['light', 'dark']) {
  test.describe(colorScheme, () => {
    test.use({ viewport: { width: 320, height: 780 }, isMobile: true, hasTouch: true, colorScheme, reducedMotion: 'reduce' })

    test('keeps a long result readable and switches panels by touch', async ({ page }) => {
      await page.goto('/')
      const field = page.locator('math-field')
      await page.waitForFunction(() => customElements.get('math-field'))
      await field.evaluate(element => { element.value = '9^{100}' })
      await page.getByRole('button', { name: 'Calcular', exact: true }).tap()
      const result = page.getByTestId('result')
      await expect(result).toHaveText((9n ** 100n).toString())
      await expect(result).toBeInViewport()
      expect(await result.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(await result.evaluate(element => element.clientWidth))
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
      const navigation = page.getByRole('group', { name: 'Painéis da calculadora' })
      expect(await navigation.evaluate(element => element.getBoundingClientRect().left)).toBe(16)
      await expect(navigation.getByRole('button', { name: 'Resolução' })).toHaveAttribute('aria-pressed', 'true')
      const touch = await page.context().newCDPSession(page)
      const box = await page.locator('.workbench').boundingBox()
      const x = box.x + 30
      const y = Math.max(box.y, 0) + 35
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (const distance of [30, 70, 110, 150, 200]) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + distance, y }] })
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await expect(navigation.getByRole('button', { name: 'Expressão' })).toHaveAttribute('aria-pressed', 'true')
      await navigation.getByRole('button', { name: 'Resolução' }).tap()
      await navigation.getByRole('button', { name: 'Expressão' }).tap()
      await expect(field).toBeInViewport()
      await expect(navigation.getByRole('button', { name: 'Expressão' })).toHaveAttribute('aria-pressed', 'true')
    })
  })
}
