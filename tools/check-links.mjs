#!/usr/bin/env node
/*
 * check-links.mjs — بيتأكد إن كل لينك في المركز وفي صفحة الملفات بيرد بنجاح.
 *
 * بيقرا:
 *   center/data/apps.js    (downloadUrl و webUrl لكل تطبيق)
 *   center/data/apps.json  (apk و web لكل تطبيق)
 *   files/index.html       (كل اللينكات النسبية)
 *
 * التشغيل:
 *   node tools/check-links.mjs
 *
 * بيخرج بكود 1 لو أي لينك مش شغال (404 أو 410 أو 5xx أو مفيش رد)،
 * عشان النشر يقف بدل ما لينك ميت يوصل للمستخدمين.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://mahmoudnagy486.github.io/';
const FILES_PAGE = new URL('files/index.html', BASE).href;
const TIMEOUT_MS = 20000;
const CONCURRENCY = 6;

const found = new Map(); // url -> where it came from

function add(url, where) {
  if (!url) return;
  let u;
  try { u = new URL(url, BASE).href; } catch { return; }
  if (!/^https?:/.test(u)) return;
  if (!found.has(u)) found.set(u, new Set());
  found.get(u).add(where);
}

// 1) center/data/apps.js
const appsJs = fs.readFileSync(path.join(ROOT, 'center/data/apps.js'), 'utf8');
for (const m of appsJs.matchAll(/(downloadUrl|webUrl):\s*"([^"]+)"/g)) {
  add(m[2], 'center/data/apps.js (' + m[1] + ')');
}

// 2) center/data/apps.json
const appsJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'center/data/apps.json'), 'utf8'));
for (const a of appsJson.apps || []) {
  add(a.apk, 'center/data/apps.json (' + a.id + '.apk)');
  add(a.web, 'center/data/apps.json (' + a.id + '.web)');
}

// 3) files/index.html — relative links only
const filesHtml = fs.readFileSync(path.join(ROOT, 'files/index.html'), 'utf8');
for (const m of filesHtml.matchAll(/(?:href|src)="([^"]+)"/g)) {
  const raw = m[1].trim();
  if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('data:') || raw.startsWith('javascript:')) continue;
  if (/^https?:/i.test(raw)) { add(raw, 'files/index.html'); continue; }
  add(new URL(raw, FILES_PAGE).href, 'files/index.html');
}

async function check(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    let r = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: ctl.signal });
    // بعض المضيفين بيرفضوا HEAD — نجرب GET بجزء صغير
    if (r.status === 405 || r.status === 501 || r.status === 403) {
      r = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-0' }, redirect: 'follow', signal: ctl.signal });
    }
    return { ok: r.status >= 200 && r.status < 400, status: r.status };
  } catch (e) {
    return { ok: false, status: 0, error: e.name === 'AbortError' ? 'timeout' : String(e.message || e) };
  } finally {
    clearTimeout(timer);
  }
}

const urls = [...found.keys()].sort();
const results = [];
let i = 0;
async function worker() {
  while (i < urls.length) {
    const idx = i++;
    const url = urls[idx];
    results[idx] = { url, ...(await check(url)) };
  }
}
await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, worker));

let bad = 0;
for (const r of results) {
  if (r.ok) {
    console.log('✓ ' + String(r.status) + '  ' + r.url);
  } else {
    bad++;
    console.log('✗ ' + (r.status || r.error) + '  ' + r.url + '   ← ' + [...found.get(r.url)].join(', '));
  }
}
console.log('\n' + (urls.length - bad) + '/' + urls.length + ' لينك شغال');
if (bad) {
  console.error('\nفيه ' + bad + ' لينك مش شغال — مت publishش قبل ما يتصلح.');
  process.exit(1);
}
