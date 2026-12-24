# Vraagtypes: wat er allemaal kan

Een vraag bestaat uit drie keuzes: **hoe spelers antwoorden** (`type`), **wat ze horen of zien** (`media`) en **waar de vraag over gaat** (de invalshoek). Een `game` is een vaste combinatie van de eerste twee, met uitleg op tv.

Verandert de code, kijk dit dan na in `server/packs.js` (`EIS`), `server/scoring.js`, `public/tv/tv.js` (`questionScene`) en `public/play/play.js` (`inputs`).

## 1. Zeven antwoordvormen

| type | Speler doet | Punten | Spellen |
|---|---|---|---|
| `choice` | kiest een optie | 3, de snelste +1 | clip, zingdoor, bodem, origineel, film, kerst, inzet |
| `cover` | kiest een optie terwijl een hoes scherp wordt | 5 tot 1, hoe sneller hoe meer | hoes |
| `typed` | typt artiest en titel | 2 + 2 | traag |
| `buzzer` | drukt als eerste en zegt of typt artiest en titel | `points`, fout −1 | achteruit |
| `year` | draait naar een jaartal | precies 5, 1 jaar ernaast 3, t/m 3 jaar 2, t/m 5 jaar 1 | jaar |
| `order` | zet platen van oud naar nieuw | 1 per goede plek, alles goed +1 | volgorde |
| `memory` | typt een artiest bij kaarten die opengaan | 4 | wie |

`stake: 'Onderwerp'` is geen type maar een extra stap ervoor: 1, 3 of 5 punten inzetten, goed erbij en fout eraf. De inzet vervangt de gewone punten.

### Grenzen die de vormcontrole niet meldt

- `choice`, `cover`: 2 tot 4 opties. Er zijn maar vier letters en kleuren.
- `typed`, `buzzer`: altijd artiest én titel; die velden staan vast. Een ander open antwoord (plaats, album, instrument) kan niet, maak daar `choice` van.
- `buzzer`: `points: 4`, want dat getal staat vast op tv. Alleen met één `track`: een clip of heel nummer (`yt`, `song`) stopt niet als iemand drukt.
- `year`: `media.tracks` is verplicht, één plaat mag ook. Het antwoord is altijd een jaartal, geen ander getal.
- `order`: alleen van oud naar nieuw; dat staat vast op de telefoon. Dus niet op lengte, notering of verkoop. Hooguit 4 platen.
- `memory`: altijd een artiest, en altijd 4 kaarten. Bij minder blijft er een dichte kaart liggen.
- `stake`: gebruik het bij `choice`, of bij `cover`. Een `buzzer` negeert de inzet. Bij `typed`, `year` en `order` telt een half goed antwoord als helemaal goed (alleen de artiest, 5 jaar ernaast, één plaat op de goede plek), en bij `typed` en `memory` noemt de tv de verkeerde punten.

## 2. Beeld en geluid

| media | Wat je krijgt | Let op |
|---|---|---|
| `{ yt, start, end, muted: true }` | clip zonder geluid | |
| `{ yt, start, end }` + `curtain: true` | clip die stopt, daarna denkmuziek | `curtain` werkt alleen bij een clip: een `track` blijft eronder doorspelen |
| `{ yt, start, end, track }` | clip met geluid | het geluid verklapt veel; `track` is de reserve |
| `{ track }` | fragment van 30 s, herhaalt zich | Apple kiest het stuk |
| `{ track, song, at }` | heel nummer vanaf seconde `at`, zonder beeld | als je een ander stuk nodig hebt dan Apple geeft; `rate` en `reverse` werken hier niet |
| `{ track, rate }` | langzamer (onder 1) of sneller (boven 1) | |
| `{ track, reverse: true }` | achterstevoren, mag samen met `rate` | |
| `{ tracks, each }` | meerdere fragmenten achter elkaar | ook bij `choice` |
| `{ art }` | wazige hoes | alleen zichtbaar bij `cover`; met een `track` erbij klinkt er ook muziek |
| `{ bed: true }` | neutrale denkmuziek | als elk fragment het antwoord verklapt |

## 3. Invalshoeken

Dit is waar een quiz afwisselend of eentonig wordt. Alles hieronder past in `choice`, binnen een bestaand spel.

**Komt al voor in de pakketten** (tussen haakjes het spel):
- nummer bij een clip, band bij een clip (clip)
- volgende regel, of wat er in het verhaal van de tekst gebeurt (zingdoor)
- wie zong, speelde, schreef of produceerde het (bodem, kerst, inzet)
- eerste uitvoering, of schrijver van een cover (origineel, inzet)
- film, serie of animatiefilm; ook via een scène, de begin- of eindtitels (film)
- herkomst van artiest, band of streektaal (bodem, inzet)
- betekenis van een titel of bandnaam, echte naam van een artiest (bodem, inzet)
- detail uit de tekst: naam, plaats, leeftijd (bodem, kerst)
- op welk album staat het (bodem)
- instrument, solist of geheime gast (bodem, inzet)
- samenwerking of duet (bodem)
- Songfestival: winnaar, stad, plaats (bodem, inzet)
- record, eerste keer, Top 2000 (bodem, kerst, inzet)
- wie of wat hoort er niet bij, aantal bandleden (bodem, inzet)
- ontstaan van een nummer, opvallend voorval (kerst, inzet)
- losse kerstvraag met een jaartal of leeftijd (kerst)

**Kan ook, nog niet gebruikt:**
- **Waar of niet waar**: twee opties. Gokken is de helft goed, dus hooguit één of twee, liefst bij `inzet`.
- **Sample**: uit welk ouder nummer komt dit loopje? Beide nummers staan in de Top 2000.
- **Vertaalde titel**: de titel letterlijk in het Nederlands, met `bed`.
- **Openingszin of omschrijving**: vertel in eigen woorden waar het nummer over gaat, welk nummer is het?
- **Vorige band**: in welke band zat deze zanger eerst?
- **Naamgenoten**: welk nummer heeft dezelfde titel, maar is van een andere artiest?
- **Aan wie opgedragen**: over of voor wie is het geschreven? Niet bij iemands leed.

Gebruik binnen één ronde niet steeds dezelfde invalshoek. Vier keer “Bij welke film hoort dit nummer?” is één vraag die je vier keer stelt.

## 4. Nieuwe spellen zonder nieuwe code

Deze combinaties gaan door de vormcontrole en de puntentelling, maar zijn **nog nooit op tv gespeeld**. Gebruik ze als de gebruiker om iets nieuws vraagt of de standaardspellen niet bij het thema passen, hooguit één of twee per pakket. Meld bij het opleveren dat iemand ze eerst op een echte tv moet proberen.

| Idee | Zo maak je het |
|---|---|
| Wie herkent hem het eerst? | `buzzer`, `{ track }`, `points: 4` |
| Te snel | `typed`, `{ track, rate: 1.5 }`; de plaat op tv draait wel langzaam |
| Stomme film, zelf typen | `typed`, clip met `muted: true` |
| Eén plaat, welk jaar? | `year`, `{ tracks: [één], each: 30 }` |
| Rode draad | `choice`, `{ tracks: [3x], each: 10 }`, `seconds` 53, `lead` 0: wat hebben deze platen gemeen? |
| Traag of achterstevoren met opties | `choice` met `rate` of `reverse`; makkelijker dan typen |
| Hoes met geluid | `cover`, `{ art, track }`; het nummer mag de hoes niet verraden |
| Hoes, andere vraag | `cover`, bijvoorbeeld alleen de artiest of het decennium |
| Hoes met inzet | `cover` met `stake` |

Een nieuw spel krijgt een eigen `game` in het pakket zelf, want de uitleg op tv moet kloppen. Verander `content/spellen.js` niet voor één pakket.

```js
import { rounds, games as vast } from '../spellen.js';
export { rounds };
export const games = { ...vast,
  eerst: { title: 'Wie het eerst drukt', rule: 'Je hoort een nummer. Wie het eerst drukt, mag het zeggen. Goed is 4 punten, fout kost er 1.',
    ruleZelf: 'Je hoort een nummer. Wie het eerst drukt, typt de artiest én de titel. Allebei goed is 4 punten, anders kost het er 1.' },
};
```

- `rule` noemt precies de punten uit tabel 1. `ruleZelf` is alleen nodig als het zonder quizmaster anders gaat, zoals bij een buzzer.
- `controle.mjs` herkent clips en Zing door aan de naam van het spel. Een eigen spel met een clip krijgt die extra controles niet, en staat niet in de lijst “Zelf nog beluisteren of bekijken”. Zet het daar zelf bij.
- Twee opties geven LET OP “geen vier opties”. Bij waar of niet waar is dat goed.

## 5. Kan niet zonder nieuwe code

Vrij antwoord anders dan artiest en titel, een getal raden, meerdere antwoorden aanvinken, koppelen, volgorde anders dan op jaar, een foto of ander plaatje, twee geluiden door elkaar, een geluidsfragment met een eigen begin en eind, teamvragen. Vraagt de gebruiker hierom, zeg dat dan en stel de dichtstbijzijnde vorm voor. Bouw het niet ongevraagd.
