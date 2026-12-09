import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

// BUILD_MODE=static  → vollständig statischer Build (dist/client) für scp-Deploy
// BUILD_MODE=server  → SSR mit Node-Adapter (Vorschau/Drafts möglich)
const mode = process.env.BUILD_MODE === 'static' ? 'static' : 'server';

export default defineConfig({
  output: mode === 'static' ? 'static' : 'server',
  adapter: mode === 'static' ? undefined : node({ mode: 'standalone' }),
  server: { port: 4321, host: true },
  // Directory-Format (/preise/index.html) wie bei der alten Gatsby-Site,
  // damit sich die URLs und das Server-Verhalten nicht ändern.
});
