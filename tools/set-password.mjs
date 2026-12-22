#!/usr/bin/env node
/* tools/set-password.mjs
   بيحدّث باسورد مركز التطبيقات في center/data/site.js.
   نفس الخوارزمية اللي في center/assets/app.js:
     h = sha256(utf8(password) + salt)
     karrar: h = sha256(h + salt)  le-ghayet iterations
   الباسورد نفسه عمره ما بيتطبع.

   الاستخدام:
     node tools/set-password.mjs "الباسورد الجديد"
     node tools/set-password.mjs --generate --out /downloads/.centerpw.txt
*/

import { createHash, randomBytes, randomInt } from "node:crypto";
import { readFileSync, writeFileSync, chmodSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ITERATIONS = 120000;
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE_JS = process.env.SITE_JS || resolve(HERE, "..", "center", "data", "site.js");

function derive(password, saltHex, iterations = ITERATIONS) {
  const salt = Buffer.from(saltHex, "hex");
  let h = createHash("sha256").update(Buffer.concat([Buffer.from(password, "utf8"), salt])).digest();
  for (let i = 1; i < iterations; i++) {
    h = createHash("sha256").update(Buffer.concat([h, salt])).digest();
  }
  return h.toString("hex");
}

function genPassword(len = 24) {
  const LOWER = "abcdefghijkmnopqrstuvwxyz";
  const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const DIGIT = "23456789";
  const SYM = "!@#$%^&*-_=+?";
  const ALL = LOWER + UPPER + DIGIT + SYM;
  const pick = (s) => s[randomInt(s.length)];
  const chars = [pick(LOWER), pick(UPPER), pick(DIGIT), pick(SYM)];
  while (chars.length < len) chars.push(pick(ALL));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  while (!/[A-Za-z]/.test(chars[0])) {
    const j = 1 + randomInt(chars.length - 1);
    [chars[0], chars[j]] = [chars[j], chars[0]];
  }
  return chars.join("");
}

const args = process.argv.slice(2);
let password = null;
let outPath = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--generate") password = genPassword();
  else if (args[i] === "--out") outPath = args[++i];
  else if (args[i] === "--length") { /* ignore */ }
  else if (!args[i].startsWith("--")) password = args[i];
}
if (!password) {
  console.error("usage: node tools/set-password.mjs \"<password>\"  |  --generate [--out FILE]");
  process.exit(2);
}

const salt = randomBytes(16).toString("hex");
const hash = derive(password, salt, ITERATIONS);

const src = readFileSync(SITE_JS, "utf8");
const block = `password: {
    algo: "iterated-sha256",
    iterations: ${ITERATIONS},
    salt: "${salt}",
    hash: "${hash}"
  }`;
if (!/password:\s*\{[\s\S]*?\}/.test(src)) {
  console.error("ma-lqetsh blok el-password fi " + SITE_JS);
  process.exit(3);
}
const next = src.replace(/password:\s*\{[\s\S]*?\}/, block);
writeFileSync(SITE_JS, next, "utf8");

/* self-check: نقرا الملف تاني ونعيد الحساب */
const back = readFileSync(SITE_JS, "utf8");
const m = back.match(/salt:\s*"([0-9a-f]+)"[\s\S]*?hash:\s*"([0-9a-f]+)"/);
const ok = !!m && derive(password, m[1], ITERATIONS) === m[2];

if (outPath) {
  writeFileSync(outPath, password + "\n", { mode: 0o600 });
  chmodSync(outPath, 0o600);
}
console.log(JSON.stringify({
  site_js: SITE_JS,
  iterations: ITERATIONS,
  salt,
  hash,
  password_length: password.length,
  password_file: outPath,
  verify: ok ? "ok" : "FAIL"
}, null, 2));
process.exit(ok ? 0 : 1);
