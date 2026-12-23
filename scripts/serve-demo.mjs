/** Serves the repository on localhost for the demo page. Usage: npm run demo [port] */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), port = Number(process.argv[2] ?? process.env.PORT ?? 8787);
const types = { '.htm': 'text/html', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json' };
createServer(async (request, response) => {
   const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
   if (path === '/') return response.writeHead(302, { location: '/src/engine_sound_generator/demo.htm' }).end();
   try {
      // Only what the demo needs, so nothing else in the folder is exposed.
      if (!/^\/(src|dist)\//.test(path)) throw new Error('outside the demo');
      const body = await readFile(join(root, path));
      response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
   } catch {
      response.writeHead(404).end('Not found');
   }
}).listen(port, '127.0.0.1', () => console.log(`Demo: http://localhost:${port}/src/engine_sound_generator/demo.htm`));
