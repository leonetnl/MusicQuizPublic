import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { WebSocket } from 'ws';
import { loadAll } from '../server/packs.js';
import { wanted } from '../server/media.js';
import { screens } from '../content/show.js';

const ROOT = path.join(import.meta.dirname, '..'), PORT = 20000 + Math.floor(Math.random() * 20000), URL_ = 'http://localhost:' + PORT;
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);

/** Verbinding die berichten bewaart, zodat je er na afloop op kunt wachten. */
async function verbind(hello) {
  const ws = new WebSocket(URL_.replace('http', 'ws') + '/ws'), in_ = [];
  ws.on('message', d => in_.push(JSON.parse(d)));
  await new Promise((ok, nee) => { ws.on('open', ok); ws.on('error', nee); });
  const stuur = m => ws.send(JSON.stringify(m));
  const wacht = async (t, f = () => true) => { for (let i = 0; i < 200; i++) { const n = in_.findIndex(m => m.t === t && f(m)); if (n >= 0) return in_.splice(n, 1)[0]; await new Promise(r => setTimeout(r, 25)); } throw new Error('geen ' + t); };
  stuur({ t: 'hello', ...hello });
  return { ws, stuur, wacht };
}
const post = (kaartje, body = JPG) => fetch(URL_ + '/foto', { method: 'POST', headers: { 'X-Kaartje': kaartje }, body });

test('eigen foto: alleen met kaartje, alleen je eigen, en weg als de speler weg is', async t => {
  const data = await mkdtemp(path.join(tmpdir(), 'plaat-')), fotos = () => readdir(path.join(data, 'fotos'));
  const ids = wanted([...(await loadAll(path.join(ROOT, 'content'))).flatMap(p => p.questions), ...Object.values(screens).map(media => ({ media }))]);
  await writeFile(path.join(data, 'tracks.json'), JSON.stringify(Object.fromEntries(ids.map(i => [i, { url: 'x', art: 'x', name: 'x' }])))); // niets ophalen bij Apple
  const kind = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env: { ...process.env, DEMO: '', PORT, DATA_DIR: data, JOIN_PASSWORD: 'test', HOST_PASSWORD: 'baas', PUBLIC_URL: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
  const open = [];
  t.after(async () => { open.forEach(o => o.ws.terminate()); kind.kill(); await rm(data, { recursive: true, force: true }); });
  await new Promise((ok, nee) => { kind.stdout.on('data', d => String(d).includes('quizmaster') && ok()); kind.on('exit', nee); });

  const a = await verbind({ role: 'player', password: 'test' }), b = await verbind({ role: 'player', password: 'test' }); open.push(a, b);
  const ka = (await a.wacht('allowed', m => m.kaartje)).kaartje; await b.wacht('allowed', m => m.kaartje);
  assert.equal((await post('verzonnen')).status, 403);
  assert.equal((await post(ka, Buffer.from('<svg onload=alert(1)>'))).status, 415);
  assert.equal((await post(ka, Buffer.alloc(700e3, 0xff))).status, 413);
  const r = await post(ka); assert.equal(r.status, 200); let { avatar } = await r.json();
  assert.match(avatar, /^foto:[0-9a-f]{32}$/);

  b.stuur({ t: 'join', name: 'Dief', avatar }); assert.equal((await b.wacht('denied')).why, 'foto');
  a.stuur({ t: 'join', name: 'Kim', avatar }); await a.wacht('welcome');
  assert.equal((await a.wacht('state')).players[0].avatar, avatar);
  assert.equal((await post(ka)).status, 403); // het kaartje is op
  const foto = await fetch(URL_ + '/fotos/' + avatar.slice(5) + '.jpg'); assert.equal(foto.headers.get('content-type'), 'image/jpeg'); assert.equal((await foto.arrayBuffer()).byteLength, JPG.length);

  // in de wachtkamer van foto wisselen: zelfde speler, oude foto weg, en andermans foto mag niet
  a.stuur({ t: 'wissel' }); const kw = (await a.wacht('wissel')).kaartje, r2 = await post(kw); assert.equal(r2.status, 200);
  const nieuw = (await r2.json()).avatar; a.stuur({ t: 'avatar', avatar: 'foto:' + '0'.repeat(32) }); assert.equal((await a.wacht('denied')).why, 'foto');
  a.stuur({ t: 'avatar', avatar: nieuw }); await a.wacht('gewisseld');
  const na = await a.wacht('state', m => m.players[0].avatar === nieuw); assert.deepEqual(na.players.map(p => p.name), ['Kim']);
  for (let i = 0; i < 80 && (await fotos()).length > 1; i++) await new Promise(r => setTimeout(r, 25));
  assert.deepEqual(await fotos(), [nieuw.slice(5) + '.jpg']); avatar = nieuw;

  // telefoon even weg: de foto blijft, en in een andere browser kom je met naam en foto terug
  a.ws.close(); await b.wacht('allowed', m => m.weg.some(p => p.avatar === avatar)); assert.equal((await fotos()).length, 1);
  b.stuur({ t: 'join', name: 'Kim', avatar }); await b.wacht('welcome');

  const host = await verbind({ role: 'host', pin: 'baas' }); open.push(host);
  const id = (await host.wacht('state')).players[0].id; host.stuur({ t: 'kick', id });
  for (let i = 0; i < 80 && (await fotos()).length; i++) await new Promise(r => setTimeout(r, 25));
  assert.deepEqual(await fotos(), []);
});
