// Vragenpakketten: elk .js-bestand in content/packs is een hele quiz.
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const lijst = (x, n = 1) => Array.isArray(x) && x.length >= n;
/** Wat elke soort vraag minstens nodig heeft; een vergeten veld moet bij het starten opvallen, niet midden in de quiz. */
const EIS = {
  choice: q => lijst(q.options, 2) && q.options[q.answer] !== undefined || 'options en een answer dat daarbij hoort',
  cover: q => lijst(q.options, 2) && q.options[q.answer] !== undefined && !!q.media?.art || 'options, answer en media.art',
  typed: q => lijst(q.accept?.artist) && lijst(q.accept?.title) || 'accept.artist en accept.title',
  memory: q => lijst(q.accept?.artist) && lijst(q.cards) && q.cards.length <= 4 || 'accept.artist en 1 tot 4 cards',
  buzzer: q => q.points > 0 && lijst(q.accept?.artist) && lijst(q.accept?.title) || 'points, accept.artist en accept.title',
  year: q => q.min <= q.answer && q.answer <= q.max && lijst(q.media?.tracks) || 'min, max, een answer daartussen en media.tracks',
  order: q => lijst(q.items, 2) && lijst(q.shuffle) && q.shuffle.length === q.items.length && q.items.every((_, i) => q.shuffle.includes(i)) || 'items en een shuffle met elk nummer één keer',
};
export function check(m) {
  if (!lijst(m.questions)) throw new Error('geen vragen');
  const ids = new Set();
  for (const q of m.questions) {
    const fout = t => { throw new Error('vraag ' + (q.id ?? '?') + ': ' + t); };
    if (!q.id || ids.has(q.id)) fout('een eigen id ontbreekt'); ids.add(q.id);
    if (!m.rounds?.[q.round]) fout('onbekende ronde ' + q.round);
    if (!m.games?.[q.game]?.title || !m.games[q.game].rule) fout('game ontbreekt, of dat spel heeft geen title en rule (de uitleg op tv)');
    if (!Object.hasOwn(EIS, q.type)) fout('onbekende soort ' + q.type);
    if (!q.prompt || !q.answerText || !(q.seconds > 0)) fout('prompt, answerText of seconds ontbreekt');
    const ok = EIS[q.type](q); if (ok !== true) fout('nodig: ' + ok);
    for (const x of [q.media, q.reveal]) if (x?.tracks && !(x.each > 0)) fout('bij tracks hoort each');
  }
}

/** Waar gaat het pakket over? 'alle', of een lijst voor een pakket met één genre of decennium. */
export function soort({ genres, decennia }) {
  for (const [k, v] of Object.entries({ genres, decennia })) if (v !== 'alle' && !(lijst(v) && v.every(x => typeof x === 'string' && x))) throw new Error(k + " ontbreekt: 'alle' of een lijst");
  return [genres === 'alle' ? 'alle genres' : genres.join(', '), decennia === 'alle' ? 'alle decennia' : 'jaren ' + decennia.join(', ')].join(', ');
}

/** Een pakket met een fout slaan we over, zodat de andere gewoon speelbaar blijven. */
export async function loadPacks(dir) {
  const packs = [];
  for (const f of (await readdir(dir)).filter(f => f.endsWith('.js')).sort()) {
    try {
      const file = path.join(dir, f), { mtimeMs } = await stat(file); // de tijd in het adres: na een wijziging leest Node het bestand opnieuw
      const m = await import(pathToFileURL(file).href + '?v=' + mtimeMs), id = f.slice(0, -3);
      check(m);
      packs.push({ id, name: m.name ?? id, soort: soort(m), title: m.title ?? 'Plaat voor je kop', subtitle: m.subtitle ?? '', rounds: m.rounds, games: m.games, questions: m.questions });
    } catch (e) { console.error('Pakket ' + f + ' overgeslagen:', e.message); }
  }
  if (!packs.length) throw new Error('Geen speelbaar vragenpakket in ' + dir);
  return packs;
}
