import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { loadAll, loadPacks } from '../server/packs.js';
import { wanted } from '../server/media.js';
import { norm } from '../server/scoring.js';
import { screens } from '../content/show.js';

const ROOT = path.join(import.meta.dirname, '..'), packs = await loadPacks(path.join(ROOT, 'content/packs'));

test('nakijken laat de foto\'s van de demo staan', async t => {
  const data = await mkdtemp(path.join(tmpdir(), 'plaat-')), foto = 'a'.repeat(32) + '.jpg';
  await mkdir(path.join(data, 'fotos-demo')); await writeFile(path.join(data, 'fotos-demo', foto), 'x');
  const ids = wanted([...(await loadAll(path.join(ROOT, 'content'))).flatMap(p => p.questions), ...Object.values(screens).map(media => ({ media }))]);
  await writeFile(path.join(data, 'tracks.json'), JSON.stringify(Object.fromEntries(ids.map(i => [i, { url: 'x', art: 'x', name: 'x' }])))); // niets ophalen bij Apple
  const kind = spawn(process.execPath, ['dev/start-controle.js', '7-ruimte'], { cwd: ROOT, env: { ...process.env, NODE_ENV: '', DEMO_PORT: 20000 + Math.floor(Math.random() * 20000), DATA_DIR: data }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(async () => { kind.kill(); await rm(data, { recursive: true, force: true }); });
  await new Promise((ok, nee) => { kind.stdout.on('data', d => String(d).includes('#7-ruimte') && ok()); kind.on('exit', nee); });
  assert.deepEqual(await readdir(path.join(data, 'fotos-demo')), [foto]);
});

test('een hersteld of nieuw pakket verschijnt zonder herstart', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'plaat-')); t.after(() => rm(dir, { recursive: true, force: true }));
  const pakket = naam => `export const name = '${naam}', genres = 'alle', decennia = 'alle', rounds = { r: {} }, games = { g: { title: 'G', rule: 'R' } };
export const questions = [{ id: 'v', round: 'r', game: 'g', type: 'choice', prompt: 'P', answerText: 'A', seconds: 9, options: ['a', 'b'], answer: 0 }];`;
  let tijd = 1e9; const zet = async (f, tekst) => { await writeFile(path.join(dir, f), tekst); await utimes(path.join(dir, f), ++tijd, tijd); };
  const namen = async () => (await loadPacks(dir)).map(p => p.name);
  await zet('1.js', pakket('een')); await zet('2.js', pakket('twee')); assert.deepEqual(await namen(), ['een', 'twee']);
  t.mock.method(console, 'error', () => {});
  await zet('2.js', 'export const name = ;'); assert.deepEqual(await namen(), ['een']);
  await zet('2.js', pakket('hersteld')); await zet('3.js', pakket('nieuw')); assert.deepEqual(await namen(), ['een', 'hersteld', 'nieuw']);
});

test('geen kaart bevat een antwoord dat goed gerekend wordt', () => {
  for (const q of packs.flatMap(p => p.questions)) for (const c of q.cards ?? []) for (const a of q.accept.artist)
    assert.ok(!(' ' + norm(c.text) + ' ').includes(' ' + norm(a) + ' '), q.id + ': ' + c.text);
});
