/*
 * Build browser-ready JSON and a content-addressed manifest from data/source.
 * No dependencies: node scripts/build-data.mjs
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../data/', import.meta.url));
const sourceRoot = path.join(root, 'source');
const distRoot = path.join(root, 'dist');
const cdnBase = 'https://cdn.jsdelivr.net/gh/NsysuWebDesignClub-ORG/NsysuWebDesignClub15th@main/';

async function jsonFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await jsonFiles(file));
    else if (entry.isFile() && entry.name.endsWith('.json')) files.push(file);
  }
  return files.sort();
}

const manifest = { schemaVersion: 1, cdnBase, files: {} };
const generated = new Set();
for (const file of await jsonFiles(sourceRoot)) {
  const key = path.relative(sourceRoot, file).replaceAll(path.sep, '/').replace(/\.json$/, '');
  const json = JSON.stringify(JSON.parse(await readFile(file, 'utf8')));
  const hash = createHash('sha256').update(json).digest('hex');
  const output = key + '.' + hash.slice(0, 16) + '.min.json';
  const destination = path.join(distRoot, output);
  // Filenames include the content hash; a new revision never overwrites an old URL.
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, json, 'utf8');
  generated.add(destination);
  const localOnly = key.startsWith('members/') || ['news', 'site', 'records'].includes(key);
  manifest.files[key] = { path: 'data/dist/' + output, sha256: hash, cdn: !localOnly };
}

await writeFile(path.join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
// Remove superseded generated files, especially old enrollment lists.
// Keep hand-authored source JSON and non-generated files untouched.
for (const file of await jsonFiles(distRoot)) {
  if (/\.[a-f0-9]{16}\.min\.json$/.test(file) && !generated.has(file)) await unlink(file);
}
console.log('Built ' + Object.keys(manifest.files).length + ' JSON datasets.');
