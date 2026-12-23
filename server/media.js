// Zoekt fragment en hoes op bij Apple (openbare iTunes-API, geen sleutel nodig) en bewaart ze lokaal.
import { readFile, writeFile } from 'node:fs/promises';

export const wanted = questions => [...new Set(questions.flatMap(q => [q.media, q.reveal].flatMap(m => m ? [m.track, m.art, ...(m.tracks ?? [])] : [])).filter(Boolean))];

/** @param onbekend hierin komen de id's waar Apple geen antwoord op gaf (geen internet, limiet): die kunnen best goed zijn */
export async function resolveTracks(questions, cacheFile, onbekend = new Set()) {
  let cache = {};
  try { cache = JSON.parse(await readFile(cacheFile, 'utf8')); } catch {}
  const missing = wanted(questions).filter(id => !cache[id]);
  const porties = []; for (let i = 0; i < missing.length; i += 100) porties.push(missing.slice(i, i + 100)); // in porties: Apple beantwoordt geen eindeloze lijst
  for (const ids of porties) {
    try {
      const r = await fetch('https://itunes.apple.com/lookup?country=NL&id=' + ids.join(','), { signal: AbortSignal.timeout(15000) });
      if (r.status === 400) { // één ongeldig id en Apple weigert de hele portie: halveren tot alleen dat id overblijft
        const half = Math.ceil(ids.length / 2); if (half < ids.length) porties.push(ids.slice(0, half), ids.slice(half));
        continue;
      }
      if (!r.ok) throw new Error('Apple gaf ' + r.status);
      for (const t of (await r.json()).results) if (t.previewUrl) cache[t.trackId] = { url: t.previewUrl, art: t.artworkUrl100.replace('100x100', '1000x1000'), name: t.artistName + ', ' + t.trackName };
      await writeFile(cacheFile, JSON.stringify(cache, null, 1));
    } catch (e) { for (const id of ids) onbekend.add(id); console.warn('Fragmenten ophalen mislukt:', e.message); }
  }
  for (const id of wanted(questions)) if (!cache[id] && !onbekend.has(id)) console.warn('Geen fragment gevonden voor track', id);
  return cache;
}
