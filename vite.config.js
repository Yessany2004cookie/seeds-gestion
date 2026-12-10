import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// Dos páginas: el sistema (index.html) y la página web pública (sitio.html)
export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: { main: 'index.html', sitio: 'sitio.html' } } },
})
