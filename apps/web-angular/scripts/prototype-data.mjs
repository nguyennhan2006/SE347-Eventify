// Saves the local API's answers for the static prototype (src/app/core/static-data.prototype.ts).
// Needs the API (:3100) and `npm start` (:5174) running. Opens every page in a headless
// browser and records each GET the app makes, so the keys match exactly what it will ask.
//   node scripts/prototype-data.mjs [out=dist/prototype/browser]
// Env: PLAYWRIGHT_CORE (path to playwright-core), BROWSER (Chromium-based executable).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_CORE ?? 'playwright-core',
);
const out = process.argv[2] ?? 'dist/prototype/browser';
const WEB = 'http://localhost:5174';
const API = 'http://localhost:3100/api/v1';

// Same as keyOf() in static-data.prototype.ts.
function keyOf(pathAndQuery) {
  const [path, query = ''] = pathAndQuery.split('?');
  const params = [...new URLSearchParams(query)].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return params.length ? `${path}?${new URLSearchParams(params)}` : path;
}
const get = (path) => fetch(API + path).then((r) => r.json());

const store = new Map();
const all = [];
for (let page = 1; ; page++) {
  const res = await get(`/events?sort=date&pageSize=48&page=${page}`);
  all.push(...res.data);
  if (page >= res.meta.totalPages) break;
}
store.set('#all-events', all);
const artists = (await get('/artists')).data;
const details = await Promise.all(all.map((e) => get(`/events/${e.slug}`)));
const pages = [
  '/',
  '/explore',
  '/artists',
  ...artists.map((a) => `/artists/${a.slug}`),
  ...all.map((e) => `/events/${e.slug}`),
  ...details.flatMap((d) => d.data.sessions.map((s) => `/sessions/${s.id}/seats`)),
];

const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
});
const queue = [...pages];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    const page = await browser.newPage();
    let bodies = [];
    page.on('response', (res) => {
      const url = new URL(res.url());
      if (!url.pathname.startsWith('/api/v1/') || res.request().method() !== 'GET') return;
      if (res.status() !== 200) return;
      const key = keyOf(url.pathname.slice('/api/v1'.length) + url.search);
      bodies.push(res.json().then((body) => store.set(key, body)));
    });
    for (let path; (path = queue.shift());) {
      await page.goto(WEB + path, { waitUntil: 'networkidle' });
      await Promise.all(bodies);
      bodies = [];
    }
  }),
);
await browser.close();

mkdirSync(`${out}/data`, { recursive: true });
const index = {};
let n = 0;
for (const [key, body] of store) {
  index[key] = `${n}.json`;
  writeFileSync(`${out}/data/${n++}.json`, JSON.stringify(body));
}
writeFileSync(`${out}/data/index.json`, JSON.stringify(index));
// Vercel: files first, every other path is the SPA.
writeFileSync(
  `${out}/vercel.json`,
  JSON.stringify({ rewrites: [{ source: '/(.*)', destination: '/index.html' }] }),
);
console.log(`${pages.length} pages, ${store.size} responses -> ${out}/data`);
