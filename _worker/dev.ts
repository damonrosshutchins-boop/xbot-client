// Local development runner for the X-Bot reverse proxy.
// Usage: bun run _worker/dev.ts
import worker from './index.js';

const port = Number(process.env.PORT || 8142);
const hostname = '127.0.0.1';

const server = Bun.serve({
  hostname,
  port,
  fetch(request) {
    return worker.fetch(request);
  },
});

console.log(`X-Bot proxy listening on http://${hostname}:${server.port}/`);
