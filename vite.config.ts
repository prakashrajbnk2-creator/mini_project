import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // A production build must talk to the real backend. Mock data never ships.
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }
  if (mode === 'production' && env.VITE_USE_MOCK !== 'false') {
    throw new Error('Production build refused: set VITE_USE_MOCK=false (and VITE_API_BASE) so the console does not ship with mock data.')
  }

  return {
    plugins: [react(), tailwindcss(), ...(process.env.HTTPS ? [basicSsl()] : [])],
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      allowedHosts: ['.e2b.app', 'localhost', '127.0.0.1'],
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      strictPort: true,
      allowedHosts: ['.e2b.app', 'localhost', '127.0.0.1'],
    },
    build: {
      target: 'es2022',
      rolldownOptions: {
        output: {
          advancedChunks: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router)/ },
              { name: 'motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)/ },
              { name: 'radix', test: /node_modules[\\/](@radix-ui|radix-ui)/ },
            ],
          },
        },
      },
    },
  }
})
