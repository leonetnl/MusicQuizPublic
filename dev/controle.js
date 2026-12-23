// Een quiz met de hand nakijken: elke vraag speelt af met dezelfde spelers als op de tv. Je oordeel blijft in deze browser.
import { h, $, LETTERS } from '/shared/dom.js';
import { ctx, loop, Deck } from '/shared/sfx.js';
import * as tube from '/tv/tube.js';
import { Jukebox } from '/tv/jukebox.js';
import { icon } from '/tv/icons.js';

const cfg = await (await fetch('/demo/config.json')).json();
tube.boot();
const deck = new Deck(), juke = new Jukebox('juke'), ids = Object.keys(cfg.packs);
const LET_OP = { // wat een script niet kan horen of zien
  clip: 'Geen titel of tekst in beeld die het antwoord verklapt? Is te zien wat de vraag beschrijft?',
  zingdoor: 'Stopt het fragment vlak vóór de gevraagde regel, en valt die regel meteen in de onthulling?',
  traag: 'Herkenbaar, en niet te makkelijk?', achteruit: 'Herkenbaar, en niet te makkelijk?',
  jaar: 'Klinken alle platen, en zijn het de goede?', volgorde: 'Hoort de plaat die klinkt bij de titel die oplicht?',
  hoes: 'Is dit de originele hoes?', wie: 'Lopen de kaarten van moeilijk naar makkelijk?',
};
const zin = q => LET_OP[q.game] ?? 'Verklapt het fragment het antwoord niet?';
let pak, i = 0, open = false, fase = 'media', beurt = 0, bed = null, seintje = '', klinkt = -1;

// ---- oordelen: horen bij de inhoud van de vraag, dus na een wijziging kijk je hem opnieuw na
const sleutel = () => 'controle:' + pak;
const lees = () => { try { return JSON.parse(localStorage.getItem(sleutel())) ?? {}; } catch { return {}; } };
const oordeel = q => { const o = lees()[q.id]; return o?.van === JSON.stringify(q) ? o : null; };
const bewaar = (q, o) => { const l = lees(); l[q.id] = { ...oordeel(q), ...o, van: JSON.stringify(q) }; localStorage.setItem(sleutel(), JSON.stringify(l)); };
const vragen = () => cfg.packs[pak];
// een id is vaak het antwoord: pas noemen als de onthulling open is geweest of er een oordeel is
const gezien = new Set(), bekend = q => gezien.has(q) || oordeel(q)?.ok !== undefined;
const noem = (q, n) => 'Vraag ' + (n + 1) + (bekend(q) ? ' · ' + q.id : '');
const FILTER = { alles: () => true, open: q => !oordeel(q)?.ok && oordeel(q)?.ok !== false, clips: q => ['clip', 'zingdoor'].includes(q.game), fout: q => oordeel(q)?.ok === false };
const zichtbaar = () => vragen().map((q, n) => [q, n]).filter(([q]) => FILTER[$('#filter').value](q));

// ---- afspelen
const meld = t => { seintje = t; const el = $('.melding'); if (el) el.textContent = t; };
function stil() { beurt++; deck.stop(); tube.stop(); juke.stop(); bed?.(); bed = null; klink(-1); meld(''); }
const klink = n => { klinkt = n; document.querySelectorAll('#vraag [data-plaat]').forEach(e => e.classList.toggle('klinkt', Number(e.dataset.plaat) === n)); };
async function speel(m, wat) {
  stil(); const me = beurt, nog = () => me === beurt; ctx.resume();
  const url = id => cfg.tracks[id]?.url;
  const fragment = async (id, opt, tekst) => {
    if (!url(id)) return meld('Track ' + (id ?? '') + ' heeft geen fragment bij Apple.');
    try { await deck.single(url(id), opt); if (nog()) meld(tekst); } catch (e) { if (nog()) meld('Het Apple-fragment laadt niet (' + e.message + ').'); }
  };
  const reserve = () => { if (!nog()) return; meld('YouTube lukt niet.'); if (m.track) fragment(m.track, {}, 'YouTube lukt niet. Je hoort de reserve van Apple.'); };
  meld(wat + ' laadt …');
  if (m.yt) { const ok = await tube.play(m, reserve); if (!nog() || ok === null) return; return ok ? meld(wat + ' speelt, van ' + (m.start ?? 0) + ' tot ' + (m.end ?? 'het eind') + ' s') : reserve(); }
  if (m.song) { juke.play(m.song, { at: m.at, lost: reserve }); return meld(wat + ' speelt vanaf ' + (m.at ?? 0) + ' s, zonder beeld'); }
  if (m.track) return fragment(m.track, m, wat + ' speelt (Apple-fragment)');
  if (m.tracks) {
    const l = m.tracks.map((id, n) => ({ u: url(id), n })).filter(x => x.u), kwijt = m.tracks.length - l.length;
    try { await deck.medley(l.map(x => x.u), m.each, n => { if (nog()) klink(l[n].n); }); if (nog()) meld(kwijt ? kwijt + ' van de platen heeft geen fragment.' : wat + ' speelt'); } catch (e) { if (nog()) meld('Een fragment laadt niet (' + e.message + ').'); }
    return;
  }
  bed = loop('denk'); meld('Neutrale achtergrondmuziek van het spel');
}
const doe = {
  vraag: () => { fase = 'media'; teken(); speel(vragen()[i].media ?? {}, 'De vraag'); },
  eind: () => { fase = 'media'; teken(); const m = vragen()[i].media; speel({ ...m, start: Math.max(0, m.end - 4) }, 'Het eind van de vraag'); },
  onthul: () => { open = true; gezien.add(vragen()[i]); fase = 'reveal'; teken(); speel(vragen()[i].reveal ?? {}, 'De onthulling'); },
  reserve: () => speel({ track: vragen()[i].reveal?.track }, 'De reserve'),
  ga: d => { const l = zichtbaar(), n = d > 0 ? l.find(([, x]) => x > i) : l.findLast(([, x]) => x < i); if (n) kies(n[1]); },
  oordeel: ok => { const q = vragen()[i]; bewaar(q, { ok: oordeel(q)?.ok === ok ? undefined : ok }); teken(); if (!ok) $('#notitie').focus(); },
};

// ---- beeld
function kies(n) { stil(); i = n; open = false; fase = 'media'; history.replaceState(null, '', '#' + pak + '/' + (n + 1)); teken(); $('#lijst [aria-current=true]')?.scrollIntoView({ block: 'nearest' }); }
const knop = (tekst, toets, onclick, opt = {}) => h('button' + (opt.klas ? '.' + opt.klas : ''), { onclick, disabled: !!opt.uit, 'aria-pressed': opt.aan === undefined ? null : String(opt.aan) }, tekst, toets && h('kbd', toets));
function bronnen(q) {
  const yt = [q.media, q.reveal].flatMap(m => m ? [m.yt, m.song] : []).filter(Boolean);
  return [...new Set(yt)].map(id => [' ', h('a', { href: 'https://www.youtube.com/watch?v=' + id, target: '_blank', rel: 'noopener' }, 'YouTube ' + id)]);
}
function teken() {
  const q = vragen()[i], m = q.media ?? {}, o = oordeel(q), namen = t => cfg.tracks[t]?.name ?? 'geen fragment';
  $('#lijst').replaceChildren(...zichtbaar().map(([x, n]) => { const s = oordeel(x)?.ok; return h('button', { onclick: () => kies(n), 'aria-current': String(n === i) }, h('span', { 'aria-label': s ? 'goed' : s === false ? 'niet goed' : 'nog niet nagekeken' }, s ? '✓' : s === false ? '✗' : '·'), h('span', noem(x, n), h('small', cfg.games[pak][x.game]))); }));
  const af = vragen().filter(x => oordeel(x)?.ok !== undefined), mis = af.filter(x => oordeel(x).ok === false);
  $('#stand').textContent = af.length + ' van ' + vragen().length + ' nagekeken, ' + mis.length + ' niet goed';
  // het grote vak toont wat er nu te zien is: de clip, de hoes, de kaarten, of niets
  const hoes = (id, alt) => cfg.tracks[id]?.art ? h('img', { src: cfg.tracks[id].art, alt, onerror: e => e.target.replaceWith(h('p', 'De hoes laadt niet.')) }) : h('p', 'Geen hoes bij Apple voor track ' + id + '.');
  const vraaghoes = () => hoes(m.art, 'De hoes uit de vraag'), clip = !!q[fase]?.yt;
  $('#beeld').classList.toggle('zonder', !clip);
  $('#groot').replaceChildren(q.type === 'cover' ? vraaghoes() : q.cards ? h('div.kaarten', q.cards.map(c => h('div', icon(c.icon), h('span', c.text)))) : fase === 'reveal' && q.reveal?.track ? hoes(q.reveal.track, 'Hoes van de onthulling') : h('p', 'Alleen geluid bij deze vraag'));
  $('#plaatje').replaceChildren(...(!clip ? [] : q.type === 'cover' ? [vraaghoes()] : open && q.reveal?.track ? [hoes(q.reveal.track, 'Hoes van de onthulling')] : []));
  let keuzes = null;
  if (q.options) keuzes = q.options.map((t, n) => h('li' + (open && n === q.answer ? '.juist' : ''), LETTERS[n] + '. ' + t));
  else if (q.items) keuzes = q.shuffle.map((s, n) => h('li' + (n === klinkt ? '.klinkt' : ''), { 'data-plaat': n }, q.items[s].label + ', ' + q.items[s].sub, open && ' (' + q.items[s].year + ')'));
  else if (q.cards) keuzes = q.cards.map((c, n) => h('li', n + 1 + '. ' + c.text));
  else if (m.tracks) keuzes = m.tracks.map((t, n) => h('li' + (n === klinkt ? '.klinkt' : ''), { 'data-plaat': n }, 'Plaat ' + (n + 1), open && ': ' + namen(t)));
  $('#vraag').replaceChildren(h('p.meta', 'Vraag ' + (i + 1) + ' van ' + vragen().length + ' · ' + cfg.games[pak][q.game]), h('h1', q.prompt), ...(keuzes ? [h('ol', keuzes)] : []), h('p.meta', 'Let op: ' + zin(q)),
    ...(open ? [h('div.antwoord', h('b', q.answerText), h('span', q.story ?? ''), ...(q.accept ? [h('span.meta', 'Ook goed: ' + Object.values(q.accept).flat().join(', '))] : []), h('span.meta', q.reveal?.track ? 'Reserve: ' + namen(q.reveal.track) : 'Geen reserve', bronnen(q)))] : []));
  $('#knoppen').replaceChildren(
    h('div.rij', knop('Speel de vraag', 'spatie', doe.vraag, { klas: 'hoofd' }), q.game === 'zingdoor' && knop('Laatste 4 seconden', 'E', doe.eind), knop('Onthulling', 'O', doe.onthul), knop('Reserve', 'R', doe.reserve, { uit: !q.reveal?.track }), knop('Stop', 'S', stil)),
    h('p.melding', { role: 'status' }, seintje),
    h('div.rij', knop('Goed', 'G', () => doe.oordeel(true), { klas: 'goed', aan: o?.ok === true }), knop('Niet goed', 'F', () => doe.oordeel(false), { klas: 'fout', aan: o?.ok === false }), knop('Vorige', '←', () => doe.ga(-1)), knop('Volgende', '→', () => doe.ga(1))),
    h('label', 'Wat klopt er niet?', h('textarea', { id: 'notitie', rows: 2, value: o?.tekst ?? '', oninput: e => bewaar(q, { tekst: e.target.value }) })));
}
function verslag() {
  const regel = q => { const o = oordeel(q); return '- ' + noem(q, vragen().indexOf(q)) + (o?.tekst?.trim() ? ': ' + o.tekst.trim() : ''); }, deel = (kop, f) => { const l = vragen().filter(f); return l.length ? [kop + ' (' + l.length + ')', ...l.map(regel), ''] : []; };
  return ['Nagekeken: ' + cfg.names[pak] + ' (' + pak + ')', '', ...deel('Niet goed', q => oordeel(q)?.ok === false), ...deel('Goed, met opmerking', q => oordeel(q)?.ok && oordeel(q).tekst?.trim()), ...deel('Nog niet nagekeken', FILTER.open), 'Goed: ' + vragen().filter(q => oordeel(q)?.ok).length + ' van ' + vragen().length].join('\n');
}

$('#pakket').append(...ids.map(id => h('option', { value: id }, cfg.names[id])));
$('#pakket').onchange = e => { stil(); pak = e.target.value; kies(0); };
$('#filter').onchange = () => { const l = zichtbaar(); if (l.length && !l.some(([, n]) => n === i)) kies(l[0][1]); else teken(); };
$('#verslag').onclick = async () => { try { await navigator.clipboard.writeText(verslag()); $('#gekopieerd').textContent = 'Gekopieerd. Plak het waar je wilt.'; } catch { $('#gekopieerd').textContent = 'Kopiëren lukt niet in deze browser.'; } };
const TOETS = { ' ': doe.vraag, e: () => vragen()[i].game === 'zingdoor' && doe.eind(), o: doe.onthul, r: () => vragen()[i].reveal?.track && doe.reserve(), s: stil, g: () => doe.oordeel(true), f: () => doe.oordeel(false), arrowleft: () => doe.ga(-1), arrowright: () => doe.ga(1) };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest('textarea,select') || (e.key === ' ' && e.target.closest('button'))) return;
  const f = TOETS[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); }
});
const [p, v] = decodeURIComponent(location.hash.slice(1)).split('/');
pak = ids.includes(p) ? p : ids[0]; $('#pakket').value = pak;
kies(vragen()[v - 1] ? v - 1 : 0);
