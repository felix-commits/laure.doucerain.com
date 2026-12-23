const POLICY_ORIGIN = 'https://laure.doucerain.com'
const RIGHTS_POLICY_URL = `${POLICY_ORIGIN}/droits-auteur/`

// Les fichiers de politique restent lisibles par tous pour que chaque client
// puisse connaître les règles, y compris lorsqu’il est refusé ailleurs.
const POLICY_PATHS = new Set([
  '/robots.txt',
  '/llms.txt',
  '/.well-known/ard.json',
  '/.well-known/ai-catalog.json',
  '/.well-known/tdmrep.json',
  '/droits-auteur',
  '/droits-auteur/',
])

// Les UA contenant l’un de ces marqueurs sont refusés avant même de tester
// les moteurs de recherche : Applebot-Extended contient par exemple Applebot.
const AI_AGENT_MARKERS = [
  'gptbot', 'oai-searchbot', 'oai-adsbot', 'chatgpt', 'openai',
  'claude', 'anthropic', 'perplexity', 'deepseek', 'gemini',
  'google-extended', 'google-cloudvertexbot', 'applebot-extended',
  'copilot', 'bingpreview', 'ccbot', 'bytespider', 'amazonbot',
  'meta-external', 'facebookexternalhit', 'facebookbot', 'diffbot',
  'omgilibot', 'imagesiftbot', 'youbot', 'ai2bot', 'cohere', 'mistral',
  'kangaroo bot', 'pangubot', 'chatglm', 'tavily', 'firecrawl',
  'browser-use', 'browserbase', 'stagehand', 'skyvern', 'scrapegraph',
  'crawl4ai', 'exabot',
]

// Seuls ces moteurs de recherche classiques bénéficient de l’exception.
const SEARCH_CRAWLER_PATTERN = /\b(?:Googlebot(?:-Image|-News|-Video)?|Google-InspectionTool|Bingbot|Applebot|DuckDuckBot|YandexBot|Baiduspider|Slurp|Qwantify|MojeekBot|SeznamBot|Yeti|PetalBot|Bravebot)(?:\/|\s|;|$)/i

// Outil d’audit de Google (PageSpeed Insights / Lighthouse). Il doit pouvoir
// lire la page pour que les rapports llms.txt et ARD restent exploitables.
const LIGHTHOUSE_PATTERN = /\bChrome-Lighthouse\b/i

const AUTOMATION_MARKERS = [
  'curl/', 'wget/', 'httpie', 'python-requests', 'python-urllib',
  'python-httpx', 'aiohttp', 'go-http-client', 'java/', 'okhttp',
  'node-fetch', 'undici', 'axios', 'postmanruntime', 'insomnia',
  'libwww-perl', 'php/', 'headlesschrome', 'headless firefox',
  'puppeteer', 'playwright', 'selenium', 'webdriver', 'phantomjs',
  'cypress', 'electron/', 'scrapy/', 'ruby/', 'perl/', 'powershell',
]

const GENERIC_BOT_PATTERN = /(?:(?<!cu)bot|(?:crawler|spider|scraper|fetcher|archiver|automation|automated|scraping|agent|llm)(?:[\s\/;()_-]|$)|(?:^|[\s\/;()_-])ai(?:[\s\/;()_-]|$))/i

const IMAGE_PATH_PATTERN = /^\/(?:_astro\/[^/]+|media\/.+|images\/.+|(?:favicon|android-chrome|apple-touch-icon)[^/]*)\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i

function normalizedUserAgent(userAgent) {
  return (userAgent || '').trim().toLowerCase()
}

export function isAiAgent(userAgent) {
  const ua = normalizedUserAgent(userAgent)
  return ua.length > 0 && AI_AGENT_MARKERS.some(marker => ua.includes(marker))
}

export function isSearchCrawler(userAgent, cf) {
  const ua = (userAgent || '').trim()
  if (!SEARCH_CRAWLER_PATTERN.test(ua) || isAiAgent(ua)) return false

  // Lorsque Cloudflare fournit une vérification de bot, un faux Googlebot
  // déclaré non vérifié ne doit pas hériter de l’exception.
  return cf?.botManagement?.verifiedBot !== false
}

export function isGenericAutomation(userAgent) {
  const ua = normalizedUserAgent(userAgent)
  if (!ua) return true
  if (AUTOMATION_MARKERS.some(marker => ua.includes(marker))) return true
  return GENERIC_BOT_PATTERN.test(ua)
}

export function isImagePath(pathname) {
  return IMAGE_PATH_PATTERN.test(pathname)
}

// Le navigateur doit fournir une preuve que l’image est chargée depuis le site.
// Les navigateurs modernes envoient Sec-Fetch-Site ; Referer sert de repli.
// Une ouverture directe de l’image dans un onglet reste autorisée.
export function isSameSiteImageRequest(request, url) {
  const site = (request.headers.get('sec-fetch-site') || '').toLowerCase()
  const mode = (request.headers.get('sec-fetch-mode') || '').toLowerCase()

  if (site === 'same-origin') return true
  if (site === 'none' && mode === 'navigate') return true
  if (site) return false

  const referer = request.headers.get('referer')
  if (!referer) return false

  try {
    return new URL(referer).origin === url.origin
  } catch {
    return false
  }
}

function forbiddenResponse(request) {
  const body = request.method === 'HEAD' ? null : [
    '403 Forbidden — Accès refusé.',
    '',
    'Ce site, ses informations et ses images sont réservés à la consultation humaine et aux robots de moteurs de recherche autorisés.',
    'L’accès automatisé par les agents et systèmes d’intelligence artificielle est strictement interdit.',
    'Œuvres et images : propriété de Laure Doucerain. Tous droits réservés.',
    '',
  ].join('\n')

  return new Response(body, {
    status: 403,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow, noai, noimageai',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'TDM-Reservation': '1',
      'TDM-Policy': RIGHTS_POLICY_URL,
    },
  })
}

function protectResponse(response) {
  const headers = new Headers(response.headers)
  headers.delete('access-control-allow-origin')
  headers.set('Cross-Origin-Resource-Policy', 'same-origin')
  headers.set('TDM-Reservation', '1')
  headers.set('TDM-Policy', RIGHTS_POLICY_URL)
  headers.set('X-Robots-Tag', 'noai, noimageai')

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export async function onRequest(context) {
  const { request, next } = context
  const url = new URL(request.url)

  // Politiques et mentions légales : toujours disponibles, sans contenu artistique.
  if (POLICY_PATHS.has(url.pathname)) {
    return protectResponse(await next())
  }

  const userAgent = request.headers.get('user-agent') || ''

  if (isAiAgent(userAgent)) return forbiddenResponse(request)

  if (isSearchCrawler(userAgent, request.cf)) {
    return protectResponse(await next())
  }

  if (LIGHTHOUSE_PATTERN.test(userAgent)) {
    return protectResponse(await next())
  }

  if (isGenericAutomation(userAgent)) return forbiddenResponse(request)

  // Protection contre le hotlinking : une image ne peut être intégrée que
  // depuis une page du site. Les moteurs de recherche autorisés sont déjà passés.
  if (isImagePath(url.pathname) && !isSameSiteImageRequest(request, url)) {
    return forbiddenResponse(request)
  }

  return protectResponse(await next())
}
