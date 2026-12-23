import { createServer, type ServerResponse } from 'node:http'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const ROOT = process.cwd()
const ASSETS_ROOT = resolve(ROOT, '.cache/media/assets')
const PORT = Number(process.env.FIXTURE_PORT ?? 4199)
const TOTAL_RECORDS = 1500
const COLLECTION_ID = 'pbc_1063624087'

type FixtureImage = { data: Buffer; etag: string }

async function loadFixtureImages(): Promise<FixtureImage[]> {
  const directories = (await readdir(ASSETS_ROOT)).sort()
  const images: FixtureImage[] = []

  for (const directory of directories) {
    try {
      const meta = JSON.parse(await readFile(resolve(ASSETS_ROOT, directory, 'meta.json'), 'utf8')) as {
        widths?: unknown
      }
      if (!Array.isArray(meta.widths) || meta.widths[meta.widths.length - 1] !== 1920) continue
      const candidate = resolve(ASSETS_ROOT, directory, '1920.webp')
      if (!existsSync(candidate)) continue
      const data = await readFile(candidate)
      images.push({ data, etag: `"fixture-${images.length}-${data.length}"` })
      if (images.length === 4) break
    } catch {
      // Ignore incomplete cache entries while selecting fixture inputs.
    }
  }

  if (images.length === 0) {
    throw new Error('Aucun dérivé 1920px disponible. Lancez `pnpm build:media` avant le serveur de fixture.')
  }

  return images
}

const periods = ['earlyWorks', 'late90s', 'maturity', 'undetermined', 'early2000s'] as const
const locations = ['villardJulien', 'grenoble', 'travels', 'undetermined', 'oleron'] as const
const subjectSets = [
  ['landscapes'],
  ['architecture', 'landscapes'],
  ['people', 'architecture'],
  ['animals'],
  ['stillLife', 'people'],
] as const
const techniqueSets = [
  ['watercolor'],
  ['watercolor', 'chalk'],
  ['charcoal', 'ink'],
  ['chalk'],
  ['penMarker', 'watercolor'],
] as const
const formats = ['sm', 'md', 'lg'] as const

const records = Array.from({ length: TOTAL_RECORDS }, (_, index) => {
  const number = index + 1
  const id = `FIX${String(number).padStart(7, '0')}`
  return {
    id,
    collectionId: COLLECTION_ID,
    collectionName: 'photos',
    image: `fixture${index % 4}.webp`,
    periods: periods[index % periods.length],
    locations: locations[index % locations.length],
    subjects: subjectSets[index % subjectSets.length],
    techniques: techniqueSets[index % techniqueSets.length],
    formats: formats[index % formats.length],
    people: [],
    comment: index % 3 === 0 ? `paysage synthétique numéro ${number}` : undefined,
    type: 'AC',
    year: 0,
    sequence: index % 50,
    book: index % 100,
    created: '2026-12-23T12:00:00.000Z',
    updated: '2026-12-24T12:00:00.000Z',
  }
})

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  const payload = Buffer.from(JSON.stringify(body))
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': payload.length,
    'Cache-Control': 'no-store',
  })
  response.end(payload)
}

async function main(): Promise<void> {
  const images = await loadFixtureImages()
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', `http://127.0.0.1:${PORT}`)

    if (url.pathname === '/api/collections/photos/records') {
      const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'))
      const perPage = Math.max(1, Math.min(500, Number(url.searchParams.get('perPage') ?? '500')))
      const totalPages = Math.ceil(records.length / perPage)
      const start = (page - 1) * perPage
      sendJson(response, 200, {
        page,
        perPage,
        totalItems: records.length,
        totalPages,
        items: records.slice(start, start + perPage),
      })
      return
    }

    const match = url.pathname.match(/^\/[^/]+\/(FIX\d+)\/fixture([0-3])\.webp$/)
    if (match) {
      const record = records.find((item) => item.id === match[1])
      const expectedIndex = record ? Number(record.image.slice('fixture'.length, -'.webp'.length)) : -1
      const image = Number(match[2]) === expectedIndex ? images[expectedIndex] : undefined
      if (image) {
        response.writeHead(200, {
          'Content-Type': 'image/webp',
          'Content-Length': image.data.length,
          ETag: image.etag,
          'Last-Modified': 'Wed, 23 Dec 2026 12:00:00 GMT',
          'Cache-Control': 'no-store',
        })
        response.end(request.method === 'HEAD' ? undefined : image.data)
        return
      }
    }

    sendJson(response, 404, { status: 404, message: 'Not found' })
  })

  server.listen(PORT, '127.0.0.1', () => {
    console.log(`[fixture] ${TOTAL_RECORDS} photos servies sur http://127.0.0.1:${PORT}`)
  })
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
