import { expect, test } from '@playwright/test'

// O CI não tem GPU: o WebGL roda no SwiftShader.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, reducedMotion: 'no-preference' })

const layout = page => page.evaluate(() =>
  ['.classroom', '.board', '.desk', '.history'].map(selector => {
    const { top, height } = document.querySelector(selector).getBoundingClientRect()
    return [selector, Math.round(top), Math.round(height)]
  }))

function sceneRequests(page) {
  const urls = []
  page.on('request', request => {
    if (/teacher-scene|professor.*\.glb/.test(request.url())) urls.push(request.url())
  })
  return urls
}

test('shows the 3D teacher in the classroom without moving the page', async ({ page }) => {
  const urls = sceneRequests(page)
  await page.goto('/')
  const teacher = page.locator('.teacher')
  await expect(teacher).toHaveAttribute('aria-hidden', 'true')
  await expect(teacher.locator('.teacher-still')).toBeVisible()
  const before = await layout(page)

  await expect(teacher).toHaveAttribute('data-state', 'ready', { timeout: 20_000 })
  await expect(teacher.locator('.teacher-canvas')).toHaveCSS('opacity', '1')
  expect(await layout(page)).toEqual(before)
  expect(urls.some(url => url.endsWith('.glb'))).toBe(true)
  expect(urls.every(url => url.startsWith(new URL(page.url()).origin))).toBe(true)
})

test('stops rendering the scene when the teacher leaves the screen', async ({ page }) => {
  await page.addInitScript(() => {
    window.frames_ = 0
    const request = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = callback => request(time => { window.frames_++; callback(time) })
  })
  await page.setViewportSize({ width: 1280, height: 600 })
  await page.goto('/')
  await expect(page.locator('.teacher')).toHaveAttribute('data-state', 'ready', { timeout: 20_000 })
  const framesIn = async () => {
    const start = await page.evaluate(() => window.frames_)
    await page.waitForTimeout(1000)
    return await page.evaluate(() => window.frames_) - start
  }

  expect(await framesIn()).toBeGreaterThan(10)
  await page.locator('.history').scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(300)
  expect(await framesIn()).toBeLessThan(3)
})

test('keeps the still teacher and skips three.js with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const urls = sceneRequests(page)
  await page.goto('/')
  const teacher = page.locator('.teacher')
  await expect(teacher.locator('.teacher-still')).toBeVisible()
  await page.waitForTimeout(2500)
  await expect(teacher).toHaveAttribute('data-state', 'still')
  expect(urls).toEqual([])

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(teacher).toHaveAttribute('data-state', 'ready', { timeout: 20_000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(teacher).toHaveAttribute('data-state', 'still')
  await expect(teacher.locator('.teacher-still')).toBeVisible()
})

test('keeps the still teacher when the browser has no WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/.test(type) ? null : getContext.call(this, type, ...rest)
    }
  })
  const urls = sceneRequests(page)
  await page.goto('/')
  await page.waitForTimeout(2500)
  await expect(page.locator('.teacher')).toHaveAttribute('data-state', 'still')
  await expect(page.locator('.teacher-still')).toBeVisible()
  expect(urls).toEqual([])
})

// Grava as ações do professor e, com o horário, o começo de cada linha da lousa e de cada movimento do braço.
const recordLesson = page => page.evaluate(() => {
  const teacher = document.querySelector('.teacher')
  const board = document.querySelector('#resolution-panel')
  window.lesson = { actions: [], lines: [], strokes: [], captions: [] }
  new MutationObserver(() => {
    const { actions, strokes } = window.lesson
    if (actions.at(-1) !== teacher.dataset.action) actions.push(teacher.dataset.action)
    if (Number(teacher.dataset.strokes) > strokes.length) strokes.push(performance.now())
  }).observe(teacher, { attributes: true })
  new MutationObserver(() => {
    const caption = document.querySelector('.caption')?.textContent
    if (caption && window.lesson.captions.at(-1) !== caption) window.lesson.captions.push(caption)
    const writing = board.querySelectorAll('li[data-step="writing"], li[data-step="written"]').length
    if (board.querySelector('li[data-step="writing"]') && writing > window.lesson.lines.length) window.lesson.lines.push(performance.now())
  }).observe(board.parentElement, { subtree: true, attributes: true, childList: true, characterData: true })
})

async function solve(page, latex) {
  await page.locator('math-field').first().evaluate((element, value) => { element.value = value }, latex)
  await page.getByRole('button', { name: 'Resolver na lousa', exact: true }).click()
}

test('walks to the board, writes each line, points at the answer and goes back', async ({ page }) => {
  await page.goto('/')
  const teacher = page.locator('.teacher')
  await expect(teacher).toHaveAttribute('data-state', 'ready', { timeout: 20_000 })
  await recordLesson(page)
  await solve(page, '2x+3=11')

  await expect(page.locator('.caption')).toHaveAttribute('aria-hidden', 'true')
  await expect(teacher).toHaveAttribute('data-action', 'pointing', { timeout: 10_000 })
  await expect(teacher).toHaveAttribute('data-action', 'idle', { timeout: 10_000 })

  const lesson = await page.evaluate(() => window.lesson)
  expect(lesson.captions.map(caption => caption.replaceAll('\u00a0', ' ').slice(0, 20))).toEqual(
    ['Passo 1 de 3. Subtra', 'Passo 2 de 3. Divida', 'Passo 3 de 3. Troque', 'Solução: x = 4'])
  expect(lesson.actions).toEqual(['walking', 'writing', 'pointing', 'returning', 'idle'])
  expect(lesson.lines).toHaveLength(3)
  expect(lesson.strokes).toHaveLength(3)
  // O braço começa junto com cada linha escrita.
  lesson.lines.forEach((start, index) => expect(Math.abs(lesson.strokes[index] - start)).toBeLessThan(250))
})

test('reacts to an input error and keeps the focus in the notebook', async ({ page }) => {
  await page.goto('/')
  const teacher = page.locator('.teacher')
  await expect(teacher).toHaveAttribute('data-state', 'ready', { timeout: 20_000 })
  await recordLesson(page)
  await solve(page, '1+')
  await expect(page.getByRole('alert').filter({ hasText: 'Era esperado um número' })).toBeVisible()
  await expect(page.locator('math-field').first()).toBeFocused()
  await expect(teacher).toHaveAttribute('data-action', 'idle')
  expect(await page.evaluate(() => window.lesson.actions)).toEqual(['reacting', 'idle'])
})

test('starts the new lesson when another calculation interrupts the first', async ({ page }) => {
  await page.goto('/')
  const teacher = page.locator('.teacher')
  await expect(teacher).toHaveAttribute('data-state', 'ready', { timeout: 20_000 })
  await solve(page, 'x^3-6x^2+11x-6=0')
  await expect(teacher).toHaveAttribute('data-strokes', '2', { timeout: 10_000 })
  await recordLesson(page)
  await solve(page, '2x+3=11')
  await expect(page.getByTestId('result')).toHaveText('x = 4')
  await expect(teacher).toHaveAttribute('data-action', 'idle', { timeout: 15_000 })
  const lesson = await page.evaluate(() => window.lesson)
  expect(lesson.actions).toEqual(['writing', 'pointing', 'returning', 'idle'])
  expect(lesson.strokes).toHaveLength(3)
  await expect(page.locator('#resolution-panel li')).toHaveCount(3)
})
