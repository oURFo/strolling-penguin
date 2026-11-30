import { defineConfig } from 'vite'
import mailSchedule from './src/mail-schedule.json'

export default defineConfig({
  base: '/strolling-penguin/',
  plugins: [{
    name: 'publish-mail-schedule',
    configureServer(server) {
      server.middlewares.use(server.config.base + 'mail-schedule.json', (_request, response) => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8')
        response.end(JSON.stringify(mailSchedule))
      })
    },
    generateBundle() {
      this.emitFile({type: 'asset', fileName: 'mail-schedule.json', source: JSON.stringify(mailSchedule)})
    },
  }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
        },
      },
    },
  },
})
