# Inselidyll

Ruhiges, rundenbasiertes Strategiespiel im Browser: eine Insel aus Sechseckfeldern bebauen und Tiere ansiedeln.
React, TypeScript, Three.js, Vite.

## Stand

Solo mit Tutorial, gegen 1 bis 4 Computergegner in vier Stufen und Online-Räume für 2 bis 5 Personen mit Einladungslink, nacheinander mit Zuschauen oder nebeneinander. 32 Tierarten, fünf Zusatzpakete, vier Landschaften, Profil mit Inselsammlung.
"Zusammen spielen" erscheint nur, wenn beim Bauen die Supabase-Adresse gesetzt ist.

## Starten

```sh
npm install
npm run dev              # Entwicklung (nur solo)
npm test                 # Regeln, Räume und komplette Partien testen
npm run build            # Website nach dist/
npm run build:function   # Serverfunktion nach supabase/functions/game/index.js bündeln

# Online-Modus ohne Supabase ausprobieren
npm run dev:server
VITE_LOCAL_SERVER=http://localhost:8790 npm run dev
```

## Supabase einrichten

1. Projekt anlegen und unter **Authentication** anonyme Anmeldungen erlauben.
2. `supabase/migrations/` ausführen (Tabellen, Rechte, Live-Updates).
3. Edge Function `game` aus `supabase/functions/game/index.js` bereitstellen, JWT-Prüfung eingeschaltet lassen.
4. Projektadresse und **öffentlichen** Schlüssel (publishable key) in `.env.production` eintragen. Der geheime Schlüssel gehört nie ins Repository.

## Auf GitHub Pages veröffentlichen

1. Projekt in ein öffentliches Repository auf den Branch `main` hochladen.
2. Unter **Settings → Pages** als Quelle **GitHub Actions** wählen.
3. Jeder weitere Push testet, baut und veröffentlicht automatisch.

## Aufbau

- `src/engine`: Regeln, Wertung, Tiererkennung und Computergegner, ohne Oberfläche; der Zustand ist reines JSON
- `src/online`: Räume, serverseitige Regelprüfung und Verbindung zu Supabase
- `src/scene`: 3D-Modelle und Szene
- `src/ui`: Oberfläche, Tierzeichnungen, Tutorial
