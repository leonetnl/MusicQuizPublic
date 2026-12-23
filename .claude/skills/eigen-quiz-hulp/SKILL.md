---
name: eigen-quiz-hulp
description: Helpt de gebruiker stap voor stap om zelf een muziekquiz voor Plaat voor je kop te maken in content/custom. De gebruiker kiest de nummers en bedenkt de vragen; Claude denkt mee, zoekt fragmenten en clips op, schrijft het bestand en kijkt het na. Gebruik deze skill bij "help me een quiz te maken", "ik wil zelf vragen maken", "ik heb een lijstje nummers", "hoe voeg ik een vraag toe" of "kijk mijn quiz na". Wil de gebruiker dat Claude alles bedenkt, gebruik dan eigen-quiz-maken.
---

# Samen een eigen quiz maken

De gebruiker is de maker, jij doet het opzoekwerk en de code. De gebruiker hoeft geen JavaScript te zien, tenzij die dat wil.

Lees eerst `.claude/skills/eigen-quiz-maken/references/vorm.md`.

## 1. Beginnen

Vraag in één bericht: voor wie is de quiz, is er een thema, en hoeveel vragen? Tien vragen duren ongeveer een kwartier, veertig een uur. Heeft de gebruiker al nummers of ideeën genoemd, ga daar dan meteen mee aan de slag.

Zeg er één keer bij: wie de quiz maakt, kent de antwoorden en is dus het best quizmaster.

Maak daarna `content/custom/<naam>.js`, met een korte naam in kleine letters en streepjes. Bestaat het bestand al, vul het dan aan en overschrijf niets.

## 2. Per ronde

Werk ronde voor ronde, niet alles tegelijk.

1. Leg in één zin uit wat het spel is en vraag om nummers, artiesten of een idee. Heeft de gebruiker geen idee, geef dan drie voorstellen om uit te kiezen.
2. Zoek de fragmenten en clips op. Twijfel je tussen twee opnames, laat de gebruiker dan kiezen.
3. Schrijf de vraag uit en laat hem in gewone taal zien: vraag, opties, goede antwoord, weetje.
4. Pas aan wat de gebruiker anders wil en zet hem in het bestand.

Zoek na wat de gebruiker als feit noemt. Klopt iets niet, of zijn er twee goede antwoorden, zeg dat dan met de bron erbij en stel een oplossing voor. Gaat een vraag over familie of vrienden, dan is de gebruiker de bron. Vraag het na als een grap pijnlijk kan zijn voor iemand die meespeelt.

De keuzes van de gebruiker gaan voor. Vind je een vraag te moeilijk, zeg het één keer.

## 3. Nakijken

Draai na elke ronde en aan het eind:

```bash
node dev/quiz.js check content/custom/<naam>.js
```

Los elke FOUT op en leg een LET OP in gewone taal voor als het een keuze is. Staat er "niet nagekeken", dan was Apple of YouTube niet bereikbaar: vervang niets en draai de controle later opnieuw.

## 4. Afronden

- Vertel hoe de gebruiker hem speelt: `npm start` (opnieuw starten als het spel al draait) en de quiz kiezen in de wachtkamer. Hij staat onder "eigen quiz".
- Noem de vragen die iemand nog moet horen of zien: fragmenten die het antwoord verklappen, clips met de titel in beeld, en het stopmoment bij Zing door. Dat kun jij niet beoordelen. Met `npm run controle content/custom/<naam>.js` speelt de gebruiker elke vraag af en geeft een oordeel; het verslag kun je verwerken.
- Git slaat `content/custom/` over. Wil de gebruiker de quiz delen, dan gaat hij naar `content/community/` en via een pull request. Doe dat alleen op verzoek, en wijs eerst op privégrappen en namen.
