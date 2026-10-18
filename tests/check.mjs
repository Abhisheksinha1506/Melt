import { readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const files = (await readdir(new URL('../src/', import.meta.url))).filter((f) => f.endsWith('.js'));
for (const f of files) {
  const result = spawnSync(
    process.execPath,
    ['--check', fileURLToPath(new URL('../src/' + f, import.meta.url))],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
}
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
assert.equal(
  new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])).size,
  [...html.matchAll(/\bid="([^"]+)"/g)].length,
  'Duplicate IDs',
);
for (const file of ['src/main.js', 'src/ui.js']) {
  const source = await readFile(new URL('../' + file, import.meta.url), 'utf8');
  for (const [, id] of source.matchAll(/getElementById\('([^']+)'\)/g)) {
    if (['volume-out', 'music-out', 'sensitivity-out', 'fov-out'].includes(id)) continue;
    assert.ok(html.includes(`id="${id}"`), `Missing DOM element ${id}`);
  }
}
console.log(
  `PASS ${files.length} JavaScript modules parse; static DOM references and unique IDs verified.`,
);
