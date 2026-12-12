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
