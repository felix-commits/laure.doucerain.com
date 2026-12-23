import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { MEDIA_FORMAT, MEDIA_MANIFEST_VERSION, type MediaManifest } from '../lib/media'

let cachedManifest: MediaManifest | undefined

export function loadMediaManifest(): MediaManifest {
  if (cachedManifest) return cachedManifest

  const manifestPath = resolve(process.cwd(), '.cache/media/manifest.json')
  let parsed: unknown

  try {
    parsed = JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch {
    throw new Error('Manifeste média introuvable ou illisible. Exécutez `pnpm build:media` avant de compiler le site.')
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Le manifeste média est malformé.')
  }

  const manifest = parsed as Partial<MediaManifest>
  if (
    manifest.version !== MEDIA_MANIFEST_VERSION ||
    manifest.format !== MEDIA_FORMAT ||
    !manifest.photos ||
    typeof manifest.photos !== 'object'
  ) {
    throw new Error('Le manifeste média ne correspond pas à la version du pipeline attendue.')
  }

  cachedManifest = manifest as MediaManifest
  return cachedManifest
}
