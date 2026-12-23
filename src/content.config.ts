import { pocketbaseLoader } from 'astro-loader-pocketbase'
import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { FACET_VALUE_LISTS } from './lib/facets'
import { resolveR2AssetUrl } from './utils/assetUrl'
import { readServerEnv, withTrailingSlash } from './utils/env.server'

const serverEnv = readServerEnv(import.meta.env)
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]*$/

function supportedFacet(label: string, values: readonly string[]) {
  return z.string().refine((value) => values.includes(value), {
    message: `${label} non prise en charge. Valeurs autorisées : ${values.join(', ')}.`,
  })
}

const photoSchema = z
  .object({
    id: z.string().regex(SAFE_SEGMENT, 'Identifiant de photo invalide.'),
    collectionId: z.string().regex(SAFE_SEGMENT, 'collectionId invalide.'),
    collectionName: z.literal('photos').optional(),
    image: z.string().optional(),
    periods: supportedFacet('Période', FACET_VALUE_LISTS.periods).optional(),
    locations: supportedFacet('Lieu', FACET_VALUE_LISTS.locations).optional(),
    subjects: z.array(supportedFacet('Sujet', FACET_VALUE_LISTS.subjects)).optional(),
    techniques: z.array(supportedFacet('Technique', FACET_VALUE_LISTS.techniques)).optional(),
    formats: supportedFacet('Format', FACET_VALUE_LISTS.formats).optional(),
    people: z.array(z.string()).optional(),
    comment: z.string().max(5000, 'Le commentaire dépasse 5 000 caractères.').optional(),
    type: z.enum(['AC', 'PL']).optional(),
    year: z.number().int().optional(),
    sequence: z.number().int().optional(),
    book: z.number().int().optional(),
    created: z.coerce.date().optional(),
    updated: z.coerce.date().optional(),
  })
  .superRefine((record, context) => {
    if (record.image === undefined) return

    try {
      const imageUrl = /^https?:\/\//i.test(record.image)
        ? record.image
        : new URL(`api/files/photos/${record.id}/${record.image}`, withTrailingSlash(serverEnv.pbUrl)).toString()

      resolveR2AssetUrl({
        pbUrl: serverEnv.pbUrl,
        r2Url: serverEnv.r2Url,
        collectionId: record.collectionId,
        recordId: record.id,
        imageUrl,
      })
    } catch (error) {
      context.addIssue({
        code: 'custom',
        path: ['image'],
        message: `Photo ${record.id} : ${error instanceof Error ? error.message : 'URL d’image invalide.'}`,
      })
    }
  })

const loaderOptions = {
  url: serverEnv.pbUrl,
  collectionName: 'photos',
  updatedField: 'updated',
  ...(serverEnv.pbToken ? { superuserCredentials: { impersonateToken: serverEnv.pbToken } } : {}),
}

const pocketbase = pocketbaseLoader(loaderOptions)
const offline = import.meta.env.CONTENT_OFFLINE === '1'

const photosLoader = offline
  ? {
      ...pocketbase,
      async load(context: Parameters<typeof pocketbase.load>[0]) {
        if (context.store.values().length === 0) {
          throw new Error(
            'CONTENT_OFFLINE=1 nécessite un cache de contenu existant. Lancez une synchronisation en ligne au préalable.'
          )
        }
        context.logger.info('Mode hors ligne : cache de contenu PocketBase conservé.')
      },
    }
  : pocketbase

const photos = defineCollection({
  loader: photosLoader,
  schema: photoSchema,
})

export const collections = { photos }
