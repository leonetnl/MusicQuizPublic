import { h, svg, $, $$, LETTERS, HUE } from '/shared/dom.js';
import { plaat, lp } from '/shared/avatars.js';
import { connect } from '/shared/net.js';
import { ctx, sfx, loop, Deck, load, level } from '/shared/sfx.js';
import { theme, centre, leen, DECENNIA } from './bg.js';
import * as tube from './tube.js';
import { icon } from './icons.js';
import { Jukebox } from './jukebox.js';
import { volledigScherm } from './scherm.js';

gsap.registerPlugin(Flip, CustomEase);
CustomEase.create('klap', 'M0,0 C0.1,0.9 0.2,1.12 0.4,1.04 0.6,0.98 0.8,1 1,1');
const E = { stage: $('#stage'), scene: $('#scene'), deck: $('#deck'), rail: $('#rail'), over: $('#over'), wipe: $('#wipe') };
let MX = 0, MY = 0; // zoveel steekt het scherm links en rechts, en boven en onder, buiten het 16:9-toneel uit
const fit = () => {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080), c = $('#confetti'); E.stage.style.transform = 'scale(' + k + ') translate(-50%,-50%)';
  MX = Math.max(0, Math.ceil((innerWidth / k - 1920) / 2)); MY = Math.max(0, Math.ceil((innerHeight / k - 1080) / 2));
  E.stage.style.setProperty('--mx', MX + 'px'); E.stage.style.setProperty('--my', MY + 'px');
  c.width = 1920 + 2 * MX; c.height = 1080 + 2 * MY; c.getContext('2d').translate(MX, MY);
};
addEventListener('resize', fit); fit();

let net, info = {}, S = null, scene = null, sceneKey = '', bed = null, bedBefore = null, before = null, railEls = new Map();
const audio = new Deck(), juke = new Jukebox('juke'); // de vraag
const audio2 = new Deck(), juke2 = new Jukebox('juke2'); // pauze, stand en code, zodat de vraag blijft staan waar hij was
const playBed = kind => { if (bed?.kind === kind) return; bed?.stop(); bed = kind ? { kind, stop: loop(kind) } : null; };
/** Tijdens een pauze, stand of code speelt alleen dat nummer; het deuntje wacht tot het scherm weg is. */
const setBed = kind => { if (S?.screen && S.screen !== 'stil') bedBefore = kind; else playBed(kind); };
const P = id => S.players.find(p => p.id === id);
const sorted = s => s.ranking.map(r => ({ ...r, ...s.players.find(p => p.id === r.id) }));

// ---- letters die inslaan en daarna als een geluidsmeter breder worden met de muziek
function letters(text) { return text.split(' ').map(w => h('span', [...w].map(c => h('i', c)))); }
function slam(els, o = {}) { return gsap.fromTo(els, { scale: 3.2, autoAlpha: 0, rotation: () => gsap.utils.random(-28, 28) }, { scale: 1, autoAlpha: 1, rotation: () => gsap.utils.random(-3, 3), duration: .3, ease: 'power4.in', stagger: .045, ...o }); }
let meters = [], hoog = 0;
/** Elke letter rekt uit met het echte geluid; van links naar rechts loopt er een golf door het woord. Met scaleX en x, niet met de letterbreedte zelf: die verspringt per hele pixel. */
const meter = (els, laag = 84, top = 128, midden = false) => {
  const basis = parseFloat(getComputedStyle(els[0]).fontStretch) || 100, regels = new Map();
  els.forEach((el, i) => { const r = regels.get(el.parentNode) ?? regels.set(el.parentNode, []).get(el.parentNode); r.push({ el, i, w: el.offsetWidth, laag: laag / basis, top: top / basis, x: gsap.quickSetter(el, 'x', 'px'), s: gsap.quickSetter(el, 'scaleX') }); });
  for (const r of regels.values()) meters.push({ r, midden });
};
gsap.ticker.add(t => {
  if (!meters.length || over.stil) return; hoog += (Math.min(1, level() * 1.9) - hoog) * .3; meters = meters.filter(m => m.r[0].el.isConnected);
  for (const { r, midden } of meters) {
    let x = 0; for (const m of r) { m.nu = m.laag + (m.top - m.laag) * Math.max(0, Math.min(1, .18 + hoog * (.55 + .45 * Math.sin(t * 5 - m.i * .8)) + .10 * Math.sin(t * 1.7 - m.i * .5))); if (midden) x -= m.w * (m.nu - 1) / 2; }
    for (const m of r) { const d = m.w * (m.nu - 1); m.x(x + d / 2); m.s(m.nu); x += d; }
  }
});
const past = (el, max, breed) => { el.style.fontSize = Math.min(max, breed / Math.max(4, el.textContent.length)) + 'px'; return el; };
function words(el, text) {
  el.replaceChildren(...text.split(' ').flatMap(w => [h('span', { style: { display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: '.12em', marginBottom: '-.12em' } }, h('span', { style: { display: 'inline-block' } }, w)), ' ']));
  gsap.from($$('span>span', el), { yPercent: 110, duration: .6, ease: 'power4.out', stagger: .045 });
}
/** De wissel van de show: een reuzenplaat rolt over het beeld; als hij alles bedekt, verandert de scène. */
function wipe(swap) {
  sfx.whoosh();
  const rec = lp(); E.wipe.replaceChildren(rec);
  gsap.timeline().fromTo(rec, { x: -2700, rotation: -190 }, { x: 0, rotation: 0, duration: .62, ease: 'power3.in' }).add(swap).to(rec, { x: 2700, rotation: 190, duration: .62, ease: 'power3.out' }, '+=.1').add(() => rec.remove());
}

// ---- confetti: kleine plaatjes en snippers
const cf = $('#confetti').getContext('2d'); let bits = [];
function confetti(n = 220) {
  const css = getComputedStyle(document.body), col = ['--a', '--b', '--c', '--d', '--acc'].map(v => css.getPropertyValue(v)).concat('#fff');
  for (let i = 0; i < n; i++) bits.push({ x: Math.random() < .5 ? -20 - MX : 1940 + MX, y: 900 + Math.random() * 200, vx: 0, vy: -16 - Math.random() * 20, r: Math.random() * 6, vr: Math.random() * .3 - .15, c: col[i % 6], s: 10 + Math.random() * 16, disc: i % 4 === 0 });
  bits.forEach(b => { if (!b.vx) b.vx = (b.x < 0 ? 1 : -1) * (5 + Math.random() * 20); });
}
gsap.ticker.add(() => {
  if (!bits.length) return; const dt = Math.min(3, gsap.ticker.deltaRatio(120)), rem = .985 ** dt, wis = () => cf.clearRect(-MX, -MY, 1920 + 2 * MX, 1080 + 2 * MY); wis();
  bits = bits.filter(b => b.y < 1140 + MY);
  for (const b of bits) {
    b.vy += .42 * dt; b.vx *= rem; b.vy *= rem; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
    cf.save(); cf.translate(b.x, b.y); cf.rotate(b.r); cf.scale(1, Math.cos(b.r * 3));
    if (b.disc) { cf.fillStyle = '#0b0a0d'; cf.beginPath(); cf.arc(0, 0, b.s, 0, 7); cf.fill(); cf.fillStyle = b.c; cf.beginPath(); cf.arc(0, 0, b.s * .42, 0, 7); cf.fill(); }
    else { cf.fillStyle = b.c; cf.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); }
    cf.restore();
  }
  if (!bits.length) wis();
});

// ---- draaitafel = klok
const D = { rec: h('div.plaat', h('div.draai', h('div.groef'), h('div.label')), h('div.glans')), num: h('div.cijfer'), arm: h('div.arm', svg('<svg viewBox="0 0 180 640" width="180" height="640"><circle cx="90" cy="90" r="58" fill="#fff"/><circle cx="90" cy="90" r="34" fill="#0b0a0d"/><rect x="70" y="6" width="40" height="46" rx="8" fill="#0b0a0d"/><path d="M90 90v390" stroke="#fff" stroke-width="16" stroke-linecap="round"/><path d="M64 462h52l-8 88H72z" fill="#fff"/><path d="M78 550h24v18H78z" fill="#ff4655"/></svg>')) };
E.deck.append(D.rec, D.num, D.arm);
const ARM = { rust: 0, buiten: 13.6, binnen: 37.2 };
let clock = null;
// De plaat draait op zijn eigen teller. Niet met timeScale op een eindeloze tween: afgeremd tot bijna 0 krijgt die een starttijd ver in het verleden, en dan zet GSAP de klok van álle bewegingen miljarden seconden vooruit. Zo'n groot getal kent alleen nog stappen van seconden en alles schokt.
const rol = { v: 0, hoek: 0 }, draai = gsap.quickSetter($('.draai', D.rec), 'rotation', 'deg');
gsap.ticker.add((t, dt) => { if (!rol.v || over.stil) return; rol.hoek = (rol.hoek + rol.v * Math.min(dt, 100) * .2) % 360; draai(rol.hoek); });
const spin = speed => gsap.to(rol, { v: speed, duration: .6, overwrite: true });
const deckAt = (x, y, k, now) => gsap.to(E.deck, { x, y, scale: k, autoAlpha: 1, duration: now ? 0 : .8, ease: 'power3.inOut' });
const deckOff = () => gsap.to(E.deck, { autoAlpha: 0, scale: .2, duration: .35, ease: 'power2.in', overwrite: true });
function runClock(left, total) {
  clock?.kill(); let last = 99; const o = { t: left };
  armNaar(ARM.binnen - (ARM.binnen - ARM.buiten) * left / total, .35, 'power2.out');
  clock = gsap.to(o, { t: 0, duration: left / 1000, ease: 'none', onUpdate() {
    if (clock?.time() > .36) gsap.set(D.arm, { rotation: ARM.binnen - (ARM.binnen - ARM.buiten) * o.t / total });
    const n = Math.ceil(o.t / 1000);
    if (n !== last) { last = n; if (n <= 5 && n > 0) { D.num.textContent = n; sfx.tick(); gsap.fromTo(D.num, { scale: 1.5 }, { scale: 1, duration: .5, ease: 'elastic.out(1,.5)' }); } }
  } });
}
const stopClock = () => { clock?.kill(); clock = null; };
const armNaar = (rotation, duration = .6, ease = 'power2.inOut') => gsap.to(D.arm, { rotation, duration, ease, overwrite: true });
const restArm = () => armNaar(ARM.rust);
/** Hoor je nu muziek? Een nummer, een clip of het deuntje van de show. */
const klinkt = () => !!(audio.src && !audio.held && !audio.still) || !!(juke.on && !juke.held && juke.p?.getPlayerState?.() === 1) || tube.speelt() || !!bed;

$('#curtain').append(lp('aan'));

// ---- spelers onderin
function rail(s) {
  const hide = ['opener', 'bumper', 'scores', 'podium'].includes(s.phase);
  gsap.to(E.rail, { yPercent: hide ? 160 : 0, y: hide ? MY : 0, duration: .5, ease: 'power3.inOut', overwrite: true });
  E.rail.classList.toggle('many', s.players.length > 12);
  for (const [id, el] of railEls) if (!s.players.some(p => p.id === id)) { el.remove(); railEls.delete(id); }
  for (const p of s.players) {
    let el = railEls.get(p.id);
    if (!el) { el = h('div.pl', h('div.pt'), plaat(p.avatar), h('div.nm', p.name)); railEls.set(p.id, el); E.rail.append(el); gsap.from(el, { y: -900, rotation: -200, duration: 1.1, ease: 'bounce.out' }); }
    else if (el.kop !== p.avatar) $('.plaat', el).replaceWith(plaat(p.avatar)); // in de wachtkamer van kop gewisseld
    el.kop = p.avatar;
    el.classList.toggle('done', p.done && ['lobby', 'open', 'stake', 'locked'].includes(s.phase)); el.classList.toggle('off', !p.online); el.classList.toggle('out', p.out);
    $('.plaat', el).classList.toggle('aan', p.done && ['lobby', 'open', 'stake'].includes(s.phase));
    const pt = $('.pt', el); pt.textContent = p.score; pt.hidden = s.phase === 'lobby';
  }
}
function pops(results) {
  for (const [id, r] of Object.entries(results ?? {})) {
    const el = railEls.get(id); if (!el || !r.points) continue;
    $('.plus', el)?.remove(); const t = h('div.plus', (r.points > 0 ? '+' : '−') + Math.abs(r.points)); el.append(t);
    gsap.timeline({ onComplete: () => t.remove() }).from(t, { y: 80, scale: 0, duration: .6, ease: 'back.out(2.4)', delay: Math.random() * .3 }).to(t, { y: -40, autoAlpha: 0, duration: .4 }, '+=2');
  }
}

/** Met wifi in .env: eerst op het netwerk (eigen QR-code), dan pas meedoen. De twee wachtwoorden heten verschillend, zodat niemand ze omwisselt. */
const stappen = () => h('div.stappen' + (Math.max(info.wifi.name.length, info.wifi.password.length) > 16 ? '.lang' : ''), h('div.wifiqr', svg(info.wifi.qr)), h('div',
  h('p', h('strong', '1. Wifi'), ' Scan de code hiernaast'), h('p', 'Netwerk: ', h('b', info.wifi.name)), h('p', info.wifi.password ? ['Wachtwoord wifi: ', h('b', info.wifi.password)] : 'Geen wachtwoord nodig'),
  h('p.twee', h('strong', '2. Meedoen'), ' Scan de plaat'), h('p', 'Of ga naar ', h('b', info.url)), h('p', 'Wachtwoord quiz: ', h('b', info.password))));

// ---- scènes
const scenes = {
  lobby(root) {
    before = null;
    const t = S.title.split(' ');
    const lines = [t.slice(0, 1), t.slice(1, 3), t.slice(3)].map(x => x.join(' ')).filter(Boolean);
    const h1 = h('h1.big', lines.map(l => h('span', [...l].map(c => c === ' ' ? ' ' : h('i', { style: { display: 'inline-block', fontStyle: 'normal' } }, c)))));
    const rec = h('div.plaat.aan', h('div.draai', h('div.groef')), h('div.glans'), h('div.label'), h('div.qrc', svg(info.qr))), klaar = h('div.klaar', { hidden: true });
    root.append(h('div.lob' + (info.wifi ? '.metwifi' : ''), h1, info.wifi ? h('div.onder', klaar, stappen()) : [klaar, h('div.hoe', 'Scan de plaat, of ga naar ', h('b', info.url), h('br'), 'Wachtwoord: ', h('b', info.password))], rec));
    slam($$('i', h1)); gsap.from(rec, { x: 1100, rotation: 240, duration: 1.4, ease: 'power3.out' });
    // rustig op en neer deinen: dit scherm staat lang aan, dus niet mee met de muziek
    let deinen; const straks = gsap.delayedCall(1.4, () => { deinen = gsap.to($$('i', h1), { y: -7, rotation: 0, duration: 3.2, ease: 'sine.inOut', stagger: { each: .16, repeat: -1, yoyo: true } }); });
    theme('nu', 'rood', .5); setBed('lobby'); centre(.773, .588);
    // zonder quizmaster: wie is er klaar, en het aftellen als dat iedereen is
    let tot = 0, tik;
    const tekst = () => { klaar.textContent = tot ? 'We beginnen over ' + Math.max(1, Math.ceil((tot - performance.now()) / 1000)) : S.players.length ? 'Tik op ‘Ik ben klaar’: ' + S.klaar.n + ' van ' + S.klaar.van : 'We beginnen als iedereen klaar is'; };
    const update = () => { klaar.hidden = !S.auto; clearInterval(tik); if (!S.auto) return; tot = S.dueMs === undefined ? 0 : performance.now() + S.dueMs; if (tot && !S.screen) tik = setInterval(tekst, 200); tekst(); };
    return { update, leave() { clearInterval(tik); straks.kill(); deinen?.kill(); } };
  },
  opener(root) {
    setBed(null); centre(.5, .5);
    const box = h('div.line'); root.append(box); const tl = gsap.timeline();
    const beat = 60 / 126 * 2, pals = ['rood', 'blauw', 'roze', 'geel', 'groen'];
    S.title.split(' ').forEach((w, i) => tl.add(() => {
      theme('nu', pals[i % 5], 1); sfx.slam(i);
      const el = h('div.big', { style: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: '430px', whiteSpace: 'nowrap' } }, h('span', w)); box.replaceChildren(el);
      gsap.fromTo(el.firstChild, { scale: 3.4, rotation: i % 2 ? 9 : -9 }, { scale: w.length > 4 ? .95 : 1.1, rotation: i % 2 ? -3 : 3, duration: .28, ease: 'power4.in' }); gsap.fromTo(E.scene, { x: -14, y: 10 }, { x: 0, y: 0, duration: .45, delay: .28, ease: 'elastic.out(1,.2)', clearProps: 'transform' });
    }, i * beat * .75));
    const t0 = S.title.split(' ').length * beat * .75 + .2, step = Math.max(.75, Math.min(1.7, 16 / Math.max(1, S.players.length)));
    tl.add(() => setBed('lobby'), t0);
    S.players.forEach((p, i) => tl.add(() => {
      theme('nu', pals[i % 5], 1); sfx.scratch(); centre(.276, .537);
      const rec = plaat(p.avatar), nm = past(h('h2.big', p.name), 170, 1080); box.replaceChildren(rec, nm);
      gsap.from(rec, { x: -1100, rotation: -300, duration: .6, ease: 'power3.out' }); gsap.from(nm, { x: 1100, skewX: -30, duration: .5, ease: 'power4.out' });
      gsap.to(rec, { rotation: 8, duration: step, ease: 'none', delay: .6 });
    }, t0 + i * step));
    const slot = t0 + S.players.length * step + .2;
    tl.add(() => setBed(null), slot - .45); // eerst stil, dan pas de titeltune: nooit twee muziekjes door elkaar
    tl.add(() => setBed('lobby'), slot + 4.4);
    tl.add(() => {
      theme('nu', 'rood', 1); sfx.bumper(); centre(.5, .5);
      const h1 = h('h2.big', { style: { position: 'absolute', inset: '0', left: 0, top: 0, width: '1920px', display: 'grid', alignContent: 'center', textAlign: 'center', fontSize: '215px' } }, letters(S.title));
      $$('i', h1).forEach(x => { x.style.display = 'inline-block'; x.style.fontStyle = 'normal'; });
      box.replaceChildren(h1); slam($$('i', h1)); gsap.delayedCall(1, () => meter($$('i', h1), 84, 118, true)); confetti();
    }, slot);
    return { leave: () => tl.kill() };
  },
  bumper(root) {
    setBed(null); sfx.bumper(); theme('nu', S.round.palette, 1); centre(.849, .5); const { kop, titel, uitleg } = S.bumper, n = titel.split(' ');
    const rec = lp(), h2 = h('h2.big', letters(titel)), p = h('p', uitleg), ronde = h('div.ronde', kop);
    const long = Math.max(...n.map(w => w.length)); h2.style.fontSize = Math.min(240, 1780 / long, 560 / n.length) + 'px';
    root.append(h('div.bump', rec, ronde, h2, p)); p.style.top = 210 + n.length * parseFloat(h2.style.fontSize) + 'px';
    gsap.timeline().from(rec, { x: 1300, rotation: 420, duration: 1.1, ease: 'power3.out' }, 0).add(slam($$('i', h2)), .25)
      .from(ronde, { x: -900, duration: .5, ease: 'power4.out' }, .15).from(p, { x: -1500, duration: .5, ease: 'power4.out' }, 1.1)
      .add(() => h2.isConnected && meter($$('i', h2), 84, 122), 60 / 126 * 4);
    gsap.to(rec, { rotation: '+=360', duration: 9, ease: 'none', repeat: -1, delay: 1.1 });
  },
  stake(root) {
    theme('nu', S.round.palette, .72); setBed('denk'); centre(.5, .55);
    const d = [1, 3, 5].map((n, i) => h('div.plaat.aan', h('div.draai', h('div.groef')), h('div.glans'), h('div.label', { style: { background: ['var(--c)', 'var(--a)', 'var(--b)'][i] } }, n)));
    const h2 = h('h2.big'); root.append(h('div.inz', h2, h('p', 'Hoe zeker ben je van je zaak? Kies je inzet op je telefoon.'), h('div.drie', d)));
    words(h2, S.q.stake); gsap.from(d, { y: 700, rotation: 200, duration: .9, stagger: .12, ease: 'back.out(1.2)' });
  },
  question: questionScene,
  scores(root) {
    theme(lootTijd(), S.round.palette, .42); centre(.95, 1); sfx.score(); root.append(standView(S, before ?? {})); before = scoresOf(S); // telt op vanaf de vorige stand
    let left = false; songBelow(S.reveal, () => left);
    return { leave() { left = true; audio.stop(); tube.stop(); juke.stop(); } };
  },
  podium(root) {
    theme('nu', 'geel', .9); setBed(null); centre(.5, 1.05);
    const top = sorted(S).slice(0, 3), box = h('div.pod', h('h2.big', 'En de winnaar is')); root.append(box);
    const X = [745, 275, 1215], H = [620, 500, 410], tl = gsap.timeline(); sfx.roll(5.2);
    [2, 1, 0].forEach((i, n) => {
      const p = top[i]; if (!p) return;
      const z = h('div.zuil.big', { style: { left: X[i] + 'px', height: H[i] + MY + 'px' } }, plaat(p.avatar), String(p.rank), h('div.nm', p.name), h('div.pt', p.score + (p.score === 1 ? ' punt' : ' punten'))); box.append(z);
      tl.from(z, { y: 1200, duration: i ? .9 : 1.1, ease: 'back.out(1.1)' }, i ? .6 + n * 1.7 : 5.2);
      if (!i) tl.add(() => { sfx.good(); confetti(420); $('.plaat', z).classList.add('aan', 'goud'); words($('h2', box), p.name + (top.filter(q => q.rank === 1).length > 1 ? ' en co. winnen!' : ' wint!')); }, 5.5).add(() => { const t = h('p', 'Winnaar, maak een screenshot van je telefoon!'); box.append(t); gsap.from(t, { y: -240, duration: .7, ease: 'back.out(1.4)' }); }, 7).add(() => setBed('lobby'), 7.5);
    });
    const party = setInterval(() => confetti(90), 4500); return { leave: () => { clearInterval(party); tl.kill(); } };
  },
};
const scoresOf = s => Object.fromEntries(s.players.map(p => [p.id, p.score]));

/** De stand staat telkens in een willekeurig decennium, nooit twee keer achter elkaar hetzelfde. */
let standTijd = '';
const lootTijd = () => standTijd = gsap.utils.random(DECENNIA.filter(d => d !== standTijd));
function standView(s, old = {}) {
  const list = sorted(s), two = list.length > 7, H = 104, max = Math.max(1, ...list.map(p => p.score));
  const pos = i => two ? { x: i < Math.ceil(list.length / 2) ? 0 : 890, y: (i % Math.ceil(list.length / 2)) * Math.min(H, 780 / Math.ceil(list.length / 2)) } : { x: 0, y: i * H }, na = Math.min(.06, .5 / list.length); // iedereen is binnen voordat het wisselen begint
  const was = [...list].sort((a, b) => (a.prevRank ?? 99) - (b.prevRank ?? 99));
  const box = h('div.rijen' + (two ? '.twee' : ''));
  list.forEach((p, i) => {
    const n = h('b', String(old[p.id] ?? 0)), bar = h('div.staaf.vlak', p.name, n), row = h('div.rij' + (p.rank === 1 ? '.een' : ''), h('div.rk', p.rank), plaat(p.avatar), bar); box.append(row);
    const a = pos(was.indexOf(p)), b = pos(i), o = { v: old[p.id] ?? 0 };
    gsap.fromTo(row, { x: a.x - 1500, y: a.y }, { x: a.x, duration: .7, delay: was.indexOf(p) * na, ease: 'power3.out' });
    gsap.to(row, { ...b, duration: .9, delay: 1.3, ease: 'back.inOut(1.2)' }); gsap.to($('.plaat', row), { rotation: 360, duration: .9, delay: 1.3, ease: 'power2.inOut' });
    gsap.to(bar, { width: 380 + Math.max(0, p.score) / max * (two ? 180 : 1080), duration: .9, delay: 1.1, ease: 'power3.inOut' });
    gsap.to(o, { v: p.score, duration: .8, delay: 1.1, onUpdate: () => { const v = String(Math.round(o.v)); if (n.textContent !== v) n.textContent = v; } });
  });
  return h('div.stand', h('h2.big', 'De stand'), box);
}

/** Onder de stand speelt het nummer van de vraag zachtjes door; was er geen nummer, dan het deuntje van de show. */
async function songBelow(m, gone) {
  audio.volume(.38);
  if (audio.src) return setBed(null); // het fragment van de onthulling draait al
  if (!m?.yt && !m?.track && !m?.song) return setBed('lobby');
  setBed(null);
  if (m.song && juke.on === m.song) return juke.volume(40, .8);
  const fragment = async () => {
    if (gone()) return;
    try { if (!info.tracks[m.track]) throw new Error('geen fragment'); await audio.single(info.tracks[m.track].url); }
    catch (e) { console.warn('Nummer onder de stand laadt niet', e); if (!gone()) setBed('lobby'); }
  };
  if (m.song) return juke.play(m.song, { at: m.at, vol: 40, lost: fragment });
  if (!m.yt || await tube.below(m, fragment) === false) fragment();
}

function questionScene(root) {
  const q = S.q, media = S.media ?? {}, isTube = !!media.yt; let gone = false, track = -1, phase = '', run = S.mediaRun, cards = 0, coverTl = null, shownPicks = '';
  let tijd = S.era; theme(tijd, S.round.palette, .4); setBed(null); before ??= scoresOf(S);
  const right = h('div.qr', h('h2.prompt.big')), opts = h('div.opts'); right.append(opts); root.append(right);
  words($('.prompt', right), q.prompt); D.num.textContent = S.qi + 1; D.num.classList.toggle('smal', S.qi > 8); stopClock(); restArm();
  const layout = { cover: [860, 600, .34], memory: [1400, 560, .34] }[q.type] ?? (isTube ? [910, 600, .34] : [200, 80, 1]);
  deckAt(...layout); centre(.302, .574); spin(.25);
  if (isTube) tube.show(true);
  const extra = {
    typed: ['Typ de artiest en de titel. Elk goed antwoord is 2 punten waard.'], buzzer: [S.auto ? 'Wie het eerst drukt, typt de artiest én de titel. Allebei goed is 4 punten, anders kost het er 1.' : 'Wie het eerst drukt, mag het zeggen. Goed is 4 punten, fout kost er 1.'],
    year: ['Draai aan de plaat op je telefoon.'], memory: ['Goed is 4 punten. Neem de tijd, je hebt één kans.'],
  }[q.type];
  if (extra) right.append(h('p.tip', extra));

  let hoes, img;
  if (q.type === 'cover') {
    const cv = h('canvas', { width: 640, height: 640 }), rec = lp(); hoes = h('div.hoes', rec, cv); root.append(hoes);
    gsap.from(hoes, { x: -900, rotation: -20, duration: .8, ease: 'back.out(1.2)' }); img = new Image(); img.src = info.tracks[media.art]?.art ?? '';
  }
  const pixels = n => { if (!img?.complete || !img.naturalWidth) return; const cv = $('canvas', hoes), c = cv.getContext('2d'); if (n >= 640) { c.imageSmoothingEnabled = true; return c.drawImage(img, 0, 0, 640, 640); }
    const s = document.createElement('canvas'); s.width = s.height = n; s.getContext('2d').drawImage(img, 0, 0, n, n); c.imageSmoothingEnabled = false; c.drawImage(s, 0, 0, 640, 640); };
  let kaarten;
  if (q.type === 'memory') {
    kaarten = [0, 1, 2, 3].map(i => h('div.kaart', h('div.rug', h('div.plaat', h('div.groef'), h('div.label', i + 1), h('div.glans'))), h('div.voor')));
    root.append(h('div.kaarten', kaarten)); gsap.from(kaarten, { y: -900, rotation: () => gsap.utils.random(-40, 40), duration: .8, stagger: .1, ease: 'back.out(1.1)' });
  }

  async function start(m) {
    audio.volume(.95);
    if (m.yt) { // lukt de clip niet, dan redt het geluidsfragment de vraag
      const ok = await tube.play(m, () => { if (!gone && m.track) audio.single(info.tracks[m.track]?.url).catch(() => {}); }); if (ok !== false || !m.track || gone) return ok;
    }
    const url = id => info.tracks[id]?.url;
    try {
      if (m.song) { sfx.needle(); juke.play(m.song, { at: m.at, lost: () => audio.single(url(m.track)).catch(() => {}) }); return true; }
      if (m.track) { sfx.needle(); await audio.single(url(m.track), m); return true; }
      if (m.tracks) { // ontbreekt er een fragment, dan houden de andere hun eigen nummer
        const l = m.tracks.map((id, i) => ({ u: url(id), i })).filter(x => x.u); sfx.needle(); await audio.medley(l.map(x => x.u), m.each, n => { track = l[n].i; pip(); }); return true;
      }
    } catch (e) { console.warn('Fragment laadt niet', e); }
    if (m.bed || m.art) setBed('denk');
    return true;
  }
  /** Welke plaat klinkt er nu? Bij op volgorde licht de titel zelf op. */
  const pip = () => { $$('.pips i', root).forEach((e, n) => e.classList.toggle('nu', n === track)); if (q.type === 'order' && phase === 'open') $$('.opt', opts).forEach((e, n) => e.classList.toggle('klinkt', n === track)); };
  const hush = () => { audio.stop(); tube.stop(); juke.stop(); setBed(null); };

  function showOptions() {
    if (opts.children.length) return;
    if (q.options) opts.append(...q.options.map((o, i) => h('div.opt.vlak', { style: { '--h': HUE[i] } }, h('div.bol', LETTERS[i]), h('span', o))));
    if (S.q.items) opts.append(...S.q.items.map(it => h('div.opt.vlak', { style: { '--h': 'var(--acc)' }, 'data-i': it.i }, h('div.bol'), h('span', it.label, h('small', it.sub))))), pip();
    if (q.type === 'year') opts.append(h('div.pips', media.tracks.map((_, i) => h('i', i + 1)))), pip();
    if (opts.children.length) gsap.from(opts.children, { x: 760, duration: .6, ease: 'back.out(1.25)', stagger: .08 });
  }

  function flipCards() {
    const list = S.q.cards ?? []; list.forEach((c, i) => {
      if (!c || i < cards) return; cards = i + 1;
      $('.voor', kaarten[i]).replaceChildren(icon(c.icon), h('span', c.text)); sfx.flip();
      gsap.to(kaarten[i], { rotationY: 180, duration: .8, ease: 'back.inOut(1.5)' });
    });
  }

  const onthuld = () => ['reveal', 'weetje'].includes(phase);
  /** Zonder quizmaster vertelt de tv het verhaal bij de plaat; het fragment speelt door. */
  function weetje() {
    const oud = [...right.children], b = h('div.weetje', h('b.big', 'Weetje'), h('p', S.q.story)); b.style.visibility = 'hidden';
    gsap.to(oud, { x: 760, duration: .4, stagger: .05, ease: 'power3.in', onComplete: () => { if (gone) return; right.replaceChildren(b); b.style.visibility = ''; gsap.from(b, { x: 760, duration: .7, ease: 'back.out(1.1)' }); sfx.flip(); } });
  }
  function reveal() {
    hush(); stopClock(); restArm(); naald = false; D.num.textContent = '';
    const res = S.results ?? {}, good = Object.values(res).some(r => r.ok); setTimeout(() => good ? sfx.good() : sfx.wrong(), 250);
    pops(res); if (good) confetti(120);
    $('.tip', right)?.remove(); $$('.klinkt', opts).forEach(e => e.classList.remove('klinkt'));
    if (q.options) {
      $$('.opt', opts).forEach((el, i) => i === S.q.answer ? (el.classList.add('goed'), gsap.to(el, { scale: 1.07, x: -30, duration: .6, ease: 'elastic.out(1.1,.5)' })) : (el.classList.add('af'), gsap.to(el, { x: 40, scale: .9, duration: .5, ease: 'power3.out' })));
    }
    if (S.q.solution) {
      const st = Flip.getState($$('.opt', opts));
      S.q.solution.forEach(x => { const el = $('.opt[data-i="' + x.i + '"]', opts); if (el) { opts.append(el); el.classList.add('era-' + x.era); el.append(h('span.jr', x.year)); $('.bol', el).textContent = x.i + 1; } });
      Flip.from(st, { duration: .9, ease: 'back.inOut(1.3)', stagger: .07 }); gsap.from($$('.jr', opts), { scale: 0, delay: .9, stagger: .12, ease: 'back.out(2)' });
    }
    if (q.type === 'year') yearLine();
    const ban = h('div.uitslag', h('span', S.q.answerText), S.q.jaar && h('b.jaar.vlak.acc.big', S.q.jaar)); if (S.q.jaar) gsap.from($('.jaar', ban), { scale: 4, rotation: 30, autoAlpha: 0, duration: .35, ease: 'power4.in', delay: .8 });
    if (q.type !== 'order') { root.append(ban); gsap.from(ban.firstChild, { clipPath: 'inset(0 100% 0 0)', x: -60, duration: .7, ease: 'power4.inOut', delay: .15 }); }
    const m = S.reveal;
    if (q.type === 'cover') { coverTl?.kill(); pixels(640); if (!img.complete) img.onload = () => pixels(640); /* tv net herladen: de hoes is er nog niet */ gsap.to(hoes, { x: -170, duration: .8, ease: 'power3.inOut' }); gsap.to($('.plaat', hoes), { x: 346, duration: 1, delay: .4, ease: 'power3.out' }); $('.plaat', hoes).classList.add('aan'); deckOff(); start(m); }
    else if (m?.yt) { deckOff(); gsap.delayedCall(kaarten ? 2.2 : .3, () => { if (onthuld() && !gone) { if (kaarten) gsap.to(kaarten, { scale: 0, duration: .35, stagger: .05 }); tube.show(true); start(m); } }); }
    else if (m) { // een grote plaat blijft liggen, een kleine komt naar het midden: de achtergrond draait om dat punt
      const midden = () => { if (!onthuld() || gone) return; if (kaarten) gsap.to(kaarten, { scale: 0, duration: .35, stagger: .05 }); if (isTube) tube.show(false); deckAt(200, 80, 1); spin(1); };
      if (kaarten) { deckOff(); gsap.delayedCall(2.2, midden); } else if (isTube) midden(); else spin(1);
      start(m);
    }
  }
  function yearLine() {
    opts.replaceChildren(); const g = Object.entries(S.given ?? {}), all = [S.q.answer, ...g.map(x => x[1])], lo = Math.min(...all) - 3, hi = Math.max(...all) + 3, x = v => (v - lo) / (hi - lo) * 100 + '%';
    const spots = [], line = h('div.lijn', h('div.as')); opts.append(line);
    g.sort((a, b) => a[1] - b[1]).forEach(([id, v], i) => { if (!P(id)) return; const px = (v - lo) / (hi - lo) * 620; let n = 0; while (spots.some(s => s.n === n && Math.abs(s.px - px) < 84)) n++; spots.push({ n, px }); const e = h('div.v', { style: { left: x(v), marginBottom: n * 108 + 'px' } }, h('b', v), plaat(P(id).avatar)); line.append(e); gsap.from(e, { y: -600, duration: .9, ease: 'bounce.out', delay: i * .12 }); });
    const f = h('div.goed', { style: { left: x(S.q.answer) } }, S.q.answer); line.append(f); gsap.from(f, { scale: 0, duration: .7, ease: 'elastic.out(1,.5)', delay: .5 + g.length * .12 });
  }
  /** Wie gaf wat? Hertekend als de quizmaster een antwoord alsnog goed- of afkeurt. */
  function picks() {
    const key = JSON.stringify([S.given, S.results]); if (key === shownPicks) return; const first = !shownPicks; shownPicks = key;
    const g = Object.entries(S.given ?? {}).filter(([id]) => P(id));
    if (q.options) { $$('.wie', opts).forEach(x => x.remove()); $$('.opt', opts).forEach((el, i) => { const w = h('div.wie', g.filter(x => x[1] === i).map(([id]) => plaat(P(id).avatar))); el.append(w); if (first && w.children.length) gsap.from(w.children, { scale: 0, duration: .5, stagger: .08, delay: .5, ease: 'back.out(2)' }); }); }
    if (q.type === 'typed' || q.type === 'memory') {
      $('.gaf', right)?.remove();
      const rows = g.slice(0, 7).map(([id, v]) => { const r = S.results?.[id]; return h('div', plaat(P(id).avatar), h('span' + (r?.ok ? '' : '.fout'), [v.artist, v.title].filter(Boolean).join(', ') || 'geen idee'), h('b', r?.points ? '+' + r.points : '0')); });
      right.append(h('div.gaf', rows)); if (first && rows.length) gsap.from(rows, { x: 700, duration: .5, stagger: .08, ease: 'power3.out' });
    }
  }

  const toeren = media.reverse ? -1.2 : media.rate ? .45 : 1;
  // Zolang er muziek klinkt, ligt de naald op de plaat en draait die. Tijdens het antwoorden is de arm de klok; na de onthulling schuift hij langzaam naar binnen.
  let naald = false, stilSinds = 0;
  const volg = setInterval(() => {
    if (gone || S.screen || clock || !['cue', 'reveal', 'weetje'].includes(phase)) { if (!onthuld()) naald = false; return; }
    if (klinkt()) {
      stilSinds = 0; if (naald) return; naald = true;
      spin(onthuld() ? 1 : toeren); armNaar(ARM.buiten).then(() => { if (naald && !gone && onthuld()) armNaar(ARM.binnen, 60, 'none'); });
    } else if (naald && (stilSinds ||= performance.now()) < performance.now() - 1000) { naald = false; restArm(); spin(.25); } // even laden telt niet als stilte
  }, 150);
  let klaar = false; // clip staat klaar; tijdens een pauze hoort de server dat niet, dus daarna nog eens zeggen
  const meld = () => { if (klaar && !S.screen && S.phase === 'cue') net.send({ t: 'media', qi: S.qi }); };
  const update = () => {
    const ph = S.phase, changed = ph !== phase, prev = phase; phase = ph;
    if (S.era !== tijd) { tijd = S.era; theme(tijd); sfx.scratch(); } // het decennium slaat om bij de onthulling
    if (S.mediaRun !== run) { run = S.mediaRun; const m = onthuld() ? S.reveal : media; audio.stop(); start(m); }
    if (changed) {
      if (ph === 'cue') start(media).then(() => { if (gone) return; klaar = true; meld(); });
      if (ph === 'lead') { spin(1); armNaar(ARM.buiten); }
      if (ph === 'open') {
        if (!prev) start(media); // tv halverwege herladen
        if (prev === 'buzzed') audio.resume(); else if (!media.yt && prev) sfx.needle();
        spin(toeren); showOptions();
        if (S.curtain) setBed('denk');
        if (q.type === 'cover' && !coverTl) { const o = { p: 0 }, steps = [3, 4, 6, 8, 11, 15, 20, 28, 40, 60, 90]; let last = -1; coverTl = gsap.to(o, { p: steps.length - .01, duration: q.seconds, ease: 'power1.in', onUpdate() { const n = Math.floor(o.p); if (n !== last && img.complete) { last = n; pixels(steps[n]); } } }); }
      }
      if (ph === 'buzzed') { audio.brake(); stopClock(); spin(0); }
      if (ph === 'locked') { hush(); stopClock(); spin(0); coverTl?.pause(); D.num.textContent = '!'; sfx.lock(); gsap.fromTo(E.scene, { x: -18 }, { x: 0, duration: .5, ease: 'elastic.out(1,.2)', clearProps: 'transform' }); }
      if (ph === 'reveal' || (ph === 'weetje' && !prev)) { showOptions(); reveal(); } // tv herladen tijdens het weetje: eerst nog het antwoord
      if (ph === 'weetje') weetje();
    }
    if (ph === 'open' && !S.screen && (changed || update.froze)) runClock(S.leftMs, q.seconds * 1000);
    if (update.froze && !S.screen) meld();
    update.froze = !!S.screen;
    if (kaarten) flipCards();
    if (ph === 'reveal') picks();
  };
  return { update, freeze(on) { if (on) { stopClock(); spin(0); coverTl?.pause(); } else { if (!['locked', 'buzzed'].includes(phase)) spin(onthuld() ? 1 : toeren); if (phase === 'open') coverTl?.resume(); } },
    leave() { gone = true; clearInterval(volg); if (S.phase !== 'scores') hush(); stopClock(); coverTl?.kill(); tube.show(false); deckOff(); } };
}

// ---- lagen over alles heen
/** Elk scherm van de quizmaster heeft zijn eigen nummer (content/show.js). */
function screenSong(m) {
  audio2.stop(); if (!m) { juke2.stop(); return playBed('lobby'); }
  playBed(null); audio2.volume(.75);
  juke2.play(m.yt, { at: m.at, vol: 80, lost: () => audio2.single(info.tracks[m.track]?.url).catch(() => S.screen && playBed('lobby')) });
}
let overKey = '';
function over(s) {
  for (const x of [tube, juke, audio]) if (!!s.screen !== !!over.dicht) x.hold(!!s.screen); over.dicht = !!s.screen; // de vraag staat stil zolang er een scherm open is
  const stil = s.screen === 'stil'; // pauzeknop van de demo: alles bevriest, zonder pauzescherm
  if (stil !== !!over.stil) { over.stil = stil; juke2.hold(stil); audio2.hold(stil); gsap.globalTimeline.paused(stil); stil ? ctx.suspend() : ctx.resume(); }
  if (stil) return;
  const key = s.screen ?? (s.phase === 'buzzed' ? 'buzz' + s.buzzed : ''); if (key === overKey) return;
  const wasScreen = ['pauze', 'stand', 'code'].includes(overKey), wasStand = overKey === 'stand'; overKey = key;
  if (key === 'stand') $('#stage').classList.add('kaal', 'zacht');
  else if (wasStand) { leen(); gsap.delayedCall(.4, () => { if (overKey !== 'stand') $('#stage').classList.remove('kaal'); }); gsap.delayedCall(1, () => { if (overKey !== 'stand') $('#stage').classList.remove('zacht'); }); }
  if (wasScreen && !s.screen) { juke2.stop(); audio2.stop(); scene?.freeze?.(false); setBed(bedBefore); bedBefore = null; }
  if (!wasScreen && s.screen) bedBefore = bed?.kind ?? bedBefore;
  const old = E.over.firstChild; if (old) gsap.to(old, { clipPath: 'circle(0% at 50% 50%)', duration: .5, ease: 'power3.in', onComplete: () => old.remove() });
  if (!key) return;
  const box = h('div.dicht.era-nu');
  if (s.screen) { scene?.freeze?.(true); screenSong(info.songs?.[s.screen]); }
  if (s.screen === 'pauze') {
    box.className = 'dicht era-nu pauze pal-roze'; const h2 = h('h2.big', h('span', 'Plas-'), h('span', 'pauze')), rec = h('div.plaat.aan', h('div.draai', h('div.groef'), h('div.label', svg('<svg viewBox="0 0 200 200"><rect width="200" height="200" fill="#fff"/><path d="M58 40h54v52H58z" fill="#c81a78" stroke="#0b0a0d" stroke-width="7"/><path d="M46 98h108q0 38-36 46v24H74v-28q-28-12-28-42z" fill="#fff" stroke="#0b0a0d" stroke-width="7" stroke-linejoin="round"/><path d="M40 94h120" stroke="#0b0a0d" stroke-width="12" stroke-linecap="round"/></svg>'))), h('div.glans'));
    rec.classList.remove('aan'); box.append(h2, h('p', s.auto ? (s.pausedBy ? s.pausedBy + ' drukte op pauze. ' : '') + 'Tik op je telefoon op Speel verder.' : 'De plaat staat even stil. De klok ook.'), rec); gsap.to($('.draai', rec), { rotation: 14, duration: 1.6, ease: 'sine.inOut', repeat: -1, yoyo: true, startAt: { rotation: -14 } }); gsap.from(h2.children, { x: -1400, stagger: .1, duration: .8, ease: 'power4.out' });
  } else if (s.screen === 'stand') { const tijd = lootTijd(); leen(tijd); box.className = 'dicht vol open era-' + tijd; box.append(standView(s, scoresOf(s)), s.auto ? h('p.verder', 'Tik op je telefoon op Speel verder.') : ''); sfx.score(); }
  else if (s.screen === 'code') {
    box.className = 'dicht era-nu code pal-blauw'; box.append(h('h2.big', 'Doe je nog mee?'), info.wifi ? h('div.onder', stappen()) : h('p', h('b', info.url), h('br'), 'Wachtwoord: ', h('b', info.password)), h('div.plaat.aan', h('div.draai', h('div.groef')), h('div.glans'), h('div.label'), h('div.qrc', svg(info.qr))));
  } else {
    const p = P(s.buzzed); if (!p) return; box.className = 'dicht era-nu buzz pal-geel'; const rec = plaat(p.avatar), nm = past(h('h2.big', p.name), 150, 1000); box.append(rec, nm, h('p', s.auto ? 'Typ het maar!' : 'Zeg het maar!'));
    gsap.fromTo(rec, { scale: 0, rotation: -180 }, { scale: 1, rotation: 0, duration: .7, ease: 'back.out(1.8)' }); gsap.from(nm, { x: 900, skewX: -30, duration: .45, ease: 'power4.out' }); gsap.to(rec, { rotation: 5, duration: .12, repeat: -1, yoyo: true, delay: .7 });
  }
  E.over.append(box); gsap.fromTo(box, { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(90% at 50% 50%)', duration: .6, ease: 'power3.out' });
}

/** Zonder quizmaster: laat zien wat er fout getypt is. */
const typte = (id, zei) => { const p = P(id); if (p) melding(p, past(h('span', p.name + (zei ? ': “' + zei + '” is fout' : ' was te laat')), 60, 2300)); };
function melding(p, ...tekst) {
  const el = h('div.straf', plaat(p.avatar), tekst); E.over.after(el); el.style.zIndex = 45;
  gsap.timeline({ onComplete: () => el.remove() }).from(el, { y: -300, duration: .7, ease: 'bounce.out' }).to(el, { y: -300, duration: .4, ease: 'power3.in' }, '+=2.4');
}
function toast(id, d) {
  const p = P(id); if (!p) return; melding(p, d < 0 ? 'Straf voor ' + p.name + ': −' + -d : 'Bonus voor ' + p.name + ': +' + d); d < 0 ? sfx.wrong() : sfx.good();
}

/** Bouwt iets op en laat de bewegingen pas een tel later beginnen: het zware tekenwerk van het eerste beeld valt dan niet midden in de beweging. */
function straks(bouw) {
  const kind = () => gsap.globalTimeline.getChildren(false, true, true), was = new Set(kind()); bouw();
  for (const t of kind()) if (!was.has(t) && !(t.duration() === 0 && t.totalProgress() === 1)) t.startTime(t.startTime() + .12);
}
const kindOf = s => ['cue', 'lead', 'open', 'buzzed', 'locked', 'reveal', 'weetje'].includes(s.phase) ? 'question' : s.phase;
function onState(s) {
  const first = !S, onthult = s.phase === 'reveal' && S?.phase !== 'reveal'; if (S?.pack !== s.pack) for (const id of info.packTracks?.[s.pack] ?? []) if (info.tracks[id]) load(info.tracks[id].url).catch(() => {});
  S = s; rail(s);
  const kind = kindOf(s), key = kind + (kind === 'podium' ? s.ranking.slice(0, 3).map(r => r.id + r.score) /* nog een punt verbeterd: dan opnieuw de goede winnaar */ : ['lobby', 'opener'].includes(kind) ? '' : s.qi);
  if (key !== sceneKey) {
    sceneKey = key;
    const dicht = ['bumper', 'podium', 'stake', 'opener'].includes(kind); // achter de reuzenplaat ziet niemand het bouwen
    const swap = () => {
      if (sceneKey !== key) return;
      scene?.leave?.(); gsap.killTweensOf($$('*', E.scene)); E.scene.replaceChildren(); gsap.set(E.scene, { autoAlpha: 1 });
      const bouw = () => { scene = scenes[kind](E.scene) ?? {}; scene.update?.(); }; dicht ? bouw() : straks(bouw);
      if (S.screen && S.screen !== 'stil') scene.freeze?.(true);
    };
    if (first) swap(); else if (dicht) { if (scene) scene.update = null; /* de oude vraag krijgt de nieuwe stand niet meer: die zou zijn clip opnieuw starten */ wipe(swap); } else { scene?.leave?.(); scene = null; gsap.to(E.scene, { autoAlpha: 0, duration: .25, onComplete: swap }); }
  } else if (onthult) straks(() => scene?.update?.()); else scene?.update?.();
  over(s);
}

// ---- start
const KEY = 'plaat-quizmaster';
$('#pin').value = localStorage.getItem(KEY) ?? '';
// YouTube weigert veel clips (fout 150) op een pagina met een ip-adres als adres; met een naam mag het wel. sslip.io is een gratis dienst die zo'n naam terugvertaalt naar het ip-adres.
const NAAM = '.sslip.io', ip = location.protocol === 'http:' && /^\d+(\.\d+){3}$/.test(location.hostname) && location.hostname;
if (ip) {
  const url = new URL(location.href); url.hostname = ip.startsWith('127.') ? 'localhost' : ip.replaceAll('.', '-') + NAAM;
  const a = document.createElement('a'); a.href = url.href; a.textContent = url.host + url.pathname;
  $('#gate-adres').append('Op dit adres speelt YouTube veel clips niet af. Open de tv via ', a, ip.startsWith('127.') ? '.' : `. Lukt dat niet? Open dan localhost:${location.port || 80}/tv op de computer waar het spel draait.`); $('#gate-adres').hidden = false;
}
/** Adres voor de telefoons: die hebben de naam niet nodig, het ip-adres werkt daar altijd. */
const adres = () => location.hostname.endsWith(NAAM) ? location.origin.replace(location.hostname, location.hostname.slice(0, -NAAM.length).replaceAll('-', '.')) : location.origin;
let started = false, modus = ''; // alleen bij een bewuste keuze, na het aanmelden één keer doorgeven; 'Zet de tv aan' laat het zoals het is
$('#gate').onsubmit = e => {
  e.preventDefault(); ctx.resume(); modus = e.submitter?.value || ''; const pin = $('#pin').value.trim();
  const hello = () => ({ t: 'hello', role: 'tv', pin, origin: adres() });
  if (started) { net.send(hello()); return; } started = true; tube.boot(); document.fonts.forEach(f => f.load().catch(() => {})); // alle letters vast binnen, anders verspringt de tekst als het decennium omslaat
  net = connect({ hello, onStatus: ok => { $('#offline').hidden = ok || !S; }, onMessage: m => {
    if (m.t === 'denied') { $('#gate').hidden = false; $('#gate-msg').textContent = m.why === 'wacht' ? 'Te veel pogingen. Wacht tien minuten.' : 'Dat wachtwoord klopt niet.'; $('#gate').onsubmit = x => { x.preventDefault(); localStorage.setItem(KEY, $('#pin').value.trim()); location.reload(); }; }
    if (m.t === 'welcome') { info = m; localStorage.setItem(KEY, pin); $('#gate').hidden = true; if (modus) net.send({ t: 'mode', auto: modus === 'zonder' }); modus = ''; }
    if (m.t === 'state') onState(m);
    if (m.t === 'event' && S) { if (m.e === 'join') sfx.join(); if (m.e === 'answered') sfx.answered(); if (m.e === 'buzz') sfx.buzz(); if (m.e === 'wrong') { sfx.wrong(); if (S.auto) typte(m.id, m.zei); } if (m.e === 'adjust') toast(m.id, m.d); }
  } });
};
const wisselScherm = volledigScherm({ knop: $('#vol'), melding: $('#vol-msg'), wijzig: fit });
addEventListener('keydown', e => {
  if (!S || e.target.tagName === 'INPUT' || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'arrowright' || k === 'pagedown') { e.preventDefault(); net.send({ t: 'next', phase: S.phase, qi: S.qi }); }
  if (k === 'p') net.send({ t: 'show', screen: S.screen === 'pauze' ? null : 'pauze' });
  if (k === 'r') net.send({ t: 'replay' });
  if (k === 'g' || k === 'x') net.send({ t: 'judge', ok: k === 'g' });
  if (k === 'f' && !e.metaKey && !e.ctrlKey) wisselScherm(); // Ctrl+Cmd+F is van de browser zelf
});
let idle; addEventListener('mousemove', () => { document.body.classList.add('wake'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.remove('wake'), 2000); });
navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); });
