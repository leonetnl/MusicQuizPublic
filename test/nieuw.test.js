import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { loadAll } from '../server/packs.js';
import { wanted } from '../server/media.js';
import { screens } from '../content/show.js';

const ROOT = path.join(import.meta.dirname, '..'), foto = 'a'.repeat(32) + '.jpg';

async function klaarzetten(t) {
  const data = await mkdtemp(path.join(tmpdir(), 'plaat-')); t.after(() => rm(data, { recursive: true, force: true }));
  await mkdir(path.join(data, 'fotos')); await writeFile(path.join(data, 'fotos', foto), 'x'); await writeFile(path.join(data, 'game.json'), '{}');
  const ids = wanted([...(await loadAll(path.join(ROOT, 'content'))).flatMap(p => p.questions), ...Object.values(screens).map(media => ({ media }))]);
  await writeFile(path.join(data, 'tracks.json'), JSON.stringify(Object.fromEntries(ids.map(i => [i, { url: 'x', art: 'x', name: 'x' }])))); // niets ophalen bij Apple
  return data;
}
const start = (data, poort) => spawn(process.execPath, ['dev/start-nieuw.js'], { cwd: ROOT, env: { ...process.env, DATA_DIR: data, PORT: poort }, stdio: ['ignore', 'pipe', 'pipe'] });

test('npm run nieuw wist de stand en de foto\'s, en start het spel', async t => {
  const data = await klaarzetten(t), kind = start(data, 40000 + Math.floor(Math.random() * 9000)); t.after(() => kind.kill());
  await new Promise((ok, nee) => { kind.stdout.on('data', d => String(d).includes('wachtwoord spelers') && ok()); kind.on('exit', nee); });
  assert.ok(!existsSync(path.join(data, 'game.json')));
  assert.deepEqual(await readdir(path.join(data, 'fotos')), []);
  assert.ok(existsSync(path.join(data, 'tracks.json')));
});

test('npm run nieuw wist niets zolang het spel nog draait', async t => {
  const data = await klaarzetten(t), bezet = net.createServer(); await new Promise(ok => bezet.listen(0, ok)); t.after(() => bezet.close());
  const code = await new Promise(ok => start(data, bezet.address().port).on('exit', ok));
  assert.equal(code, 1);
  assert.ok(existsSync(path.join(data, 'game.json')));
  assert.deepEqual(await readdir(path.join(data, 'fotos')), [foto]);
});
