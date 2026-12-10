import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  base: './',
  define: {
    __DHS_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version),
  },
  plugins: [vue(), mode === 'harmony' && viteSingleFile()],
  server: { port: 5173, strictPort: true },
  build: { target: ['chrome100', 'safari15.4'] },
}))
