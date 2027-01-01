/// <reference path="../../../../packages/shared/build/public-worker-globals.d.ts" />
const CACHE_VERSION = 'pragma-v4';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ENTRY_POINT_URL = '/index.html';
const SHELL_ASSETS = ['/', ENTRY_POINT_URL, '/manifest.webmanifest'];
const READ_METHOD = 'GET';
const HTML_CONTENT_TYPE = 'text/html';
const CONTENT_TYPE_PARAMETER_SEPARATOR = ';';
const FIRST_SERVER_ERROR_STATUS = 500;
const ENTRY_POINT_WAIT_MS = 3000;
const SERVER_PATH_PATTERN =
  /^\/(?:api|mcp|\.well-known|oauth\/(?:authorize|token|register|revoke))(?:\/|$)/;
const ENTRY_POINT_ASSET_PATTERN = /(?:src|href)="(\/assets\/[^"]+)"/g;

/** @type {(contentType: string | null) => boolean} */
function isHtmlContentType(contentType) {
  if (contentType === null) return false;
  const separatorIndex = contentType.indexOf(CONTENT_TYPE_PARAMETER_SEPARATOR);
  const mediaType = separatorIndex === -1 ? contentType : contentType.slice(0, separatorIndex);
  return mediaType.trim().toLowerCase() === HTML_CONTENT_TYPE;
}

/** @type {(response: Response) => boolean} */
function isHtmlResponse(response) {
  return isHtmlContentType(response.headers.get('content-type'));
}

/** @type {(html: string) => string[]} */
function listEntryPointAssets(html) {
  return [...new Set(Array.from(html.matchAll(ENTRY_POINT_ASSET_PATTERN), (match) => match[1]))];
}

/** @type {(shellCache: Cache, assetPath: string) => Promise<void>} */
async function keepAsset(shellCache, assetPath) {
  const kept = await shellCache.match(assetPath);
  if (kept !== undefined && !isHtmlResponse(kept)) return;
  const response = await fetch(assetPath);
  if (!response.ok || isHtmlResponse(response)) throw new Error(`${assetPath} did not load`);
  await shellCache.put(assetPath, response);
}

/** @type {(response: Response) => Promise<void>} */
async function keepEntryPoint(response) {
  if (!response.ok || !isHtmlResponse(response)) return;
  const entryPoint = response.clone();
  const shellCache = await caches.open(SHELL_CACHE);
  const assetPaths = listEntryPointAssets(await response.clone().text());
  await Promise.all(assetPaths.map((assetPath) => keepAsset(shellCache, assetPath)));
  await shellCache.put(ENTRY_POINT_URL, entryPoint);
}

async function precacheShell() {
  const shellCache = await caches.open(SHELL_CACHE);
  await keepEntryPoint(await fetch(ENTRY_POINT_URL));
  await shellCache.addAll(SHELL_ASSETS.filter((path) => path !== ENTRY_POINT_URL));
}

/** @type {(loading: Promise<Response>) => Promise<Response>} */
async function loadWholeEntryPoint(loading) {
  const response = await loading;
  if (response.status >= FIRST_SERVER_ERROR_STATUS) throw new Error('the site did not answer');
  await keepEntryPoint(response.clone());
  return response;
}

function waitForEntryPoint() {
  return new Promise((resolve) => {
    setTimeout(resolve, ENTRY_POINT_WAIT_MS);
  });
}

/** @type {(loading: Promise<Response>, loadedWhole: Promise<Response>) => Promise<Response>} */
async function openEntryPoint(loading, loadedWhole) {
  const kept = (await caches.match(ENTRY_POINT_URL)) ?? (await caches.match('/'));
  if (kept === undefined) return loading;
  return Promise.race([loadedWhole.catch(() => kept), waitForEntryPoint().then(() => kept)]);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key))),
      ),
  );
  self.clients.claim();
});

/** @type {(request: Request) => boolean} */
function isMutation(request) {
  return request.method !== READ_METHOD;
}

/** @type {(url: URL) => boolean} */
function isShellRequest(url) {
  return SHELL_ASSETS.includes(url.pathname);
}

/** @type {(pathname: string) => boolean} */
function isFingerprintedAssetPath(pathname) {
  return pathname.startsWith('/assets/') || pathname.startsWith('/icons/');
}

/** @type {(request: Request) => Promise<Response>} */
async function networkFirstFallingBackToCache(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached !== undefined) return cached;
    throw error;
  }
}

/** @type {(request: Request) => Promise<Response>} */
function cacheFirst(request) {
  return caches.match(request).then(async (cached) => {
    if (cached !== undefined && !isHtmlResponse(cached)) return cached;
    const response = await fetch(request);
    if (response.ok && !isHtmlResponse(response)) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (isMutation(request) || SERVER_PATH_PATTERN.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    const loading = fetch(request);
    const loadedWhole = loadWholeEntryPoint(loading);
    event.waitUntil(loadedWhole.catch(() => undefined));
    event.respondWith(openEntryPoint(loading, loadedWhole));
    return;
  }

  if (isShellRequest(url)) {
    event.respondWith(networkFirstFallingBackToCache(request));
    return;
  }

  if (isFingerprintedAssetPath(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

importScripts('/sw-notifications.js');
