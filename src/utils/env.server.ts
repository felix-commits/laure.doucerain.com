export type EnvSource = Record<string, string | undefined>

export type ServerEnv = {
  pbUrl: string
  r2Url: string
  pbToken?: string
}

export class EnvironmentValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EnvironmentValidationError'
  }
}

function normalizeBaseUrl(name: 'PB_URL' | 'R2_URL', rawValue: string): string {
  let url: URL

  try {
    url = new URL(rawValue.trim())
  } catch {
    throw new EnvironmentValidationError(`${name} doit être une URL absolue valide.`)
  }

  const isLoopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]'
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback)) {
    throw new EnvironmentValidationError(`${name} doit utiliser HTTPS (HTTP est réservé aux tests sur localhost).`)
  }

  if (url.username || url.password) {
    throw new EnvironmentValidationError(`${name} ne doit pas contenir d'identifiants intégrés.`)
  }

  if (url.search || url.hash) {
    throw new EnvironmentValidationError(`${name} ne doit pas contenir de query string ni de fragment.`)
  }

  const pathname = url.pathname.replace(/\/+$/, '')
  return `${url.origin}${pathname}`
}

export function readServerEnv(source: EnvSource): ServerEnv {
  const pbUrlRaw = source.PB_URL?.trim()
  const r2UrlRaw = source.R2_URL?.trim()

  if (!pbUrlRaw || pbUrlRaw.includes('your-pocketbase.example')) {
    throw new EnvironmentValidationError('PB_URL est requis : indiquez l’URL de l’instance PocketBase dans .env.')
  }

  if (!r2UrlRaw || r2UrlRaw.includes('assets.example.com')) {
    throw new EnvironmentValidationError('R2_URL est requis : indiquez l’URL publique R2/CDN dans .env.')
  }

  const pbToken = source.PB_TOKEN?.trim() || undefined
  if (pbToken?.startsWith('replace-with-')) {
    throw new EnvironmentValidationError(
      'PB_TOKEN contient encore la valeur d’exemple de .env.example ; renseignez un jeton ou retirez la variable.'
    )
  }

  return {
    pbUrl: normalizeBaseUrl('PB_URL', pbUrlRaw),
    r2Url: normalizeBaseUrl('R2_URL', r2UrlRaw),
    pbToken,
  }
}

export function withTrailingSlash(url: string): string {
  return url.endsWith('/') ? url : `${url}/`
}
