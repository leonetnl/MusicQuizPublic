// npm run controle [pakket]: een quiz met de hand nakijken. Zelfde afgeschermde stand als de demo, op een eigen poort.
import { packId } from '../server/packs.js';
process.env.DEMO = '1';
process.env.DEMO_PORT ??= '2005';
process.env.CONTROLE = packId(process.argv[2] ?? '') || '1';
await import('../server/index.js');
