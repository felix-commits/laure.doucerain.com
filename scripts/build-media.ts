import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, link, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { loadEnvFile } from 'node:process'
import sharp, { type Metadata as SharpMetadata, type OutputInfo } from 'sharp'
import {
  MEDIA_FORMAT,
  MEDIA_MANIFEST_VERSION,
  MEDIA_QUALITY,
  MEDIA_WIDTHS,
  getGalleryWidthsForSource,
  mediaAssetUrl,
  type GalleryImage,
  type MediaManifest,
} from '../src/lib/media'
import { resolveR2AssetUrl } from '../src/utils/assetUrl'
import { readServerEnv, withTrailingSlash, type ServerEnv } from '../src/utils/env.server'

const PIPELINE_VERSION = `${MEDIA_FORMAT}:q${MEDIA_QUALITY}:${MEDIA_WIDTHS.join(',')}`
const CACHE_VERSION = 2
const HEAD_CONCURRENCY = 12
const ENCODE_CONCURRENCY = 4
const FETCH_RETRIES = 3
const FETCH_TIMEOUT_MS = 45_000

type PocketBasePhoto = {
  id: string
  collectionId: string
  image?: string
}

type CachedAsset = GalleryImage & {
  fingerprint: string
}

type MediaCacheIndex = {
  version: number
  byUrl: Record<string, { fingerprint: string; assetKey: string }>
  assets: Record<string, CachedAsset>
}

type SourcePhoto = {
  record: PocketBasePhoto
  sourceUrl: string
}

type HeadedSource = SourcePhoto & {
  fingerprint: string
}

const CACHE_ROOT = resolve(process.cwd(), '.cache/media')
const ASSETS_ROOT = resolve(CACHE_ROOT, 'assets')
const INDEX_PATH = resolve(CACHE_ROOT, 'index.json')
const MANIFEST_PATH = resolve(CACHE_ROOT, 'manifest.json')
const PUBLIC_MEDIA_ROOT = resolve(process.cwd(), 'public/media')

sharp.cache({ memory: 256, files: 0 })
sharp.concurrency(8)

async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let cursor = 0

  async function runWorker() {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await worker(items[index] as T, index)
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker())
  await Promise.all(workers)
  return results
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, milliseconds))
}

async function fetchWithRetry(url: string, init: RequestInit = {}): Promise<Response> {
  let lastError: unknown

  for (let attempt = 1; attempt <= FETCH_RETRIES; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...init,
        redirect: 'error',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })

      if (response.ok) return response

      if (response.status === 404) {
        throw new Error(`Ressource distante introuvable (HTTP 404) : ${url}`)
      }
      if (response.status !== 429 && response.status < 500) {
        throw new Error(`Requête distante refusée (HTTP ${response.status}) : ${url}`)
      }

      lastError = new Error(`HTTP ${response.status}`)
    } catch (error) {
      lastError = error
      if (error instanceof Error && /HTTP 404|Requête distante refusée/.test(error.message)) throw error
    }

    if (attempt < FETCH_RETRIES) {
      await sleep(250 * 2 ** (attempt - 1))
    }
  }

  throw lastError instanceof Error ? lastError : new Error(`Échec du téléchargement de ${url}`)
}

async function fetchPocketBasePhotos(env: ServerEnv): Promise<PocketBasePhoto[]> {
  const endpoint = new URL('api/collections/photos/records', withTrailingSlash(env.pbUrl))
  const headers = new Headers({ Accept: 'application/json' })
  if (env.pbToken) headers.set('Authorization', env.pbToken)

  const records: PocketBasePhoto[] = []
  let page = 1
  let totalPages = 1

  do {
    endpoint.search = new URLSearchParams({
      page: String(page),
      perPage: '500',
      sort: 'id',
      fields: 'id,collectionId,image,updated',
    }).toString()

    let response: Response
    try {
      response = await fetchWithRetry(endpoint.toString(), { headers })
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'erreur réseau inconnue'
      if (detail.includes('HTTP 401') || detail.includes('HTTP 403')) {
        throw new Error(
          'PocketBase a refusé la lecture de la collection photos. Si elle est privée, fournissez un PB_TOKEN valide et autorisé ; ne le journalisez jamais.'
        )
      }
      throw new Error(`Impossible de charger les métadonnées PocketBase depuis PB_URL : ${detail}`)
    }

    const payload: unknown = await response.json()
    if (!payload || typeof payload !== 'object') {
      throw new Error('Réponse PocketBase inattendue pour la collection photos.')
    }

    const list = payload as {
      items?: unknown
      page?: unknown
      totalPages?: unknown
    }
    if (!Array.isArray(list.items)) {
      throw new Error('Réponse PocketBase invalide : le tableau items est absent.')
    }

    for (const item of list.items) {
      if (!item || typeof item !== 'object') continue
      const candidate = item as Partial<PocketBasePhoto>
      if (typeof candidate.id !== 'string' || typeof candidate.collectionId !== 'string') {
        throw new Error('Enregistrement PocketBase invalide : id ou collectionId manquant.')
      }
      records.push({
        id: candidate.id,
        collectionId: candidate.collectionId,
        image: typeof candidate.image === 'string' ? candidate.image : undefined,
      })
    }

    totalPages = typeof list.totalPages === 'number' ? list.totalPages : page
    page += 1
  } while (page <= totalPages)

  return records
}

function toPocketBaseImageUrl(env: ServerEnv, record: PocketBasePhoto): string | undefined {
  if (!record.image) return undefined
  if (/^https?:\/\//i.test(record.image)) return record.image
  return new URL(`api/files/photos/${record.id}/${record.image}`, withTrailingSlash(env.pbUrl)).toString()
}

function fingerprintFromHeaders(headers: Headers): string {
  const etag = headers.get('etag')
  const length = headers.get('content-length') ?? 'unknown'
  if (etag) return `etag:${etag}|length:${length}`
  const lastModified = headers.get('last-modified') ?? 'unknown'
  return `last-modified:${lastModified}|length:${length}`
}

function assetFilesPresent(asset: GalleryImage): boolean {
  if (!/^[a-f0-9]{16}$/.test(asset.key)) return false
  return asset.widths.every((width) => existsSync(resolve(ASSETS_ROOT, asset.key, `${width}.${MEDIA_FORMAT}`)))
}

async function loadCacheIndex(): Promise<MediaCacheIndex> {
  try {
    const parsed: unknown = JSON.parse(await readFile(INDEX_PATH, 'utf8'))
    if (parsed && typeof parsed === 'object') {
      const candidate = parsed as Partial<MediaCacheIndex>
      if (candidate.version === CACHE_VERSION && candidate.byUrl && candidate.assets) {
        return { version: CACHE_VERSION, byUrl: candidate.byUrl, assets: candidate.assets }
      }
    }
  } catch {
    // A missing or damaged cache is rebuilt from the R2 originals.
  }

  return { version: CACHE_VERSION, byUrl: {}, assets: {} }
}

async function writeJsonAtomically(path: string, value: unknown): Promise<void> {
  const temporaryPath = `${path}.tmp-${process.pid}`
  await mkdir(resolve(path, '..'), { recursive: true })
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  await rename(temporaryPath, path)
}

async function assetFromDisk(key: string, expectedFingerprint: string): Promise<CachedAsset | null> {
  try {
    const parsed: unknown = JSON.parse(await readFile(resolve(ASSETS_ROOT, key, 'meta.json'), 'utf8'))
    if (!parsed || typeof parsed !== 'object') return null
    const meta = parsed as Partial<CachedAsset & { version: number; pipeline: string }>
    if (
      meta.version !== CACHE_VERSION ||
      meta.pipeline !== PIPELINE_VERSION ||
      meta.key !== key ||
      typeof meta.width !== 'number' ||
      typeof meta.height !== 'number' ||
      !Array.isArray(meta.widths)
    ) {
      return null
    }

    const asset: CachedAsset = {
      key,
      width: meta.width,
      height: meta.height,
      widths: meta.widths,
      fingerprint: meta.fingerprint ?? expectedFingerprint,
    }
    return assetFilesPresent(asset) ? asset : null
  } catch {
    return null
  }
}

async function generateAsset(original: Buffer, fingerprint: string, label: string): Promise<CachedAsset> {
  const digest = createHash('sha256').update(original).update(`|${PIPELINE_VERSION}`).digest('hex').slice(0, 16)

  const cached = await assetFromDisk(digest, fingerprint)
  if (cached) return cached

  let metadata: SharpMetadata
  try {
    metadata = await sharp(original, { failOn: 'error' }).metadata()
  } catch {
    throw new Error(`Image illisible pour ${label} : format ou contenu non pris en charge.`)
  }

  const width = metadata.autoOrient?.width ?? metadata.width
  const height = metadata.autoOrient?.height ?? metadata.height
  if (!width || !height) {
    throw new Error(`Dimensions introuvables pour ${label}.`)
  }

  const widths = getGalleryWidthsForSource(width)
  const maxWidth = widths[widths.length - 1] ?? width
  let oriented: Buffer
  let orientedInfo: OutputInfo
  try {
    const decoded = await sharp(original, { failOn: 'error' })
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .raw()
      .toBuffer({ resolveWithObject: true })
    oriented = decoded.data
    orientedInfo = decoded.info
  } catch {
    throw new Error(`Décodage impossible pour ${label}.`)
  }

  const outputs = await Promise.all(
    widths.map(async (variantWidth) => {
      const result = await sharp(oriented, {
        raw: {
          width: orientedInfo.width,
          height: orientedInfo.height,
          channels: orientedInfo.channels,
        },
      })
        .resize({ width: variantWidth, withoutEnlargement: true })
        .webp({ quality: MEDIA_QUALITY, effort: 4 })
        .toBuffer({ resolveWithObject: true })

      if (result.info.width !== variantWidth) {
        throw new Error(
          `Largeur de dérivé inattendue pour ${label} : ${result.info.width}px au lieu de ${variantWidth}px.`
        )
      }

      return { width: variantWidth, data: result.data }
    })
  )

  const directory = resolve(ASSETS_ROOT, digest)
  await mkdir(directory, { recursive: true })

  await Promise.all(
    outputs.map(async (output) => {
      const target = resolve(directory, `${output.width}.${MEDIA_FORMAT}`)
      const temporary = `${target}.tmp-${process.pid}`
      await writeFile(temporary, output.data)
      await rename(temporary, target)
    })
  )

  const asset: CachedAsset = { key: digest, width, height, widths, fingerprint }
  await writeJsonAtomically(resolve(directory, 'meta.json'), {
    ...asset,
    version: CACHE_VERSION,
    pipeline: PIPELINE_VERSION,
  })
  return asset
}

async function populatePublicMedia(
  assets: ReadonlyMap<string, CachedAsset>
): Promise<{ files: number; bytes: number }> {
  await rm(PUBLIC_MEDIA_ROOT, { recursive: true, force: true })
  await mkdir(PUBLIC_MEDIA_ROOT, { recursive: true })

  let files = 0
  let bytes = 0

  for (const asset of assets.values()) {
    const targetDirectory = resolve(PUBLIC_MEDIA_ROOT, asset.key)
    await mkdir(targetDirectory, { recursive: true })

    for (const width of asset.widths) {
      const source = resolve(ASSETS_ROOT, asset.key, `${width}.${MEDIA_FORMAT}`)
      const target = resolve(targetDirectory, `${width}.${MEDIA_FORMAT}`)

      try {
        await link(source, target)
      } catch (error) {
        const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : ''
        if (code !== 'EEXIST') await copyFile(source, target)
      }

      bytes += (await stat(source)).size
      files += 1
    }
  }

  return { files, bytes }
}

async function main(): Promise<void> {
  try {
    loadEnvFile(resolve(process.cwd(), '.env'))
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : ''
    if (code !== 'ENOENT') throw error
  }

  const env = readServerEnv(process.env)
  const startedAt = performance.now()
  const records = await fetchPocketBasePhotos(env)
  if (records.length === 0) {
    throw new Error('Aucune photo reçue depuis PocketBase ; vérifiez PB_URL et la collection photos.')
  }

  const sources: SourcePhoto[] = []
  for (const record of records) {
    const imageUrl = toPocketBaseImageUrl(env, record)
    if (!imageUrl) {
      throw new Error(`Photo ${record.id} : le champ image est vide alors que le pipeline média l’exige.`)
    }

    let sourceUrl: string
    try {
      sourceUrl = resolveR2AssetUrl({
        pbUrl: env.pbUrl,
        r2Url: env.r2Url,
        collectionId: record.collectionId,
        recordId: record.id,
        imageUrl,
      })
    } catch (error) {
      throw new Error(`Photo ${record.id} : ${error instanceof Error ? error.message : 'URL R2 invalide.'}`)
    }

    sources.push({ record, sourceUrl })
  }

  const previousIndex = await loadCacheIndex()
  const validPreviousAssets = new Map<string, CachedAsset>()
  for (const [key, asset] of Object.entries(previousIndex.assets)) {
    if (assetFilesPresent(asset)) validPreviousAssets.set(key, asset)
  }

  let headDone = 0
  const headed = await mapLimit(sources, HEAD_CONCURRENCY, async (source) => {
    const response = await fetchWithRetry(source.sourceUrl, { method: 'HEAD' })
    headDone += 1
    if (headDone % 250 === 0) {
      console.log(`[media] vérification R2 ${headDone}/${sources.length}`)
    }
    return { ...source, fingerprint: fingerprintFromHeaders(response.headers) }
  })

  const byUrl = new Map<string, string>()
  const byFingerprint = new Map<string, CachedAsset>()
  for (const asset of validPreviousAssets.values()) {
    if (!byFingerprint.has(asset.fingerprint)) byFingerprint.set(asset.fingerprint, asset)
  }

  const waiting = new Map<string, HeadedSource[]>()
  for (const source of headed) {
    const previous = previousIndex.byUrl[source.sourceUrl]
    if (previous?.fingerprint === source.fingerprint) {
      const cachedAsset = validPreviousAssets.get(previous.assetKey)
      if (cachedAsset) {
        byUrl.set(source.sourceUrl, cachedAsset.key)
        continue
      }
    }

    const sameContent = byFingerprint.get(source.fingerprint)
    if (sameContent) {
      byUrl.set(source.sourceUrl, sameContent.key)
      continue
    }

    const group = waiting.get(source.fingerprint) ?? []
    group.push(source)
    waiting.set(source.fingerprint, group)
  }

  const pending = Array.from(waiting.values())
  let encoded = 0
  let completed = 0
  const generatedAssets = new Map(validPreviousAssets)

  await mapLimit(pending, ENCODE_CONCURRENCY, async (group) => {
    const representative = group[0] as HeadedSource
    const response = await fetchWithRetry(representative.sourceUrl, { method: 'GET', headers: { Accept: 'image/*' } })
    const contentType = response.headers.get('content-type') ?? ''
    if (!contentType.toLowerCase().startsWith('image/')) {
      throw new Error(
        `Le fichier R2 de ${representative.record.id} n’est pas une image (${contentType || 'type inconnu'}).`
      )
    }

    const buffer = Buffer.from(await response.arrayBuffer())
    if (buffer.length === 0) {
      throw new Error(`Le fichier R2 de ${representative.record.id} est vide.`)
    }

    const fingerprint = fingerprintFromHeaders(response.headers)
    const asset = await generateAsset(buffer, fingerprint, `la photo ${representative.record.id}`)
    generatedAssets.set(asset.key, asset)
    byFingerprint.set(fingerprint, asset)

    for (const source of group) {
      byUrl.set(source.sourceUrl, asset.key)
    }

    encoded += 1
    completed += group.length
    if (encoded === 1 || encoded % 20 === 0 || completed === sources.length) {
      console.log(`[media] originaux encodés ${completed}/${sources.length} (${encoded} contenus uniques)`)
    }
  })

  const manifest: MediaManifest = {
    version: MEDIA_MANIFEST_VERSION,
    quality: MEDIA_QUALITY,
    format: MEDIA_FORMAT,
    photos: {},
  }
  const currentByUrl: MediaCacheIndex['byUrl'] = {}
  const currentAssets = new Map<string, CachedAsset>()

  for (const source of headed) {
    const key = byUrl.get(source.sourceUrl)
    const asset = key ? generatedAssets.get(key) : undefined
    if (!key || !asset) {
      throw new Error(`Photo ${source.record.id} : aucun dérivé média n’a pu être résolu.`)
    }
    if (manifest.photos[source.record.id]) {
      throw new Error(`Identifiant de photo dupliqué dans PocketBase : ${source.record.id}.`)
    }
    manifest.photos[source.record.id] = {
      key: asset.key,
      width: asset.width,
      height: asset.height,
      widths: asset.widths,
    }
    currentByUrl[source.sourceUrl] = { fingerprint: source.fingerprint, assetKey: asset.key }
    currentAssets.set(asset.key, asset)
    const publicCheck = mediaAssetUrl(asset.key, asset.widths[0] ?? asset.width)
    if (!publicCheck.startsWith('/media/')) throw new Error('URL média interne invalide.')
  }

  await writeJsonAtomically(INDEX_PATH, {
    version: CACHE_VERSION,
    byUrl: currentByUrl,
    assets: Object.fromEntries(generatedAssets),
  } satisfies MediaCacheIndex)
  await writeJsonAtomically(MANIFEST_PATH, manifest)

  const publicStats = await populatePublicMedia(currentAssets)
  const seconds = ((performance.now() - startedAt) / 1000).toFixed(1)
  console.log(
    `[media] ${sources.length} photos, ${currentAssets.size} contenus uniques, ${publicStats.files} fichiers WebP, ${(
      publicStats.bytes /
      (1024 * 1024)
    ).toFixed(1)} Mio, ${seconds}s`
  )
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : 'erreur inconnue'
  console.error(`[media] Échec : ${message}`)
  process.exitCode = 1
})
