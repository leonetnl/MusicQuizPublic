import { execFile } from 'node:child_process';

const run = (cmd, args) => new Promise(ok => execFile(cmd, args, { timeout: 3000, windowsHide: true }, (e, uit) => ok(e ? '' : uit)));

/** De netwerknaam uit de uitvoer van ipconfig (Mac) of netsh (Windows). Nieuwere Macs geven alleen '<redacted>': dan niets. */
export function ssidUit(tekst) {
  const naam = /^\s*SSID\s*:[ \t]*(.*?)\s*$/m.exec(tekst)?.[1] ?? '';
  return naam === '<redacted>' ? '' : naam;
}

async function verbonden() {
  if (process.platform === 'darwin') return ssidUit(await run('ipconfig', ['getsummary', 'en0'])) || ssidUit(await run('ipconfig', ['getsummary', 'en1']));
  if (process.platform === 'win32') return ssidUit(await run('netsh', ['wlan', 'show', 'interfaces']));
  return (await run('iwgetid', ['-r'])).trim();
}

/** De tekst voor een QR-code waarmee een telefoon meteen verbindt. */
export function wifiCode({ name, password }) {
  const veilig = s => s.replace(/[\\;,:"]/g, '\\$&');
  return `WIFI:T:${password ? 'WPA' : 'nopass'};S:${veilig(name)};${password ? `P:${veilig(password)};` : ''};`;
}

/** Wat er over de wifi op de tv komt. Zonder WIFI_NAME en WIFI_PASSWORD niets; met alleen een wachtwoord zoeken we de naam zelf op. */
export async function wifi({ WIFI_NAME: name, WIFI_PASSWORD: password } = process.env, zoek = verbonden) {
  if (!name && !password) return null;
  name ||= await zoek();
  return name ? { name, password: password || '' } : null;
}
