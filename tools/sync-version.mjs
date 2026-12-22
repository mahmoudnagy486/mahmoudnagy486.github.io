#!/usr/bin/env node
/*
 * sync-version.mjs — مصدر واحد لرقم إصدار «قراء مصر».
 *
 * المصدر:
 *   quraa/version.json   (الملف اللي التطبيق بيقراه من الموقع عشان يعرف فيه تحديث)
 *
 * بيتكتب منه:
 *   quraa/version.js     → window.APP_VERSION و window.APP_VCODE
 *   center/data/apps.js  → نسخة «قراء مصر» في المركز (version و updated و sizeBytes)
 *
 * التشغيل:
 *   node tools/sync-version.mjs           # يكتب الملفين من المصدر
 *   node tools/sync-version.mjs --check   # ما بيكتبش حاجة، ولو فيه فرق بيخرج بكود 1
 *
 * ملاحظة للبناء: نسخة الأندرويد لازم تنسخ quraa/version.json جوّه الـAPK
 * في assets/version.json، وإلا الـAPK هيشيل نسخة قديمة من الرقم.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'quraa/version.json');
const VERSION_JS = path.join(ROOT, 'quraa/version.js');
const APPS_JS = path.join(ROOT, 'center/data/apps.js');

const check = process.argv.includes('--check');
const fail = (msg) => { console.error('✗ ' + msg); process.exit(1); };

function readSource() {
  let src;
  try { src = JSON.parse(fs.readFileSync(SOURCE, 'utf8')); }
  catch (e) { fail('مش قادر أقرا quraa/version.json: ' + e.message); }
  const version = String(src.version || '').trim();
  const versionCode = parseInt(src.versionCode, 10);
  const sizeBytes = parseInt(src.size, 10);
  const updated = String(src.updated || '').trim();
  if (!/^\d+\.\d+\.\d+$/.test(version)) fail('version في quraa/version.json مش بالشكل x.y.z: ' + JSON.stringify(src.version));
  if (!versionCode) fail('versionCode ناقص أو مش رقم في quraa/version.json');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(updated)) fail('updated لازم يكون YYYY-MM-DD: ' + JSON.stringify(src.updated));
  return { version, versionCode, sizeBytes, updated };
}

function versionJs(v) {
  return `window.APP_VERSION='${v.version}';window.APP_VCODE=${v.versionCode};\n`;
}

function patchAppsJs(text, v) {
  const re = /\{\s*\n\s*name: "قراء مصر"[\s\S]*?\n  \}/;
  const m = text.match(re);
  if (!m) fail('مالقيتش بلوك «قراء مصر» في center/data/apps.js');
  let block = m[0];
  const set = (key, value) => {
    const r = new RegExp('(\\n\\s*' + key + ': )("[^"]*"|\\d+)');
    if (!r.test(block)) fail('مالقيتش ' + key + ' جوّه بلوك «قراء مصر»');
    block = block.replace(r, '$1' + value);
  };
  set('version', `"${v.version}"`);
  set('updated', `"${v.updated}"`);
  if (v.sizeBytes) set('sizeBytes', String(v.sizeBytes));
  return text.replace(m[0], block);
}

const src = readSource();
const wanted = [
  { file: VERSION_JS, label: 'quraa/version.js', content: versionJs(src) },
  { file: APPS_JS, label: 'center/data/apps.js', content: patchAppsJs(fs.readFileSync(APPS_JS, 'utf8'), src) },
];

let drifted = 0;
for (const w of wanted) {
  const current = fs.readFileSync(w.file, 'utf8');
  if (current === w.content) { console.log('✓ ' + w.label + ' مطابق'); continue; }
  drifted++;
  if (check) { console.log('✗ ' + w.label + ' فيه فرق عن المصدر'); continue; }
  fs.writeFileSync(w.file, w.content);
  console.log('→ ' + w.label + ' اتكتب من المصدر');
}

if (check && drifted) {
  fail(drifted + ' ملف مش مطابق لـquraa/version.json — شغّل: node tools/sync-version.mjs');
}
console.log(check ? 'كله مطابق (' + src.version + ')' : 'تم — النسخة ' + src.version + ' (' + src.versionCode + ')');
