const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]*$/
const SAFE_FILENAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.[A-Za-z0-9]{2,6}$/

export type AssetUrlErrorCode =
  | 'invalid-base-url'
  | 'invalid-segment'
  | 'invalid-image-url'
  | 'unexpected-origin'
  | 'unexpected-path'
  | 'traversal-or-encoding'
  | 'record-mismatch'

export class AssetUrlError extends Error {
  readonly code: AssetUrlErrorCode

  constructor(code: AssetUrlErrorCode, message: string) {
    super(message)
    this.name = 'AssetUrlError'
    this.code = code
  }
}

function parseBaseUrl(label: string, value: string): URL {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new AssetUrlError('invalid-base-url', `${label} n’est pas une URL valide.`)
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new AssetUrlError('invalid-base-url', `${label} doit utiliser HTTP(S).`)
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new AssetUrlError('invalid-base-url', `${label} ne doit contenir ni identifiants, ni query, ni fragment.`)
  }

  return url
}

function assertSafeSegment(value: string, label: string): void {
  if (!SAFE_SEGMENT.test(value)) {
    throw new AssetUrlError('invalid-segment', `${label} contient un segment de chemin invalide.`)
  }
}

export function resolveR2AssetUrl({
  pbUrl,
  r2Url,
  collectionId,
  recordId,
  imageUrl,
}: {
  pbUrl: string
  r2Url: string
  collectionId: string
  recordId: string
  imageUrl: string
}): string {
  assertSafeSegment(collectionId, 'collectionId')
  assertSafeSegment(recordId, 'identifiant de la photo')

  const pbBase = parseBaseUrl('PB_URL', pbUrl)
  const r2Base = parseBaseUrl('R2_URL', r2Url)

  if (!imageUrl || imageUrl.includes('\\') || /%2f|%5c|%2e/i.test(imageUrl)) {
    throw new AssetUrlError(
      'traversal-or-encoding',
      'L’URL de l’image contient un encodage ou une traversée interdite.'
    )
  }

  let parsed: URL
  try {
    parsed = new URL(imageUrl)
  } catch {
    throw new AssetUrlError('invalid-image-url', 'L’URL de l’image n’est pas absolue ou est malformée.')
  }

  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new AssetUrlError(
      'traversal-or-encoding',
      'L’URL de l’image ne doit contenir ni identifiants, ni query, ni fragment.'
    )
  }

  if (parsed.origin !== pbBase.origin) {
    throw new AssetUrlError('unexpected-origin', 'L’URL de l’image n’appartient pas à l’origine PocketBase configurée.')
  }

  const pbBasePath = pbBase.pathname.replace(/\/+$/, '')
  const expectedPrefix = `${pbBasePath}/api/files/photos/`

  if (!parsed.pathname.startsWith(expectedPrefix)) {
    throw new AssetUrlError(
      'unexpected-path',
      'L’URL de l’image ne suit pas le chemin /api/files/photos/<id>/<fichier>.'
    )
  }

  const remainder = parsed.pathname.slice(expectedPrefix.length)
  const rawSegments = remainder.split('/')
  if (rawSegments.length !== 2 || rawSegments.some((segment) => !segment)) {
    throw new AssetUrlError(
      'unexpected-path',
      'L’URL de l’image doit contenir exactement un identifiant et un nom de fichier.'
    )
  }

  let imageRecordId: string
  let filename: string
  try {
    imageRecordId = decodeURIComponent(rawSegments[0] ?? '')
    filename = decodeURIComponent(rawSegments[1] ?? '')
  } catch {
    throw new AssetUrlError('invalid-image-url', 'Le chemin de l’image contient un encodage pourcent malformé.')
  }

  if (imageRecordId !== recordId) {
    throw new AssetUrlError(
      'record-mismatch',
      'L’identifiant présent dans l’URL de l’image ne correspond pas à la fiche.'
    )
  }
  if (!SAFE_FILENAME.test(filename)) {
    throw new AssetUrlError(
      'invalid-segment',
      'Le nom du fichier image contient des caractères ou une extension non pris en charge.'
    )
  }

  const r2BasePath = `${r2Base.pathname.replace(/\/+$/, '')}/`
  const r2Root = `${r2Base.origin}${r2BasePath === '//' ? '/' : r2BasePath}`
  return new URL(`${collectionId}/${recordId}/${filename}`, r2Root).toString()
}
