import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp, Store } from '../server.js';

test('the server saves sales, updates boards, survives a restart, and refuses bad requests', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bidvoice-'));
  const file = path.join(dir, 'data', 'book.json');
  const server = createApp(new Store(file));
  await new Promise((done) => server.listen(0, done));
  t.after(() => {
    server.closeAllConnections();
    server.close();
    fs.rmSync(dir, { recursive: true });
  });
  const base = `http://localhost:${server.address().port}`;
  const post = (url, body, type = 'application/json') =>
    fetch(base + url, { method: 'POST', headers: { 'Content-Type': type }, body: JSON.stringify(body) });

  const events = await fetch(`${base}/api/events`);
  const reader = events.body.getReader();
  const nextEvent = async () => new TextDecoder().decode((await reader.read()).value);
  assert.match(await nextEvent(), /"lot":null/);

  await post('/api/hear', { text: "Lot 12 Joseph tomatoes 40 crates starting at 300" });
  assert.match(await nextEvent(), /"farmer":"Joseph"/);
  assert.equal((await post('/api/settings', {})).status, 409);

  for (const text of ['320 Kumar 350 Priya 380 Kumar', 'sold to Kumar for 350', 'yes', '380']) await post('/api/hear', { text });
  assert.equal(new Store(file).state.sales.length, 0);
  await post('/api/hear', { text: 'yes' });
  assert.equal(new Store(file).state.sales[0].total, 15200);

  assert.equal((await post('/api/hear', { text: 'x' }, 'text/plain')).status, 400);
  assert.equal((await post('/api/hear', { text: 'x'.repeat(601) })).status, 400);
  assert.equal((await post('/api/settings', { buyers: '' })).status, 400);
  assert.equal((await post('/api/constructor', {})).status, 405);
  assert.equal((await fetch(`${base}/..%2fserver.js`)).status, 404);
  assert.equal((await fetch(`${base}/%ff`)).status, 400);

  await post('/api/clear', {});
  assert.equal(new Store(file).state.sales.length, 0);
  await reader.cancel();
});
