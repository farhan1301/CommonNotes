import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('offline navigation keeps the last successful app shell after an HTTP error', async () => {
  const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  const origin = 'https://example.test';
  const listeners = new Map();
  const entries = new Map();
  const cache = { put: async (key, response) => { entries.set(key, response); } };
  let onlineResponse = new Response('App shell');

  runInNewContext(source, {
    URL,
    self: { location: { origin }, addEventListener: (type, listener) => listeners.set(type, listener) },
    caches: { open: async () => cache, match: async (key) => entries.get(key) },
    fetch: async () => {
      if (!onlineResponse) throw new TypeError('Offline');
      return onlineResponse;
    },
  });

  const navigate = () => {
    let response;
    listeners.get('fetch')({
      request: { method: 'GET', mode: 'navigate', url: `${origin}/` },
      respondWith: (promise) => { response = promise; },
    });
    return response;
  };

  assert.equal(await (await navigate()).text(), 'App shell');

  onlineResponse = new Response('Service unavailable', { status: 503 });
  assert.equal((await navigate()).status, 503);

  onlineResponse = null;
  assert.equal(await (await navigate()).text(), 'App shell');
});
