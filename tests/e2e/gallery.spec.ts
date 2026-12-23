import { expect, test, type Page } from '@playwright/test'

const status = (page: Page) => page.locator('[role="status"][aria-live="polite"]')
const desktopPanel = (page: Page) => page.locator('aside div.hidden.lg\\:flex')

async function openGallery(page: Page, width: number, height = 900, path = '/') {
  await page.setViewportSize({ width, height })
  await page.goto(path)
  await page.waitForFunction(() => {
    const live = document.querySelector('[role="status"][aria-live="polite"]')
    return Boolean(document.querySelector('.photo-grid-viewport') && live?.textContent?.includes(' sur '))
  })
  await expect(status(page)).toContainText(/\d+ photos? affichée/)
}

async function resultCount(page: Page): Promise<number> {
  const text = (await status(page).textContent()) ?? ''
  const match = text.match(/(\d+) photo/)
  if (!match) throw new Error(`Compteur introuvable : ${text}`)
  return Number(match[1])
}

test('gallery uses a bounded window, responsive images and only one high-priority image', async ({ page }) => {
  await openGallery(page, 1440)

  const total = await resultCount(page)
  expect(total).toBeGreaterThan(100)
  if (process.env.EXPECTED_TOTAL) expect(total).toBe(Number(process.env.EXPECTED_TOTAL))

  const rendered = await page.locator('.photo-card').count()
  expect(rendered).toBeLessThan(80)

  const firstLink = page.locator('.photo-grid-window .photo-card a').first()
  const image = firstLink.locator('img')
  await expect(image).toHaveAttribute('srcset', /\/media\/[a-f0-9]{16}\/320\.webp 320w/)
  await expect(image).toHaveAttribute('srcset', /1920\.webp 1920w/)
  await expect(image).toHaveAttribute('sizes', /25vw - 120px/)
  await expect(image).toHaveAttribute('width', /\d+/)
  await expect(image).toHaveAttribute('height', /\d+/)
  await expect(image).toHaveAttribute('loading', 'eager')
  await expect(image).toHaveAttribute('fetchpriority', 'high')
  await expect(page.locator('img[fetchpriority="high"]')).toHaveCount(1)

  await expect(page.locator('.photo-grid-window .photo-card img').nth(4)).toHaveAttribute('loading', 'lazy')
})

test('filters keep OR inside a facet, AND across facets, search and reset', async ({ page }) => {
  await openGallery(page, 1440)
  const initial = await resultCount(page)
  const panel = desktopPanel(page)

  await panel.getByRole('button', { name: 'Fin des années 90', exact: true }).click()
  await expect(panel.getByRole('button', { name: 'Fin des années 90', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  const late = await resultCount(page)
  expect(late).toBeGreaterThan(0)
  expect(late).toBeLessThan(initial)

  await panel.getByRole('button', { name: 'Maturité', exact: true }).click()
  const union = await resultCount(page)
  expect(union).toBeGreaterThan(late)

  await panel.getByRole('button', { name: 'Grenoble', exact: true }).click()
  const intersection = await resultCount(page)
  expect(intersection).toBeGreaterThan(0)
  expect(intersection).toBeLessThanOrEqual(union)

  await panel.getByRole('button', { name: 'réinitialiser', exact: true }).click()
  await expect.poll(() => resultCount(page)).toBe(initial)

  const search = panel.locator('input[type="search"]')
  await search.fill('A')
  const upper = await resultCount(page)
  await search.fill('a')
  await expect.poll(() => resultCount(page)).toBe(upper)
  expect(upper).toBeGreaterThan(0)

  await search.fill('introuvable-xyz-999')
  await expect(page.getByText('Aucune photo ne correspond à ces critères.')).toBeVisible()
  await expect(status(page)).toContainText('0 photo')
  await page.getByRole('button', { name: 'réinitialiser les filtres', exact: true }).click()
  await expect.poll(() => resultCount(page)).toBe(initial)
})

test('URL and session state are validated and restored, with unknown URL values removed', async ({ page }) => {
  await openGallery(page, 1440, 900, '/?periods=inconnu&locations=grenoble&q=a')
  const panel = desktopPanel(page)

  await expect(panel.getByRole('button', { name: 'Grenoble', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.locator('input[type="search"]')).toHaveValue('a')
  await expect(page).toHaveURL(/\?q=a&locations=grenoble$/)
  await expect(page).not.toHaveURL(/inconnu/)

  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem('photo_grid_filters')))
    .toContain('Grenoble'.toLowerCase())
  const restoredCount = await resultCount(page)
  await page.goto('/')
  await page.waitForFunction(() => Boolean(document.querySelector('.photo-grid-viewport')))
  await expect(panel.locator('input[type="search"]')).toHaveValue('a')
  await expect.poll(() => resultCount(page)).toBe(restoredCount)
  await expect(page).toHaveURL(/\?q=a&locations=grenoble$/)
})

test('Astro navigation preserves filters and restores a virtualized scroll position', async ({ page }) => {
  await openGallery(page, 1440, 800)
  const panel = desktopPanel(page)
  await panel.locator('input[type="search"]').fill('a')
  await expect(page).toHaveURL(/\?q=a$/)

  await page.evaluate(() => window.scrollTo(0, 900))
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBeGreaterThan(700)
  const savedScroll = await page.evaluate(() => Math.round(window.scrollY))
  const detailHref = await page.evaluate(() => {
    const center = document.elementFromPoint(window.innerWidth * 0.35, window.innerHeight / 2)
    return center?.closest('a')?.getAttribute('href') ?? null
  })
  expect(detailHref).toMatch(/^\/[A-Za-z0-9]+$/)

  await page.locator(`.photo-grid-window a[href="${detailHref}"]`).click()
  await expect(page).toHaveURL(new RegExp(`${detailHref}/?$`))
  await expect(page.locator('#mobile-filters-toggle')).toHaveCount(0)

  await page.goBack()
  await page.waitForFunction(() => Boolean(document.querySelector('.photo-grid-viewport')))
  await expect(panel.locator('input[type="search"]')).toHaveValue('a')
  await expect
    .poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 10_000 })
    .toBeGreaterThan(savedScroll - 200)
})

test('mobile drawer is a true modal with trapped focus, Escape, close button and scroll restoration', async ({
  page,
}) => {
  await openGallery(page, 375, 760)
  const trigger = page.locator('#mobile-filters-toggle')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#mobile-filters-dialog')).toHaveCount(0)

  await trigger.click()
  const dialog = page.locator('#mobile-filters-dialog')
  await expect(dialog).toBeVisible()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(dialog.locator('input[type="search"]')).toBeFocused()
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden')

  for (let index = 0; index < 30; index += 1) {
    await page.keyboard.press('Tab')
    expect(
      await page.evaluate(() => document.querySelector('#mobile-filters-dialog')?.contains(document.activeElement))
    ).toBe(true)
  }

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('')

  await trigger.click()
  await dialog.getByRole('button', { name: 'Fermer les filtres' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('')

  await trigger.click()
  await dialog.getByRole('button', { name: /^afficher \d+ photos?$/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('')
})

test('detail page prioritizes its responsive main image and has no filter trigger', async ({ page }) => {
  await openGallery(page, 1440)
  const href = await page.locator('.photo-grid-window .photo-card a').first().getAttribute('href')
  await page.goto(href ?? '/')

  const image = page.locator('main img').first()
  await expect(image).toHaveAttribute('loading', 'eager')
  await expect(image).toHaveAttribute('fetchpriority', 'high')
  await expect(image).toHaveAttribute('srcset', /\/media\/[a-f0-9]{16}\/.* 1920w/)
  await expect(image).toHaveAttribute('sizes', /calc\(100vw - 28rem\)/)
  await expect(image).toHaveAttribute('width', /\d+/)
  await expect(image).toHaveAttribute('height', /\d+/)
  await expect(page.locator('#mobile-filters-toggle')).toHaveCount(0)
  await expect(page.locator('#mobile-filters-dialog')).toHaveCount(0)
})

test('gallery matches the 1, 2, 4 column breakpoints without horizontal overflow', async ({ page }) => {
  for (const [width, columns] of [
    [375, 1],
    [768, 2],
    [1280, 4],
    [1440, 4],
  ] as const) {
    await openGallery(page, width, 900)
    const renderedColumns = await page.locator('.photo-grid-window').evaluate((element) => {
      return getComputedStyle(element).gridTemplateColumns.split(' ').filter(Boolean).length
    })
    expect(renderedColumns).toBe(columns)

    const box = await page.locator('.photo-grid-window .photo-card a').first().boundingBox()
    expect(box).not.toBeNull()
    expect((box?.width ?? 0) / (box?.height ?? 1)).toBeCloseTo(4 / 3, 2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expect(await page.locator('.photo-card').count()).toBeLessThan(80)
  }
})

test('theme bootstrap applies saved light theme before the body is parsed', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'light')
    const target = window as typeof window & { __themeBeforeBody?: boolean; __themeSetAt?: number }
    const observer = new MutationObserver(() => {
      if (!document.documentElement?.dataset.theme) return
      target.__themeBeforeBody = document.body === null
      target.__themeSetAt = performance.now()
      observer.disconnect()
    })
    observer.observe(document, { attributes: true, subtree: true, childList: true })
  })

  await page.goto('/')
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe('light')
  const observation = await page.evaluate(() => {
    const target = window as typeof window & { __themeBeforeBody?: boolean; __themeSetAt?: number }
    const firstPaint = performance.getEntriesByName('first-paint')[0]?.startTime ?? Number.POSITIVE_INFINITY
    return {
      beforeBody: target.__themeBeforeBody,
      themeSetAt: target.__themeSetAt,
      firstPaint,
      background: getComputedStyle(document.documentElement).backgroundColor,
    }
  })
  expect(observation.beforeBody).toBe(true)
  expect(observation.themeSetAt).toBeLessThanOrEqual(observation.firstPaint)
  expect(observation.background).toBe('rgb(255, 255, 255)')
})
