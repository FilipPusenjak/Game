// Works out everything that would make the page of the new Mars slow to open, and packs it into one file beside the page.
// It takes most of a minute, so the result is kept, and worked out again only when the code behind it has changed.
// npx tsx scripts/bake.ts dist/epic/world.bin
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url));
const first = [resolve(here, '../src/epic/bake.ts'), resolve(here, '../src/epic/pack.ts')];
/** All files that the work is made of: whatever they bring in, and whatever that brings in. */
const files = new Set<string>();
const follow = (f: string) => {
  if (files.has(f)) return;
  files.add(f);
  for (const m of readFileSync(f, 'utf8').matchAll(/from '(\.[^']+)'/g)) { const at = resolve(dirname(f), m[1]); follow(at.endsWith('.json') ? at : `${at}.ts`); }
};
first.forEach(follow);
const sum = createHash('sha256');
for (const f of [...files].sort()) sum.update(readFileSync(f));
sum.update(JSON.parse(readFileSync(resolve(here, '../package.json'), 'utf8')).dependencies.three);

const to = process.argv[2] ?? 'dist/epic/world.bin';
const shelf = resolve(here, '../node_modules/.cache/epic');
const kept = join(shelf, `${sum.digest('hex').slice(0, 20)}.bin`);
mkdirSync(dirname(to), { recursive: true });
if (existsSync(kept)) console.log('The land is as it was, so the one from last time is used.');
else {
  const begin = Date.now();
  const [{ bake }, { fold }] = await Promise.all([import('../src/epic/bake'), import('../src/epic/pack')]);
  const things = bake(s => console.log(`${s}: ${((Date.now() - begin) / 1000).toFixed(0)} s`));
  const file = gzipSync(fold(things), { level: 9 });
  mkdirSync(shelf, { recursive: true });
  for (const old of readdirSync(shelf)) if (old.endsWith('.bin')) rmSync(join(shelf, old));
  writeFileSync(kept, file);
  if (process.argv.includes('--sizes')) for (const [k, t] of Object.entries(things)) { const n = gzipSync(fold({ [k]: t }), { level: 6 }).length; if (n > 20000) console.log(k, t.data.length, (n / 1000).toFixed(0), 'kB'); }
}
copyFileSync(kept, to);
console.log(`${to}: ${(readFileSync(to).length / 1e6).toFixed(1)} MB`);
