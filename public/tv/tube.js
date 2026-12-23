// YouTube in een passe-partout: het frame is hoger dan zichtbaar, zodat titel en knoppen buiten beeld vallen.
const box = document.querySelector('#tube'), curtain = document.querySelector('#curtain');
const PRE = 4.2;
const SOFT = 40; // volume onder de stand
let player, ready, watch, wanted = 0, running = false, clip = '', loaded = false, busy = null, under = false, fade = null, held = false, onLost = null;
const keyOf = m => m.yt + '@' + (m.start ?? 0);
const volume = (v, d = 0, then) => { fade?.kill(); if (!d) return player.setVolume(v); const o = { v: player.getVolume() }; fade = gsap.to(o, { v, duration: d, ease: 'none', onUpdate: () => player.setVolume(o.v), onComplete: then }); };
let apiReady;
export const api = new Promise(ok => { apiReady = ok; });
export function boot() {
  ready = new Promise(ok => {
    window.onYouTubeIframeAPIReady = () => { apiReady(); player = new YT.Player('yt', { width: '100%', height: '100%', playerVars: { controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, cc_load_policy: 0, origin: location.origin }, events: { onReady: ok, onStateChange: e => { if (e.data === 0 && under) { player.seekTo(0, true); player.playVideo(); } box.dispatchEvent(new CustomEvent('st', { detail: e.data })); }, onError: e => { if (running) lost(); else if (loaded) { loaded = false; clip = ''; } box.dispatchEvent(new CustomEvent('st', { detail: 'fout ' + e.data })); } } }); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
  });
}
const cover = on => gsap.to(curtain, { yPercent: on ? 0 : -101, duration: on ? .35 : .7, ease: on ? 'power3.out' : 'power4.inOut', overwrite: true });
/** YouTube valt soms midden in een clip uit, met of zonder foutmelding. Dan gaat het doek dicht en neemt het geluidsfragment het over. */
function lost() { console.warn('YouTube viel uit', clip); loaded = running = false; clip = ''; clearInterval(watch); fade?.kill(); cover(true); try { player.pauseVideo(); } catch {} onLost?.(); }
/** Let op of de clip nog loopt, en stopt hem op tijd. */
function guard({ end, muted }) {
  let pos = -1, seen = performance.now(); clearInterval(watch);
  watch = setInterval(() => {
    const t = player.getCurrentTime(), now = performance.now();
    if (held || t !== pos) { pos = t; seen = now; } else if (now - seen > 2000) return lost();
    if (!end || under) return;
    const left = end - t; if (left < .5 && !muted) player.setVolume(Math.max(0, left * 200)); if (left <= .04) stop();
  }, 40);
}
/** Speelt een stuk clip. Lost op zodra er echt beeld is (true), als het niet lukt (false) of als er intussen iets anders kwam (null). */
export const play = (m, whenLost) => { under = false; onLost = whenLost; return busy = run(m); };
async function run(m) {
  const { yt, start = 0, muted } = m, me = ++wanted; clearInterval(watch); fade?.kill(); cover(true); clip = keyOf(m); loaded = running = false;
  const inTime = await Promise.race([ready.then(() => true), new Promise(r => setTimeout(r, 7000, false))]);
  if (me !== wanted) return null;
  if (!inTime) return false;
  player.mute(); volume(under ? SOFT : 100); const from = Math.max(0, start - PRE);
  const laad = () => new Promise(done => {
    const t = setTimeout(done, 8000, false);
    const on = e => { if (e.detail === 1 || String(e.detail).startsWith('fout')) { clearTimeout(t); box.removeEventListener('st', on); if (e.detail !== 1) console.warn('YouTube', yt, e.detail); done(e.detail === 1); } };
    box.addEventListener('st', on); player.loadVideoById({ videoId: yt, startSeconds: from });
  });
  let ok = await laad();
  if (!ok && me === wanted) ok = await laad(); // YouTube weigert af en toe zomaar; de tweede keer lukt het meestal
  if (me !== wanted) return null;
  if (!ok) return false;
  running = loaded = true; if (held) player.pauseVideo();
  // aanloop achter het doek: YouTube toont de eerste seconden titel en knoppen
  for (let i = 0; i < 160 && me === wanted && (held || player.getCurrentTime() < start); i += held ? 0 : 1) await new Promise(r => setTimeout(r, 40));
  if (me !== wanted) return null;
  if (!muted || under) player.unMute();
  cover(false);
  guard(m);
  return true;
}
/** Het nummer van de onthulling speelt zachter door onder de stand, tot het eind van het nummer. Was het fragment al afgelopen, dan gaat het daar verder. */
export function below(m, whenLost) {
  const pending = clip === keyOf(m) && !loaded && busy; under = true; onLost = whenLost;
  if (pending) { if (player?.setVolume) volume(SOFT); return busy; }
  if (clip !== keyOf(m)) return busy = run(m);
  if (!running) { running = true; volume(0); player.unMute(); player.playVideo(); guard(m); }
  volume(SOFT, .8); return Promise.resolve(true);
}
export function stop() {
  const soft = under && running; wanted++; running = under = false; onLost = null; if (!loaded) clip = ''; clearInterval(watch); fade?.kill(); cover(true);
  try { soft ? volume(0, .35, () => player.pauseVideo()) : player?.pauseVideo?.(); } catch {}
}
/** Pauze van de quizmaster: beeld bevriest en gaat daarna verder waar het was. Een clip die nog laadt, wacht tot de pauze voorbij is. */
export const hold = on => { held = on; if (!running) return; try { on ? player.pauseVideo() : player.playVideo(); } catch {} };
/** Schuiven, nooit schalen of draaien: bij elke stap van een zoom laat Chrome de hele pagina wachten tot YouTube zijn venster opnieuw heeft getekend (gemeten: tot 0,6 s haperen). */
export const show = on => gsap.to(box, on ? { autoAlpha: 1, y: 0, duration: .6, ease: 'back.out(1.6)' } : { autoAlpha: 0, y: 70, duration: .3, ease: 'power2.in' });
/** Loopt er nu een clip? */
export const speelt = () => running && !held;
export const debug = () => ({ muted: player.isMuted(), volume: player.getVolume(), t: player.getCurrentTime(), state: player.getPlayerState() });
