// Volledig scherm: de browser verdwijnt en alleen de quiz blijft over. Oudere Safari's kennen alleen de namen met webkit ervoor.
const root = document.documentElement;
const vraag = root.requestFullscreen ?? root.webkitRequestFullscreen, stop = document.exitFullscreen ?? document.webkitExitFullscreen;
const actief = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement);

/** Koppelt de knop en geeft de wissel terug, voor de toets F. Escape regelt de browser zelf; alles volgt uit fullscreenchange. */
export function volledigScherm({ knop, melding, wijzig }) {
  let klok;
  const mislukt = e => {
    console.warn('Volledig scherm lukt niet:', e?.message ?? e?.type ?? e);
    melding.hidden = false; clearTimeout(klok); klok = setTimeout(() => { melding.hidden = true; }, 6000);
  };
  const sync = () => {
    const aan = actief();
    root.classList.toggle('presentatie', aan); knop.hidden = aan || !vraag;
    if (aan) { clearTimeout(klok); melding.hidden = true; }
    wijzig();
  };
  const wissel = async () => {
    if (!vraag) return mislukt('deze browser kan het niet');
    try { await (actief() ? stop.call(document) : vraag.call(root)); } catch (e) { mislukt(e); } // de webkit-versie geeft geen promise; die meldt zich via het error-event
  };
  for (const v of ['', 'webkit']) { document.addEventListener(v + 'fullscreenchange', sync); document.addEventListener(v + 'fullscreenerror', mislukt); }
  knop.onclick = () => { knop.blur(); wissel(); }; // anders drukt de spatiebalk straks op de knop in plaats van op Verder
  sync();
  return wissel;
}
