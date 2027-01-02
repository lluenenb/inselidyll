# Inselidyll

Rundenbasiertes Natur-Strategiespiel im Browser (React, TypeScript, Three.js, Supabase). Oberfläche, Kommentare und Commits sind auf Deutsch.

## Wichtig

- **Jeder Push auf `main` geht nach etwa zwei Minuten live.** Größere Änderungen zuerst auf einen eigenen Branch.
- Vor dem Arbeiten `git pull`: Es wird manchmal in mehreren Chats gleichzeitig entwickelt.
- Regeln stehen nur in `src/engine/game.ts`, `landscape.ts` und `animals.ts`. Die Oberfläche und der Server rufen sie auf.
- **Gespeicherte Partien nicht brechen:** neue Felder im Spielstand optional machen. Ändern sich Punkte oder Muster einer Karte, bekommt sie eine neue Kennung, die alte wandert nach `RETIRED`.
- Ändern sich Regeln, Tiere oder `src/online/server.ts`, muss auch die Supabase-Funktion `game` neu gebaut (`npm run build:function`) und bereitgestellt werden.
- Geheime Schlüssel gehören nie ins Repository. Es ist öffentlich.

## Prüfen

```sh
npx tsc --noEmit && npm test && npm run build
```

Die Oberfläche in Handygröße ansehen (390 × 844), auch mit Schriftgröße „Sehr groß“.

## Computergegner

| Stufe | Code | Verfahren |
|---|---|---|
| Leicht | `levels.ts`, `bot.ts` | gierig, sieht nur eine Steingruppe und selten ein Tier |
| Mittel | `bot.ts` | gierig über das ganze Angebot |
| Schwer | `brain.ts` | alle Baureihenfolgen, bewertet angefangene Lebensräume und die Restzeit |
| Meister | `brain.ts` | wie Schwer, spielt die 12 besten Züge zusätzlich 3 Runden in Gedanken weiter |

- `brain.ts` rechnet mit eigenen Tabellen, die aus den Regeln erzeugt werden. Ein Test vergleicht beide Rechnungen.
- Die Bots sehen nie, was als Nächstes aus Beutel oder Stapel kommt. Sie würfeln es aus.
- Starke Bots lassen am Zugende nie ein Tier stehen, das einziehen könnte (Test vorhanden). Die Restzeit schätzen sie am Tempo der anderen.
- `ui/askBot.ts` lässt im Hintergrund rechnen, ohne Worker springt es auf die Seite selbst zurück.
- Online sitzen Computergegner als erfundene Kennung in `members` (`online/bots.ts`). Eines der Handys rechnet ihren Zug (`useRoomBots` in `Lobby.tsx`, verdeckte Steine zählt `online/hidden.ts` mit), der Server prüft ihn und rechnet notfalls kurz selbst.
- Wer online einen Raum verlässt, wird weiter von `bot.ts` vertreten.

## Tiere abstimmen

- Ein Muster darf nicht für mehrere Tiere derselben Karte auf denselben Steinen reichen (Test vorhanden).
- Neue Karten sollen andere Muster haben als die vorhandenen.
