import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import { loadEnvFile } from 'node:process'
import { fileURLToPath } from 'node:url'
import { readServerEnv } from './src/utils/env.server.ts'

try {
  loadEnvFile(fileURLToPath(new URL('.env', import.meta.url)))
} catch (error) {
  if (error?.code !== 'ENOENT') throw error
}

const serverEnv = readServerEnv(process.env)
const r2Url = new URL(serverEnv.r2Url)
const r2BasePath = r2Url.pathname.endsWith('/') ? r2Url.pathname : `${r2Url.pathname}/`

export default defineConfig({
  site: 'https://laure.doucerain.com',
  output: 'static',
  vite: {
    plugins: [tailwindcss()],
  },
  image: {
    remotePatterns: [
      {
        protocol: r2Url.protocol.slice(0, -1),
        hostname: r2Url.hostname,
        ...(r2Url.port ? { port: r2Url.port } : {}),
        pathname: `${r2BasePath}**`,
      },
    ],
  },
  integrations: [react(), sitemap()],
})
