import { randomUUID } from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSettings, freshState, hear } from './public/auction.js';
import { removeItem, saveItem, startItem } from './public/plan.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, 'public');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

/** Keeps the auction in one JSON file. A damaged file stops the app instead of being replaced. */
export class Store {
  constructor(file = null) {
    this.file = file;
    // Files saved by an older version have no list of prepared auctions.
    this.state = file && fs.existsSync(file) ? { ...freshState(), ...JSON.parse(fs.readFileSync(file, 'utf8')) } : freshState();
  }

  /** The new state is used only after it has been saved. */
  set(state) {
    if (this.file) {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(state));
      fs.renameSync(`${this.file}.tmp`, this.file);
    }
    this.state = state;
  }
}

async function readJson(req) {
  // Requiring JSON stops other websites from posting here with a plain form.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Error('Expected JSON');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 20_000) throw new Error('Too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createApp(store) {
  const screens = new Set();
  const event = () => `data: ${JSON.stringify(store.state)}\n\n`;

  const use = (result) => {
    if (result.error) return [400, { error: result.error }];
    store.set(result.state);
    return [200, { state: store.state, item: result.item }];
  };

  const actions = {
    '/api/plan/save': (body) => {
      // An unknown id means the auction was started or deleted on another screen.
      if (body?.id && !store.state.plan.some((p) => p.id === body.id)) return [400, { error: 'That auction is no longer in the list.' }];
      return use(saveItem(store.state, body, body?.id || randomUUID()));
    },
    '/api/plan/delete': (body) => use(removeItem(store.state, body?.id)),
    '/api/plan/start': (body) => use(startItem(store.state, body?.id)),
    '/api/hear': (body) => {
      if (typeof body?.text !== 'string' || !body.text.trim() || body.text.length > 600) return [400, { error: 'Invalid text' }];
      const result = hear(store.state, body.text, Date.now(), { lang: String(body.lang ?? 'en'), first: typeof body.first === 'string' ? body.first : '' });
      store.set(result.state);
      return [200, result];
    },
    '/api/settings': (body) => {
      if (store.state.lot) return [409, { error: 'Finish the open lot before changing the setup.' }];
      const settings = checkSettings(body);
      if (!settings) return [400, { error: 'Add at least one buyer, farmer and product. Commission must be 0 to 50, and handling 0 to 1000.' }];
      store.set({ ...store.state, settings });
      return [200, { state: store.state }];
    },
    '/api/clear': () => {
      store.set({ ...freshState(store.state.settings), plan: store.state.plan });
      return [200, { state: store.state }];
    },
  };

  const server = http.createServer(async (req, res) => {
    const json = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    try {
      const { pathname } = new URL(req.url, 'http://localhost');

      if (req.method === 'POST' && Object.hasOwn(actions, pathname)) {
        let body;
        try {
          body = await readJson(req);
        } catch {
          return json(400, { error: 'Invalid request' });
        }
        const [status, result] = actions[pathname](body);
        if (status === 200) screens.forEach((s) => s.write(event()));
        return json(status, result);
      }
      if (req.method !== 'GET') return json(405, { error: 'Method not allowed' });
      if (pathname === '/api/state') return json(200, { state: store.state });
      if (pathname === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.write(event());
        screens.add(res);
        req.on('close', () => screens.delete(res));
        return undefined;
      }

      let name;
      try {
        name = decodeURIComponent(pathname);
      } catch {
        return json(400, { error: 'Invalid address' });
      }
      const file = path.join(PUBLIC, name === '/' ? 'index.html' : name === '/board' ? 'board.html' : name);
      const type = TYPES[path.extname(file)];
      const data = type && file.startsWith(PUBLIC + path.sep) ? await fs.promises.readFile(file).catch(() => null) : null;
      if (!data) return json(404, { error: 'Not found' });
      res.writeHead(200, {
        'Content-Type': `${type}; charset=utf-8`,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      });
      res.end(data);
    } catch (error) {
      console.error(error);
      if (res.headersSent) res.end();
      else json(500, { error: 'Something went wrong. Nothing new was saved.' });
    }
    return undefined;
  });

  const ping = setInterval(() => screens.forEach((s) => s.write(': ping\n\n')), 20_000);
  ping.unref();
  server.on('close', () => clearInterval(ping));
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const server = createApp(new Store(process.env.DATA_FILE || path.join(here, 'data', 'bidvoice.json')));
  server.listen(port, () => console.log(`BidVoice is running at http://localhost:${port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(() => process.exit(0));
      server.closeAllConnections();
    });
  }
}
