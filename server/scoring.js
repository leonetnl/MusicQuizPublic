// Pure scoring: geen sockets, geen klok.
export const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(the|de|het|een|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim();

export function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

/** Vergevingsgezind: hoofdletters, accenten, lidwoorden en kleine typefouten tellen niet. */
export function matches(input, accepted) {
  const a = norm(input).replace(/ /g, '');
  if (!a) return false;
  return accepted.some(x => {
    const b = norm(x).replace(/ /g, '');
    // 20% van de lengte, en bij vier letters (ABBA, Toto) ook één; jaartallen als titel krijgen die extra ruimte niet
    const ruimte = b.length === 4 && !/\d/.test(b) ? 1 : Math.floor(b.length * 0.2);
    return a === b || distance(a, b) <= ruimte;
  });
}

/** Artiest en titel nakijken. Omgewisselde velden, of alles in één veld, is ook goed; één antwoord telt nooit voor allebei. */
export function matchBoth(value, accept) {
  const kijk = (a, t) => ({ artist: matches(a, accept.artist), title: matches(t, accept.title) }), som = r => r.artist + r.title;
  const pogingen = [kijk(value.artist, value.title), kijk(value.title, value.artist)];
  for (const veld of [value.artist, value.title]) {
    const w = norm(veld).split(' ');
    for (let i = 1; i < w.length; i++) {
      const voor = w.slice(0, i).join(' '), na = w.slice(i).join(' ');
      pogingen.push(...[kijk(voor, na), kijk(na, voor)].filter(r => som(r) === 2)); // een los stuk van een antwoord telt niet
    }
  }
  return pogingen.reduce((best, r) => som(r) > som(best) ? r : best);
}

export const yearPoints = off => off === 0 ? 5 : off === 1 ? 3 : off <= 3 ? 2 : off <= 5 ? 1 : 0;

/** Om de zoveel ms gaat er een kaart open; na de laatste blijft er ruim tijd over om te typen. */
export const cardStep = q => q.seconds * 1000 / (q.cards.length + 2);
/** Hoeveel kaarten liggen er open na 'elapsed' ms? */
export const cardsOpen = (q, elapsed) => Math.min(q.cards.length, 1 + Math.floor(elapsed / cardStep(q)));

/** Wat is een goed antwoord waard als de quizmaster het zelf goedkeurt? */
const fullPoints = (q, at = Infinity) => ({ choice: 3, typed: 4, memory: 4, year: 5, order: 5, buzzer: q.points,
  cover: Math.max(1, 5 - Math.floor(at / (q.seconds * 1000 / 5))) })[q.type];

/**
 * @param q vraag  @param answers {playerId: {value, at}}  at = ms sinds openen
 * @param stakes {playerId: 1|3|5}  @param verdicts {playerId: true|false} oordeel van de quizmaster, gaat voor alles
 * @returns {playerId: {points, ok, note}}
 */
export function score(q, answers, stakes = {}, verdicts = {}) {
  const out = {};
  for (const [id, { value, at }] of Object.entries(answers)) {
    let points = 0, ok = false, note = '';
    if (q.type === 'choice') { ok = value === q.answer; points = ok ? 3 : 0; }
    else if (q.type === 'cover') {
      ok = value === q.answer;
      points = ok ? Math.max(1, 5 - Math.floor(at / (q.seconds * 1000 / 5))) : 0;
    } else if (q.type === 'typed') {
      const { artist, title } = matchBoth(value, q.accept);
      points = (artist ? 2 : 0) + (title ? 2 : 0); ok = points > 0;
      if (ok && points < 4) note = artist ? 'Artiest goed, titel niet' : 'Titel goed, artiest niet';
    } else if (q.type === 'memory') {
      ok = matches(value.artist, q.accept.artist);
      points = ok ? 4 : 0; // typen: snel zijn levert niets op
    } else if (q.type === 'year') {
      const off = Math.abs(value - q.answer);
      points = yearPoints(off); ok = points > 0;
      note = off === 0 ? 'Precies goed!' : off + ' jaar ernaast';
    } else if (q.type === 'order') {
      const right = value.filter((v, i) => v === i).length;
      points = right === q.items.length ? right + 1 : right; ok = right > 0;
      note = right + ' van de ' + q.items.length + ' op de goede plek';
    }
    out[id] = { points, ok, note };
  }
  for (const [id, ok] of Object.entries(verdicts)) {
    if (out[id]?.ok === ok && !(ok && out[id].points < fullPoints(q, answers[id]?.at))) continue;
    out[id] = { ok, points: ok ? fullPoints(q, answers[id]?.at) : 0, note: ok ? 'Goedgekeurd door de quizmaster' : 'Afgekeurd door de quizmaster' };
  }
  if (q.type === 'choice' && !q.stake) {
    const fastest = Object.keys(answers).filter(id => out[id].ok && verdicts[id] === undefined).sort((a, b) => answers[a].at - answers[b].at)[0];
    if (fastest) { out[fastest].points += 1; out[fastest].note = 'Snelste goede antwoord'; }
  }
  if (q.stake) for (const [id, stake] of Object.entries(stakes)) {
    const ok = !!out[id]?.ok; // niet antwoorden telt als fout: je had ingezet
    out[id] = { ok, points: ok ? stake : -stake, note: 'Inzet ' + stake };
  }
  return out;
}

/** Controleert wat een telefoon stuurt; geeft een schone waarde of undefined. */
export function clean(q, v) {
  const text = s => String(s ?? '').slice(0, 80);
  if (q.type === 'choice' || q.type === 'cover') return Number.isInteger(v) && v >= 0 && v < q.options.length ? v : undefined;
  if (q.type === 'typed') return v && typeof v === 'object' && (v.artist || v.title) ? { artist: text(v.artist), title: text(v.title) } : undefined;
  if (q.type === 'memory') return v?.artist ? { artist: text(v.artist) } : undefined;
  if (q.type === 'year') return Number.isInteger(v) && v >= q.min && v <= q.max ? v : undefined;
  if (q.type === 'order') return Array.isArray(v) && v.length === q.items.length && q.items.every((_, i) => v.includes(i)) ? v.slice() : undefined;
}
