import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Loads app/.env into process.env. Must run BEFORE any module reads env at
// evaluation time (db.mjs does) — ESM hoists imports, so db.mjs imports this
// first; index.mjs imports it too (idempotent).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.join(__dirname, '..', '.env');
let loaded = false;

export function loadEnv() {
  if (loaded) return;
  loaded = true;
  if (!fs.existsSync(ENV_PATH)) return;
  for (const line of fs.readFileSync(ENV_PATH, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

loadEnv();
