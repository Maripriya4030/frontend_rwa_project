import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // Serve index.html for all routes so hard-refresh on /dashboard etc. works
  appType: "spa",

  server: {
    // ── Dev Proxy ────────────────────────────────────────────────────────────
    // WHY a proxy instead of calling http://localhost:7000 directly?
    //   Without a proxy, the browser would make a cross-origin request
    //   (frontend: port 5173 → backend: port 7000), triggering a CORS preflight.
    //   With the proxy, Vite forwards the request server-side — the browser
    //   only ever talks to localhost:5173 (same origin), so no CORS needed.
    //
    // HOW it works:
    //   Browser:  GET http://localhost:5173/api/auth/login
    //   Vite:     forwards to http://localhost:7000/api/auth/login
    //   Backend:  responds normally
    //   Vite:     relays the response back to the browser
    //
    // This proxy is DEV-ONLY. In production, the React build is served by
    // a web server (Nginx / IIS) that reverse-proxies /api to the .NET server.
    proxy: {
      '/api': {
        target: 'http://localhost:7000',
        changeOrigin: true,   // rewrites the Host header to match the target
      },
      '/hubs': {
        target: 'http://localhost:7000',
        changeOrigin: true,
        ws: true,             // WHY ws:true? SignalR uses WebSockets — must proxy WS too
      },
    },
  },
})
