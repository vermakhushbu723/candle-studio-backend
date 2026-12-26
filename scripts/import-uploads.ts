/**
 * Copies old product photos into MongoDB (same paths, so existing photo links keep working). Safe to run again.
 *   npx tsx scripts/import-uploads.ts --url https://api.jyotessa.com   downloads every /uploads photo used in the database
 *   npx tsx scripts/import-uploads.ts --dir /path/to/uploads           reads a copied uploads folder
 * Downloaded photos are also kept in ./uploads as a backup.
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Upload } from '../src/models/Upload.js';

const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const [flag, source] = process.argv.slice(2);
if (!['--url', '--dir'].includes(flag) || !source) throw new Error('Use --url <old api address> or --dir <uploads folder>');

await connectDB();
let paths: string[];
if (flag === '--dir') {
  paths = (await readdir(source, { recursive: true })).map((p) => p.split(path.sep).join('/')).filter((p) => TYPES[path.extname(p).toLowerCase()]);
} else {
  const found = new Set<string>();
  for (const name of ['products', 'collections', 'orders']) {
    for await (const doc of mongoose.connection.collection(name).find()) {
      for (const m of JSON.stringify(doc).matchAll(/\/uploads\/([\w/-]+\.(?:jpe?g|png|webp))/gi)) found.add(m[1]);
    }
  }
  paths = [...found];
}

const load = async (p: string) => {
  if (flag === '--dir') return readFile(path.join(source, p));
  const r = await fetch(`${source.replace(/\/$/, '')}/uploads/${p}`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok || !r.headers.get('content-type')?.startsWith('image/')) throw new Error(`status ${r.status}`);
  const data = Buffer.from(await r.arrayBuffer());
  const file = path.join('uploads', p);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
  return data;
};

let saved = 0;
const failed: string[] = [];
for (let i = 0; i < paths.length; i += 5) {
  await Promise.all(
    paths.slice(i, i + 5).map(async (p) => {
      try {
        const data = await load(p);
        await Upload.updateOne({ path: p }, { path: p, contentType: TYPES[path.extname(p).toLowerCase()], data }, { upsert: true });
        saved++;
      } catch (e) {
        failed.push(`${p}: ${(e as Error).message}`);
      }
    }),
  );
}
console.log(`Photos found: ${paths.length}, saved: ${saved}, failed: ${failed.length}`);
failed.forEach((f) => console.log('  ✗', f));
await disconnectDB();
if (failed.length) process.exitCode = 1;
