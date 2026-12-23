// Hulp bij het maken van een quiz.
//   node dev/quiz.js zoek "toto africa"               fragmenten bij Apple, met track-id
//   node dev/quiz.js clip hTWKbfoikeg                 bestaat deze YouTube-clip en mag hij in het spel?
//   node dev/quiz.js check content/custom/mijn.js     klopt de vorm, en bestaan alle fragmenten en clips?
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { check, loadAll, packId, soort } from '../server/packs.js';
import { resolveTracks, wanted } from '../server/media.js';
import { norm } from '../server/scoring.js';

const ROOT = path.join(import.meta.dirname, '..');
const media = q => [q.media, q.reveal].filter(Boolean);
const clips = q => media(q).flatMap(m => [m.yt, m.song]).filter(Boolean);

/** Vergissingen die de quiz wel laten starten, maar een vraag bederven. */
export function letOp(q) {
  const l = [], { media: m = {}, reveal: r } = q;
  if (!r?.track) l.push('reveal heeft geen track: valt YouTube uit, dan is het stil');
  for (const x of media(q)) if (x.yt && !(x.end > x.start)) l.push('clip zonder goede start en end');
  if (!q.story) l.push('geen story, dus geen weetje na het antwoord');
  if (q.options && new Set(q.options.map(norm)).size < q.options.length) l.push('twee opties zijn gelijk');
  if (q.options && norm(q.prompt).includes(norm(q.options[q.answer]))) l.push('het antwoord staat in de vraag');
  if (q.game === 'clip' && !m.muted) l.push('clip zonder muted: je hoort het antwoord');
  if (q.game === 'zingdoor' && !(q.curtain && Math.abs(m.end - m.start - q.lead) < .3)) l.push('nodig: curtain: true, en een lead zo lang als het fragment');
  if (['year', 'order'].includes(q.type) && q.jaar) l.push('jaar verklapt het antwoord');
  if (q.type === 'order') {
    if (q.items.some((x, i) => i && !(x.year > q.items[i - 1].year))) l.push('items staan niet van oud naar nieuw');
    if (q.shuffle.every((x, i) => x === i)) l.push('shuffle husselt niet');
    if (m.tracks?.length !== q.items.length) l.push('niet evenveel tracks als items');
  }
  return l;
}

async function clip(id) {
  try {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id), { signal: AbortSignal.timeout(15000) });
    if (r.ok) { const v = await r.json(); return { ok: true, tekst: v.title + ' (' + v.author_name + ')' }; }
    if ([400, 404].includes(r.status)) return { ok: false, tekst: 'bestaat niet' };
    if ([401, 403].includes(r.status)) return { ok: false, tekst: 'mag niet buiten YouTube spelen' };
    return { tekst: 'niet nagekeken, YouTube gaf ' + r.status };
  } catch (e) { return { tekst: 'niet nagekeken: ' + e.message }; }
}

async function zoek(tekst) {
  const r = await fetch('https://itunes.apple.com/search?country=NL&entity=song&limit=8&term=' + encodeURIComponent(tekst), { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('Apple gaf ' + r.status + ', wacht even en probeer het opnieuw');
  const l = (await r.json()).results.filter(t => t.previewUrl);
  for (const t of l) console.log(`${t.trackId}  ${t.artistName}, ${t.trackName} | ${t.collectionName}, ${t.releaseDate?.slice(0, 4)}`);
  if (!l.length) console.log('Niets gevonden');
}

async function kijkNa(bestand) {
  const vol = path.resolve(bestand), m = await import(pathToFileURL(vol).href);
  check(m); soort(m);
  let fouten = 0;
  const fout = (q, t) => { fouten++; console.log('FOUT    ' + q.id + ': ' + t); }, meld = (q, t) => console.log('LET OP  ' + q.id + ': ' + t);
  for (const q of m.questions) for (const t of letOp(q)) meld(q, t);

  const zelf = packId(vol);
  const elders = new Map((await loadAll(path.join(ROOT, 'content'))).filter(p => p.id !== zelf).flatMap(p => p.questions.flatMap(q => [...wanted([q]), ...clips(q)].map(x => [x, p.name + ', ' + q.id]))));
  for (const q of m.questions) { const waar = new Set([...wanted([q]), ...clips(q)].map(x => elders.get(x)).filter(Boolean)); if (waar.size) meld(q, 'zelfde nummer als in ' + [...waar].join(' en ')); }

  const data = process.env.DATA_DIR || path.join(ROOT, 'data'); await mkdir(data, { recursive: true });
  const onbekend = new Set(), tracks = await resolveTracks(m.questions, path.join(data, 'tracks.json'), onbekend);
  const rij = [...new Set(m.questions.flatMap(clips))], gezien = new Map();
  await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = rij.shift());) gezien.set(x, await clip(x)); }));

  console.log('\nHoren deze fragmenten en clips bij de vraag?');
  for (const q of m.questions) {
    console.log(q.id);
    for (const t of wanted([q])) { if (tracks[t]) console.log('  track ' + t + '  ' + tracks[t].name); else if (onbekend.has(t)) meld(q, 'track ' + t + ' niet nagekeken, Apple gaf geen antwoord'); else fout(q, 'geen fragment bij Apple voor track ' + t); }
    for (const c of new Set(clips(q))) { const v = gezien.get(c); if (v.ok) console.log('  clip ' + c + '  ' + v.tekst); else (v.ok === false ? fout : meld)(q, 'clip ' + c + ' ' + v.tekst); }
  }
  console.log(`\n${m.questions.length} vragen, ${fouten} fouten`);
  if (fouten) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [wat, ...rest] = process.argv.slice(2), arg = rest.join(' ');
  const doe = { zoek: () => zoek(arg), clip: async () => { const v = await clip(arg); console.log(v.tekst); if (!v.ok) process.exitCode = 1; }, check: () => kijkNa(arg) }[wat];
  if (!doe || !arg) { console.error('Gebruik: node dev/quiz.js zoek "artiest titel" | clip <YouTube-id> | check <bestand>'); process.exit(2); }
  try { await doe(); } catch (e) { console.error('FOUT    ' + e.message); process.exitCode = 1; }
}
