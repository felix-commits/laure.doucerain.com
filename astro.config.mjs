import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'
import react from '@astrojs/react'

export default defineConfig({
  site: 'https://laure.doucerain.com',
  output: 'static',
  vite: {
    plugins: [tailwindcss()],
  },
  image: {
    domains: ['data.fiac-editions.fr'],
    remotePatterns: [{ protocol: 'https' }],
  },
  integrations: [react()],
})