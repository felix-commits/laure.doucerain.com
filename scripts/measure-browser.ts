import { gzipSync } from 'node:zlib'
import { chromium, type Page } from '@playwright/test'

const BASE_URL = process.env.MEASURE_BASE_URL ?? 'http://127.0.0.1:4321'

type Scenario = {
  name: string
  width: number
  height: number
  deviceScaleFactor: number
  isMobile?: boolean
  hasTouch?: boolean
}

const scenarios: Scenario[] = [
  { name: 'mobile-375@3x', width: 375, height: 812, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { name: 'tablet-768@2x', width: 768, height: 1024, deviceScaleFactor: 2, hasTouch: true },
  { name: 'desktop-1280@1x', width: 1280, height: 900, deviceScaleFactor: 1 },
  { name: 'desktop-1440@1x', width: 1440, height: 900, deviceScaleFactor: 1 },
  { name: 'desktop-1440@2x', width: 1440, height: 900, deviceScaleFactor: 2 },
]

async function waitForGallery(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const live = document.querySelector('[role="status"][aria-live="polite"]')
    return Boolean(document.querySelector('.photo-grid-viewport') && live?.textContent?.includes(' sur '))
  })
  await page.waitForLoadState('networkidle')
}

async function runScenario(scenario: Scenario) {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: scenario.width, height: scenario.height },
    deviceScaleFactor: scenario.deviceScaleFactor,
    isMobile: scenario.isMobile ?? false,
    hasTouch: scenario.hasTouch ?? false,
  })
  const page = await context.newPage()
  await page.goto(`${BASE_URL}/`)
  await waitForGallery(page)

  const client = await context.newCDPSession(page)
  await client.send('Performance.enable')
  const heapBefore = await client.send('Performance.getMetrics').then((result) => {
    const metric = result.metrics.find((item) => item.name === 'JSHeapUsedSize')
    return metric?.value ?? 0
  })

  const initial = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
    const imageResources = resources.filter((entry) => entry.name.includes('/media/'))
    const scriptResources = resources.filter((entry) => entry.name.includes('/_astro/') && entry.name.endsWith('.js'))
    const loadedImages = Array.from(document.images).filter((image) => image.currentSrc.includes('/media/'))
    const island = document.querySelector('astro-island')
    const props = island?.getAttribute('props') ?? ''

    return {
      domNodes: document.querySelectorAll('*').length,
      photoCards: document.querySelectorAll('.photo-card').length,
      loadedImages: loadedImages.length,
      imageTransferBytes: imageResources.reduce((sum, entry) => sum + entry.transferSize, 0),
      imageEncodedBytes: imageResources.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
      imageDecodedPixelBytes: loadedImages.reduce((sum, image) => {
        const selectedWidth = Number(image.currentSrc.match(/\/(\d+)\.webp$/)?.[1] ?? image.naturalWidth)
        const aspectRatio = image.naturalHeight / image.naturalWidth
        const decodedHeight = Math.round(selectedWidth * aspectRatio)
        return sum + selectedWidth * decodedHeight * 4
      }, 0),
      selectedImageWidths: loadedImages.map((image) => Number(image.currentSrc.match(/\/(\d+)\.webp$/)?.[1] ?? 0)),
      scriptTransferBytes: scriptResources.reduce((sum, entry) => sum + entry.transferSize, 0),
      scriptEncodedBytes: scriptResources.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
      hydrationPropsBytes: new TextEncoder().encode(props).length,
      hydrationProps: props,
    }
  })

  const hydrationPropsGzipBytes = gzipSync(Buffer.from(initial.hydrationProps)).length
  delete (initial as Partial<typeof initial>).hydrationProps

  const facetLabel = scenario.width < 1024 ? 'Maturité' : 'Fin des années 90'
  if (scenario.width < 1024) {
    await page.locator('#mobile-filters-toggle').click()
    await page.locator('#mobile-filters-dialog').waitFor({ state: 'visible' })
  }

  const facetLatencies: number[] = []
  for (let index = 0; index < 6; index += 1) {
    const latency = await page.evaluate(async (label) => {
      const live = document.querySelector('[role="status"][aria-live="polite"]')
      if (!live) throw new Error('Live status region missing')
      const button = Array.from(document.querySelectorAll('button')).find(
        (candidate) => candidate.textContent?.trim() === label && candidate.getClientRects().length > 0
      )
      if (!button) throw new Error(`Visible facet button missing: ${label}`)
      const before = live.textContent ?? ''
      const start = performance.now()

      return new Promise<number>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          observer.disconnect()
          reject(new Error('Facet update timeout'))
        }, 4_000)
        const observer = new MutationObserver(() => {
          if ((live.textContent ?? '') === before) return
          observer.disconnect()
          window.clearTimeout(timeout)
          window.requestAnimationFrame(() => resolve(performance.now() - start))
        })
        observer.observe(live, { childList: true, subtree: true, characterData: true })
        ;(button as HTMLButtonElement).click()
      })
    }, facetLabel)
    facetLatencies.push(latency)
  }

  const searchLatencies: number[] = []
  for (const value of ['p', '', 'a', '']) {
    const latency = await page.evaluate(async (nextValue) => {
      const input = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="search"]')).find(
        (candidate) => candidate.getClientRects().length > 0
      )
      const live = document.querySelector('[role="status"][aria-live="polite"]')
      if (!input || !live) throw new Error('Visible search input or live region missing')
      const before = live.textContent ?? ''
      const start = performance.now()
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, nextValue)
      input.dispatchEvent(new Event('input', { bubbles: true }))

      return new Promise<number>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          observer.disconnect()
          reject(new Error('Search update timeout'))
        }, 4_000)
        const observer = new MutationObserver(() => {
          if ((live.textContent ?? '') === before) return
          observer.disconnect()
          window.clearTimeout(timeout)
          window.requestAnimationFrame(() => resolve(performance.now() - start))
        })
        observer.observe(live, { childList: true, subtree: true, characterData: true })
      })
    }, value)
    searchLatencies.push(latency)
  }

  if (scenario.width < 1024) {
    await page.keyboard.press('Escape')
    await page.locator('#mobile-filters-dialog').waitFor({ state: 'detached' })
  }

  const scroll = await page.evaluate(async () => {
    window.scrollTo(0, 0)
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()))
    const frames: number[] = []
    let longTasks = 0
    const observer = new PerformanceObserver((list) => {
      longTasks += list.getEntries().length
    })
    try {
      observer.observe({ entryTypes: ['longtask'] })
    } catch {
      // Long Task API is Chromium-only; frame deltas remain available.
    }

    await new Promise<void>((resolve) => {
      let previous = performance.now()
      let sent = 0
      const step = (now: number) => {
        frames.push(now - previous)
        previous = now
        window.scrollBy(0, 55)
        sent += 1
        if (sent < 180) window.requestAnimationFrame(step)
        else resolve()
      }
      window.requestAnimationFrame(step)
    })
    observer.disconnect()
    frames.shift()
    const sorted = [...frames].sort((left, right) => left - right)
    return {
      frames: frames.length,
      averageFrameMs: frames.reduce((sum, value) => sum + value, 0) / frames.length,
      p95FrameMs: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0,
      maxFrameMs: Math.max(...frames),
      longTasks,
      finalScrollY: Math.round(window.scrollY),
      renderedCardsAfterScroll: document.querySelectorAll('.photo-card').length,
    }
  })

  const detailHref = await page.evaluate(() => {
    const center = document.elementFromPoint(window.innerWidth * 0.35, window.innerHeight / 2)
    return center?.closest('a')?.getAttribute('href') ?? null
  })
  if (!detailHref) throw new Error('No card link at the viewport center after scrolling')

  const navigationStart = performance.now()
  await page.locator(`.photo-grid-window a[href="${detailHref}"]`).click()
  await page.waitForURL((url) => url.pathname !== '/')
  await page.locator('main img').first().waitFor({ state: 'visible' })
  const forwardMs = performance.now() - navigationStart

  const backStart = performance.now()
  await page.goBack()
  await waitForGallery(page)
  const backMs = performance.now() - backStart
  const restoredScrollY = await page.evaluate(() => Math.round(window.scrollY))

  const heapAfter = await client.send('Performance.getMetrics').then((result) => {
    const metric = result.metrics.find((item) => item.name === 'JSHeapUsedSize')
    return metric?.value ?? 0
  })

  await context.close()
  await browser.close()

  const summarize = (values: number[]) => {
    const sorted = [...values].sort((left, right) => left - right)
    return {
      medianMs: sorted[Math.floor(sorted.length / 2)] ?? 0,
      maxMs: sorted[sorted.length - 1] ?? 0,
    }
  }

  return {
    scenario: scenario.name,
    initial,
    hydrationPropsGzipBytes,
    facetUpdate: summarize(facetLatencies),
    searchUpdate: summarize(searchLatencies),
    scroll: {
      ...scroll,
      averageFrameMs: Number(scroll.averageFrameMs.toFixed(2)),
      p95FrameMs: Number(scroll.p95FrameMs.toFixed(2)),
      maxFrameMs: Number(scroll.maxFrameMs.toFixed(2)),
    },
    navigation: {
      forwardMs: Math.round(forwardMs),
      backMs: Math.round(backMs),
      restoredScrollY,
      scrollDelta: restoredScrollY - scroll.finalScrollY,
    },
    jsHeapMiB: {
      initial: Number((heapBefore / (1024 * 1024)).toFixed(2)),
      afterNavigation: Number((heapAfter / (1024 * 1024)).toFixed(2)),
    },
  }
}

async function main(): Promise<void> {
  const results = []
  for (const scenario of scenarios) {
    results.push(await runScenario(scenario))
  }
  console.log(JSON.stringify(results, null, 2))
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
