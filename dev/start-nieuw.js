// npm run nieuw: met een schone lei beginnen. Wist spelers, punten en hun foto's, en start daarna het spel. De opgezochte muziek blijft bewaard.
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
if (existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));
delete process.env.DEMO; // de demo bewaart niets en heeft een eigen poort
const PORT = Number(process.env.PORT ?? 2000);

// Draait er nog een spel, dan zou dat de stand meteen terugschrijven en zijn foto's kwijtraken: dan niets wissen.
const vrij = await new Promise(ok => { const s = net.createServer().once('error', () => ok(false)).listen(PORT, () => s.close(() => ok(true))); });
if (!vrij) {
  console.error(`\n  Er is niets gewist: poort ${PORT} is bezet, waarschijnlijk draait het spel nog.\n  Stop het eerst met Ctrl+C en probeer het dan opnieuw.\n`);
  process.exit(1);
}
await rm(path.join(process.env.DATA_DIR || path.join(ROOT, 'data'), 'game.json'), { force: true });
console.log('\n  Schone lei: spelers, punten en foto\'s zijn gewist.');
await import('../server/index.js'); // ruimt bij het starten de foto's op die van niemand meer zijn
