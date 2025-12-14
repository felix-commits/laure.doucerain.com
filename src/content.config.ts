import { pocketbaseLoader } from 'astro-loader-pocketbase'
import { defineCollection } from 'astro:content'

const photos = defineCollection({
  loader: pocketbaseLoader({
    url: import.meta.env.PB_URL,
    collectionName: 'photos',
    updatedField: 'updated',
    contentFields: 'comment',
    superuserCredentials: {
      impersonateToken: import.meta.env.PB_TOKEN,
    },
  }),
})

export const collections = { photos }
