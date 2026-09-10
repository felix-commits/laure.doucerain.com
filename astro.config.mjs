import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'
import cloudflare from '@astrojs/cloudflare'
import react from '@astrojs/react';

export default defineConfig({
  vite: {plugins: [tailwindcss()]},
  image: {
    service: {
      entrypoint: 'astro/assets/services/compile',
    },
    domains: ['data.fiac-editions.fr'],
    remotePatterns: [{ protocol: 'https' }],
  },
  adapter: cloudflare(),
  integrations: [react()],
})