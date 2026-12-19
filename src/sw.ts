/// <reference lib="webworker" />

export {};

interface PrecacheEntry {
  url: string;
  revision: string | null;
}

declare global {
  interface WorkerGlobalScope {
    __WB_MANIFEST: Array<PrecacheEntry | string>;
  }
}

const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE_PREFIX = 'netz-countdown-precache-';
const LEGACY_CACHE_MARKER = 'workbox-precache-';

function normalizeManifest(entries: Array<PrecacheEntry | string>): PrecacheEntry[] {
  const byUrl = new Map<string, PrecacheEntry>();
  for (const entry of entries) {
    const normalized = typeof entry === 'string' ? { url: entry, revision: null } : entry;
    const resolvedUrl = new URL(normalized.url, sw.registration.scope).href;
    byUrl.set(resolvedUrl, { url: resolvedUrl, revision: normalized.revision });
  }
  return [...byUrl.values()];
}

function hashString(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

const MANIFEST = normalizeManifest(self.__WB_MANIFEST);
const BUILD_VERSION = hashString(
  MANIFEST.map((entry) => `${entry.url}@${entry.revision ?? ''}`)
    .sort()
    .join('|')
);
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_VERSION}`;
const SCOPE_URL = new URL('./', sw.registration.scope).href;
const INDEX_URL = new URL('index.html', sw.registration.scope).href;

/**
 * Rebuild redirected or Vary-carrying responses into plain 200 responses so iOS Safari
 * reliably replays them from Cache Storage (especially for navigation requests).
 */
async function toCacheableResponse(response: Response): Promise<Response> {
  if (!response.redirected && !response.headers.has('vary')) {
    return response.clone();
  }
  const headers = new Headers(response.headers);
  headers.delete('vary');
  headers.delete('content-encoding');
  headers.delete('content-length');
  const body = await response.clone().arrayBuffer();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function fetchForPrecache(entry: PrecacheEntry): Promise<Response> {
  const request = new Request(entry.url, {
    cache: entry.revision ? 'reload' : 'default',
    credentials: 'same-origin'
  });
  const response = await fetch(request);
  if (!response.ok || response.status !== 200) {
    throw new Error(`Precache failed for ${entry.url} (${response.status})`);
  }
  return toCacheableResponse(response);
}

function isLegacyCache(key: string): boolean {
  return key.includes(LEGACY_CACHE_MARKER) && key.includes(sw.registration.scope);
}

function isAppCache(key: string): boolean {
  return key.startsWith(CACHE_PREFIX) || isLegacyCache(key);
}

async function matchInCaches(url: string): Promise<Response | undefined> {
  const target = new Request(url);
  const matchOptions: CacheQueryOptions = { ignoreSearch: true, ignoreVary: true };

  try {
    const current = await caches.open(CACHE_NAME);
    const hit = await current.match(target, matchOptions);
    if (hit) return hit;

    // Fallback to an older precache if the current cache was partially evicted by iOS.
    const keys = await caches.keys();
    for (const key of keys) {
      if (key === CACHE_NAME || !isAppCache(key)) continue;
      const cache = await caches.open(key);
      const fallbackHit = await cache.match(target, matchOptions);
      if (fallbackHit) return fallbackHit;
    }
  } catch {
    // WebKit can throw transient Cache API errors; fall through to network handling.
  }

  return undefined;
}

function offlineHtmlResponse(): Response {
  return new Response(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Netz Countdown</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#000;color:#ddd;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px}</style></head><body><div><h1>Offline</h1><p>Open Netz Countdown once while connected to save it on this device.</p></div></body></html>',
    {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'content-type': 'text/html; charset=utf-8' }
    }
  );
}

sw.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      for (const entry of MANIFEST) {
        const existing = await cache.match(new Request(entry.url), {
          ignoreSearch: true,
          ignoreVary: true
        });
        if (existing) {
          if (entry.url === INDEX_URL) {
            await cache.put(SCOPE_URL, existing.clone());
          }
          continue;
        }
        const response = await fetchForPrecache(entry);
        await cache.put(entry.url, response.clone());
        if (entry.url === INDEX_URL) {
          await cache.put(SCOPE_URL, response);
        }
      }
      await sw.skipWaiting();
    })()
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key !== CACHE_NAME && isAppCache(key)).map((key) => caches.delete(key))
      );
      await sw.clients.claim();
    })()
  );
});

async function handleNavigation(request: Request): Promise<Response> {
  // Cache-first keeps offline launches instant and keeps HTML + hashed assets in sync.
  const cachedIndex = (await matchInCaches(INDEX_URL)) ?? (await matchInCaches(SCOPE_URL));
  if (cachedIndex) return cachedIndex;

  try {
    const network = await fetch(request);
    if (network.ok && network.status === 200) {
      const cacheable = await toCacheableResponse(network);
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(INDEX_URL, cacheable.clone());
        await cache.put(SCOPE_URL, cacheable.clone());
      } catch {
        // Cache write failure should not block rendering a successful network response.
      }
      return cacheable;
    }
    return network;
  } catch {
    return offlineHtmlResponse();
  }
}

async function handleAsset(request: Request): Promise<Response> {
  const url = new URL(request.url);
  url.hash = '';
  url.search = '';

  const cached = await matchInCaches(url.href);
  if (cached) return cached;

  try {
    return await fetch(request);
  } catch {
    return Response.error();
  }
}

sw.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) return;
  if (!url.href.startsWith(sw.registration.scope)) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  event.respondWith(handleAsset(request));
});
