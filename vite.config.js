import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
  ],
  server: {
    host: true, // Macht die App im WLAN sichtbar
    port: 5173,
    watch: {
      // Verbietet Vite, bei Speicher-Änderungen die Seite neu zu laden!
      ignored: ['**/praxis_db.json', '**/praxis_datenbank.json']
    }
  }
})