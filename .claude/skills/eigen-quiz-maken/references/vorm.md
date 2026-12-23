# De vorm van een quiz

Alle velden staan uitgelegd bovenaan `content/packs/kerst-2026.js`, met van bijna elk spel een voorbeeld. Een volledige quiz van 40 vragen: `content/packs/5-jukebox.js`.

## Begin van het bestand

```js
export const name = 'Quiz van Sam';          // naam in de lijst
export const title = 'Plaat voor je kop';    // groot op de tv
export const subtitle = 'De verjaardagsquiz';
export const genres = 'alle';                // of ['metal']
export const decennia = ['80', '90'];        // of 'alle'
export { rounds, games } from '../spellen.js';

export const questions = [ /* volgorde hier is de volgorde op tv */ ];
```

`round` en `game` van elke vraag moeten in `content/spellen.js` staan. Past er iets niet, geef dan eigen `rounds` en `games` op in het bestand, zoals `kerst-2026.js` doet. Pas `spellen.js` zelf niet aan voor één quiz.

## Vaste waarden per spel

De tijden zijn afgestemd op het spel. Wijk er alleen met een reden van af.

| ronde | game | type | seconds | lead | verder |
|---|---|---|---|---|---|
| kijkbuis | clip | choice | 30 | 9 | `media: { yt, start, end, muted: true }`, 44 s lang |
| kijkbuis | zingdoor | choice | 25 | `end - start` | `media: { yt, start, end }`, `curtain: true` |
| toerental | traag | typed | 60 | 0 | `media: { track, rate: 0.62 }`, `accept` |
| toerental | achteruit | buzzer | 60 | 0 | `media: { track, reverse: true }`, `points: 4`, `accept` |
| bodem | bodem | choice | 28 | 7 | `media: { track }` |
| tijd | jaar | year | 53 | 0 | `media: { tracks: [3 stuks], each: 10 }`, `min: 1950, max: 2025` |
| tijd | volgorde | order | 68 | 0 | `media: { tracks: [4 stuks], each: 9 }`, `items`, `shuffle` |
| kaarten | hoes | cover | 38 | 0 | `media: { art }` |
| kaarten | wie | memory | 72 | 0 | `media: { bed: true }`, `cards`, `accept.artist` |
| leen | origineel | choice | 28 | 7 | `media: { track }` van de cover |
| film | film | choice | 28 | 7 | `media: { track }` |
| kerst | kerst | choice | 28 | 7 | `media: { track }` |
| alles | inzet | choice | 32 | 3 | `media: { bed: true }`, `stake: 'Onderwerp'` |

- Verklapt het fragment het antwoord? Gebruik `media: { bed: true }` (neutrale muziek) met `lead: 3`.
- `reveal` is ongeveer 30 seconden refrein: `{ yt, start, end, track }`, of zonder clip `{ track, song: 'youtubeId', at: 20 }`. Zet er altijd een `track` bij.
- `jaar` geeft de vraag de stijl van dat decennium. Is dat een hint, gebruik dan `jaarNa`. Laat `jaar` weg bij `jaar` en `volgorde`.
- `items` staat van oud naar nieuw. `shuffle` is de volgorde in beeld, en `media.tracks` staat in díé volgorde. Bij `shuffle: [2, 0, 3, 1]` hoort als eerste de track van `items[2]`.
- Iconen voor `cards`: `grep -oE '^  [a-z]+:' public/tv/icons.js`. Vier kaarten, van moeilijk naar makkelijk.
- `accept` heeft ook gangbare andere schrijfwijzen. Hoofdletters, accenten, lidwoorden en kleine typefouten vangt het spel zelf op.

## Een goede vraag

- Er is precies één goed antwoord, ook voor een betweter. De foute opties zijn geloofwaardig.
- `prompt` is hooguit 85 tekens en een optie ongeveer 40: men leest van de bank af.
- `story` is één tot drie zinnen met iets dat je morgen doorvertelt. Zonder quizmaster komt dit op de tv, dus zet er geen aanwijzingen in.
- Zet vragen van hetzelfde spel bij elkaar, want elk nieuw spel krijgt uitleg op tv. Eindig met `alles`.
- Verdeel de goede antwoorden over de vier plekken.
- Citeer van een songtekst alleen de ene regel die Zing door nodig heeft.

## Opzoeken en nakijken

```bash
node dev/quiz.js zoek "toto africa"            # track-id's bij Apple
node dev/quiz.js clip hTWKbfoikeg              # bestaat de clip, en mag hij in het spel?
node dev/quiz.js check content/custom/mijn.js  # het hele bestand
```

Haal id's nooit uit je geheugen: een verzonnen id speelt een ander nummer, of niets. Neem de originele opname, geen karaoke, tribute of liveversie. Het jaar bij Apple is vaak dat van een heruitgave en telt niet als bron.

`check` meldt FOUT (oplossen) en LET OP (oplossen, of weten waarom het zo goed is). Daarna toont hij per vraag welk nummer er echt speelt. Leg die lijst naast wat de bedoeling was.
