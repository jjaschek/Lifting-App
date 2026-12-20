// Lokaler HTTP-Server mit server/worker.js und In-Memory-KV – für Ende-zu-Ende-Tests der Freunde-Funktion.
// Aufruf: node tests/worker_serve.mjs <port>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import http from 'node:http';
const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, 'out'); mkdirSync(OUT, { recursive: true });
const file = join(OUT, '_worker_serve.mjs'); writeFileSync(file, readFileSync(join(HERE, '..', 'server', 'worker.js'), 'utf8'));
const W = (await import(pathToFileURL(file).href)).default;
const m = new Map();
const env = { LIFT: { async get(k, t) { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; },
  async put(k, v) { m.set(k, String(v)); }, async delete(k) { m.delete(k); }, async list({ prefix = '' } = {}) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; } } };
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const r = await W.fetch(new Request('http://x' + req.url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), env, {});
  const h = Object.fromEntries(r.headers); h['access-control-allow-origin'] = '*';
  res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
}).listen(+process.argv[2], () => console.log('ready'));
