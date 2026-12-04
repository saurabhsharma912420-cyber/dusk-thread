import { defineConfig } from "vite";

// YouTube serves Playables with this Content-Security-Policy. Preview uses it
// so local testing fails the same way certification would.
const PLAYABLES_CSP = [
  "default-src 'none'",
  "script-src 'report-sample' 'self' 'unsafe-eval' 'unsafe-inline' blob: https://www.youtube.com/game_api/v0 https://www.youtube.com/game_api/v0/ https://www.youtube.com/game_api/v1 https://www.youtube.com/game_api/v1/",
  "object-src 'none'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self' data: https://fonts.googleapis.com https://fonts.gstatic.com",
  "connect-src 'self' blob: data:",
  "sandbox allow-pointer-lock allow-same-origin allow-scripts",
  "base-uri 'self'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
].join("; ");

function playablesHeaders() {
  return {
    name: "playables-csp",
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === "/" || req.url?.startsWith("/index.html")) {
          res.setHeader("Content-Security-Policy", PLAYABLES_CSP);
        }
        next();
      });
    },
  };
}

export default defineConfig({
  // Relative URLs so GitHub Pages project sites and the zip upload both work.
  base: "./",
  plugins: [playablesHeaders()],
  build: {
    outDir: "dist",
    assetsDir: "assets",
    cssCodeSplit: false,
    modulePreload: false,
    target: "es2018",
    minify: "esbuild",
  },
});
