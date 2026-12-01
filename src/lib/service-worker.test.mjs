import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
const origin = 'https://example.test';

const loadWorker = (caches, fetch) => {
  const listeners = new Map();
  runInNewContext(source, {
    URL,
    self: { location: { origin }, addEventListener: (type, listener) => listeners.set(type, listener) },
    caches,
    fetch,
  });

  return (request) => {
    let response;
    const lifetime = [];
    listeners.get('fetch')({
      request,
      respondWith: (promise) => { response = promise; },
      waitUntil: (promise) => { lifetime.push(promise); },
    });
    return { response, lifetime };
  };
};

test('offline navigation keeps the last successful app shell after an HTTP error', async () => {
  const entries = new Map();
  const cache = { put: async (key, response) => { entries.set(key, response); } };
  let onlineResponse = new Response('App shell');
  const dispatch = loadWorker({ open: async () => cache, match: async (key) => entries.get(key) }, async () => {
    if (!onlineResponse) throw new TypeError('Offline');
    return onlineResponse;
  });
  const navigate = async () => {
    const { response, lifetime } = dispatch({ method: 'GET', mode: 'navigate', url: `${origin}/` });
    await Promise.all(lifetime);
    return response;
  };

  assert.equal(await (await navigate()).text(), 'App shell');

  onlineResponse = new Response('Service unavailable', { status: 503 });
  assert.equal((await navigate()).status, 503);

  onlineResponse = null;
  assert.equal(await (await navigate()).text(), 'App shell');
});

for (const [mode, path] of [['navigate', '/'], ['cors', '/assets/app-fixture.js']]) {
  test(`the fetch event stays alive until the cache write for ${path} finishes`, async () => {
    const request = { method: 'GET', mode, url: `${origin}${path}` };
    const expectedKey = mode === 'navigate' ? '/' : request;
    let writeKey;
    let finishWrite;
    const pendingWrite = new Promise((resolve) => { finishWrite = resolve; });
    const cache = { put: async (key) => {
      writeKey = key;
      await pendingWrite;
    } };
    const dispatch = loadWorker({ open: async () => cache, match: async () => undefined }, async () => new Response('Fixture'));

    const { response, lifetime } = dispatch(request);
    assert.equal(await (await response).text(), 'Fixture');
    const completed = Promise.all(lifetime);
    try {
      assert.equal(await Promise.race([completed.then(() => 'finished'), setImmediate('pending')]), 'pending');
      assert.equal(writeKey, expectedKey);
    } finally {
      finishWrite();
    }
    await completed;
  });
}

test('a failed cache write leaves the successful network response usable', async () => {
  let writeAttempted = false;
  const cache = { put: async () => {
    writeAttempted = true;
    throw new Error('Cache full');
  } };
  const dispatch = loadWorker({ open: async () => cache }, async () => new Response('App shell'));
  const { response, lifetime } = dispatch({ method: 'GET', mode: 'navigate', url: `${origin}/` });

  await Promise.all(lifetime);
  assert.equal(writeAttempted, true);
  assert.equal(await (await response).text(), 'App shell');
});
