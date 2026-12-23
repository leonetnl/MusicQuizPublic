---
name: eigen-quiz-maken
description: Maakt zelfstandig een complete eigen muziekquiz voor Plaat voor je kop in content/custom, van thema tot nagekeken bestand, zonder de antwoorden te verklappen. Gebruik deze skill als de gebruiker een quiz wil hebben zonder zelf vragen te bedenken, zoals "maak een quiz voor mij over de jaren 90", "verras ons met een metalquiz" of "maak een korte quiz voor vanavond". Wil de gebruiker zelf nummers of vragen kiezen, gebruik dan eigen-quiz-hulp. Voor de vaste quizzen in content/packs is deze skill niet bedoeld.
---

# Een eigen quiz maken voor de gebruiker

De gebruiker geeft een thema, jij levert een quiz die vanavond speelbaar is. Misschien speelt de gebruiker zelf mee: **zet nergens in je berichten nummers, vragen of antwoorden**, ook niet in tussentijdse updates of bij problemen. Noem alleen vraagnummers.

Lees eerst `references/vorm.md`.

## 1. Opdracht

Haal thema, aantal vragen en publiek uit het verzoek. Wat ontbreekt vul je zelf in: 20 vragen (ongeveer een half uur), een gemengd Nederlands gezelschap. Vraag alleen iets als het antwoord de hele quiz verandert.

Verdeel de vragen over minstens vier spellen en eindig met `alles`. Bij 20 vragen bijvoorbeeld: 3 clip, 3 traag, 2 achteruit, 3 film of bodem, 2 jaar, 2 volgorde, 1 hoes, 2 wie, 2 inzet. Gebruik `kerst` alleen bij een kerstquiz. Sla `zingdoor` over: het stopmoment luistert nauw en jij kunt het niet horen.

## 2. Nummers

Maak eerst een lijst met per vraag het spel, nummer en jaar, en schrijf dan pas uit.

- Ongeveer de helft kent bijna iedereen, een derde is gemiddeld, een paar zijn lastig.
- Spreid over artiesten en, binnen het thema, over jaren en genres. Een artiest is hooguit één keer het antwoord.
- Neem liever geen nummers uit andere quizzen, want men speelt er vaak meer. `check` meldt ze.

## 3. Opzoeken

- **Fragment**: `node dev/quiz.js zoek "artiest titel"`.
- **Clip**: zoek het YouTube-id op het web, bij voorkeur het officiële kanaal, en controleer het met `node dev/quiz.js clip <id>`.
- **Feiten**: zoek elk antwoord, elk jaartal en elk feit in `story` op, bijvoorbeeld op Wikipedia. Controleer ook of de foute opties echt fout zijn. Kun je iets niet bevestigen, neem dan een andere vraag. Zet de bron als commentaar boven de vraag.
- **Clipvragen**: beschrijf alleen beelden die een bron noemt. Je hebt de clip niet gezien.

Kun je niet op internet, stop dan en zeg dat. Maak geen quiz uit je geheugen.

## 4. Schrijven

Bestand: `content/custom/<thema>.js`, in kleine letters met streepjes. Bestaat die naam al, kies dan een andere; overschrijf nooit een quiz van de gebruiker. Geef elke vraag een `id` dat niets verklapt, zoals `v01`, want de controle toont die id's.

## 5. Nakijken

```bash
node dev/quiz.js check content/custom/<thema>.js
```

Los elke FOUT op, en elke LET OP waar je geen goede reden voor hebt. Staat er "niet nagekeken", dan was Apple of YouTube niet bereikbaar: vervang niets en draai de controle later opnieuw. Vergelijk de lijst met nummers met je plan. Loop daarna alle vragen langs alsof je het antwoord niet kent: is er één goed antwoord, en verklapt niets het?

## 6. Opleveren

Meld kort, zonder antwoorden:
- naam, aantal vragen en welke spellen erin zitten;
- hoe je hem speelt: `npm start` (opnieuw starten als het spel al draait) en de quiz kiezen in de wachtkamer, onder "eigen quiz";
- dat alle antwoorden in het bestand staan en in de uitvoer van de controle, dus niet spieken;
- wat niet beluisterd of bekeken is, met alleen de vraagnummers. Laat dat liefst doen door iemand die niet meespeelt, met `npm run controle content/custom/<thema>.js`.

Commit niet: git slaat deze map bewust over.
