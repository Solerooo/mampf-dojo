# Dojo – Hinweise für Claude

Der Ordner, die Adresse und die Speicherschlüssel heißen aus technischen Gründen weiter `mampf-dojo` bzw. `mampfDojo.*`.
**Nicht umbenennen:** Sonst verlieren installierte Apps Adresse und Daten. In der Oberfläche heißt die App nur „Dojo“.

> **Dieses Projekt liegt nur im Ordner mampf-dojo. Niemals andere Projekte auf diesem Computer verändern.**
> Jeden Befehl nur in `~/mampf-dojo` ausführen, Pfade immer prüfen. Regelmäßig committen.

## Was ist das?
Persönliche All-around-PWA (UI komplett Deutsch): Gewohnheiten mit „Tag X von 66“, Level, Rang (Masken) und fünf Werten,
gezeichneter Körper mit Level pro Muskel, Krafttraining, Essensplan mit Einkauf und Budget, Lesen, Japanisch, Fokus-Uhr,
Tagebuch, Ziele und Einblicke. Läuft komplett offline.
Live: https://solerooo.github.io/mampf-dojo/ (GitHub Pages, Branch `main`, Root).

## Technik-Regeln (verbindlich)
- Vanilla HTML/CSS/JS, **kein Framework, kein Build-Schritt, keine CDNs/externen Schriften/Bilder**.
- `index.html` enthält die ganze App inline, gegliedert in Script-Blöcke:
  - `data-teil="daten"`: Zutaten (Nährwerte/Preise/Haltbarkeit), Basen, Rezepte, Texte/Sprüche/Erfolge
  - `data-teil="logik"`: Ernährung, Speicher, Prognose, Generator, XP/Spiel – **kein DOM-Zugriff!**
  - `data-teil="ui"`: Rendering, Events, Overlays, PWA
- `sw.js`: index.html network-first, Rest cache-first, Update-Banner über `SKIP_WAITING`.
- **Bei jeder Änderung Version erhöhen:** `APP_VERSION` in `index.html` UND `VERSION` in `sw.js` (gleich halten,
  `node tests/run.js` prüft das).
- Speicher: `localStorage` Key `mampfDojo.v1`, `SCHEMA_VERSION` + `migriere()`. Neue Felder → in `leererZustand()`
  ergänzen; Strukturänderungen → Migrationsschritt `if (v < N)` anhängen und `SCHEMA_VERSION` erhöhen.
- Keine persönlichen Daten ins Repo (alles bleibt im Browser des Nutzers).

## Design-System „Tusche“ (seit 2.0.0)
- Hellgrauer Grund, schwarze Tinte, tiefrote Tafeln mit abgeschnittenen Ecken (`clip-path`). **Rot ist der einzige Akzent.**
  Der Block „DOJO 2 – TUSCHE“ im `<style>` überschreibt die älteren Regeln davor. Dunkel: `:root[data-nacht]`.
  **Nie `prefers-color-scheme` benutzen:** Hell/Dunkel kommt nur aus der Einstellung in der App. Roter Text: `--rot-t`, rote Flächen: `--rot-a`.
  `tests/e2e.js` läuft im Dunkelmodus und misst auf jeder Seite den Kontrast (`lesbar`).
- Leiste unten: Heute, Essen, Training, Körper, Mehr (`TABS`). Alles Weitere steht mit Erklärung im Blatt „Mehr“ (`mehrSheet`).
- Schriften lokal: `Anton` (Überschriften, Zahlen, Knöpfe), `DMSerif` (Sprüche), `DelaSFX` nur für die japanischen Zeichen in
  der Oberfläche. Neue Kanji/Katakana in Knöpfen oder Kacheln → Schrift neu subsetten, sonst fehlen Zeichen.
- Überschriften mit `zieh()` (äußere Buchstaben gestreckt). Keine Emojis: `ohneBunt()` entfernt Bildzeichen aus den alten Texten.
- Bilder in `assets/bilder/`: Figuren (`hero, essen, training, arbeit, kopf, projekt, leben, schatten`), Masken in `assets/masken/` (siehe 2.9.0),
  Gewohnheiten `k-*`, Körper `vorn/hinten` + `zonen-*.png` (Muskelnummer × 16). Herkunft: design/PROMPTS.md.
  Jede Datei in `assets/` muss in `sw.js` → `DATEIEN` stehen, alle Bilder zusammen unter 900 KB (Test prüft beides).
- Körper: WebGL verformt die Zeichnung nach den Muskel-Leveln (`koerper.js`-Block, `KB…`), gezeigt wird eine 2D-Kopie.

## Spiel- und Lebenslogik
- **XP werden nie addiert, sondern immer aus den Einträgen berechnet** (`berechneSpielstand`), damit Rückgängig exakt stimmt.
- Muskel-Level: 1 + √(Reiz / 4,5); nach 7 Tagen Pause −1,2 % pro Tag. Startlevel in `Z.koerper.start`.
- Gewohnheiten: `Z.leben.routinen`, Katalog in `KATALOG`. Mengen steigen nach 5 geschafften Tagen (`pruefeStufen`) und sinken
  nach 7 verpassten. Jeder Tag wird in `Z.tage` festgehalten (`p` = geplant, `o` = geschafft).
- Fünf Werte (1–99): `werteStand`, −1 % pro Tag. Runde = 66 Tage.
- **Neu in 2.2.0** (Datenblock 1f, Logikblock 2f, eigener UI-Block vor dem Start): Japanisch-Kurs (`KURS`, `ZEICHEN`, `lektion(n)`,
  eine Lektion pro Tag, `kursTage` + Wiederholung in `kurs`), Tagesstart (`zeigeStart`), Tagesabschluss (`abendSheet`),
  das Wichtigste (`wichtig[tag]`), Kalorienlücke (`SCHNELL`), Wochenprüfungen (`PRUEFUNGEN`, aus Einträgen berechnet),
  Arbeits-Zähler (`arbeit[tag]`), Fotos (IndexedDB `dojoFotos`, nicht in der Backup-Datei, nur im Umzug), Rangaufstieg (`aufstiegSzene`, Canvas), Töne (WebAudio).
  Alle Felder liegen in `Z.leben`; neue Felder auch in `verschmelze()` ergänzen. XP-Werte: `LXP`, `PRUEFUNG_XP`.
- **Neu in 2.3.0, Essen scannen** (Datenblock 1g, Logikblock 2g, UI-Block „ESSEN SCANNEN“): `ESSEN_DB` (rund 580 Lebensmittel, Durchschnittswerte),
  `essenSuche`, `eigenesEssen`, `scanAuswerten`. Die Erkennung läuft im Browser mit `scan/` (TinyCLIP + ONNX Runtime, Lizenzen in `scan/LIZENZEN.md`).
  Modell und WASM lädt die Seite einmal in den Cache `dojo-scan-1`, der Service Worker fasst sie nicht an. Neues Modell → Cache-Namen hochzählen.
  `scan/woerter.bin` enthält je Eintrag von `ESSEN_DB` einen Vektor, **gleiche Reihenfolge**. Neue Lebensmittel: tools/scan-modell.md.
  Eigenes, Gelerntes und Zuletzt liegen in `Z.leben.essen`. In der Claude-Version schaut Claude auf das Foto (`scanMitClaude`).
- **Neu in 2.4.0, Mahlzeit eintippen:** `essenText(z, text)` liest „1,5 Kotelett mit 5-6 kleinen Kartoffeln“ und liefert Lebensmittel samt Menge, live beim Tippen
  (`essenVorschau`). `ESSEN_KURZ_ROH` legt fest, was kurze Wörter meinen, `ESSEN_STK` das Gewicht je Stück. Neue Fälle immer als Test in `tests/run.js` ergänzen.
  Kein Lookbehind in regulären Ausdrücken (ältere iPhones).
- **Neu in 2.5.0, Zutaten:** Synonyme mit `_` („saure_sahne“) gelten nur, wenn beide Wörter vorkommen. `essGrob` ordnet Unbekanntes nach dem letzten Wortteil ein und wird als
  „Mein Tipp“ gezeigt. `ESS_TROCKEN` (roh gewogen), `ESSEN_PACK` (Packung), `ESS_BELAG` (Honigbrot = Brot + Honig). Zutaten brauchen einen eigenen Eintrag, sonst landen sie beim Gericht.
- **Neu in 2.6.0, Einträge ändern:** `tagesEintraege(z, datum)` liefert alles, was für den Tag zählt (abgehakte Plan-Mahlzeiten und Extras). Die Liste „Heute gegessen“ muss immer
  dieselbe Summe zeigen wie `tagesUebersicht`. Extras haben ihre Menge in `m`, ältere nur im Text (`eintragMenge` liest beides). `slot.anteil` = gegessener Teil einer Plan-Mahlzeit.
  Entfernen läuft über `eintragWeg` und lässt sich rückgängig machen.
- **Neu in 2.7.0, Training:** `UEBUNGEN_ROH` (rund 120 Übungen, eine Zeile je Übung: Gruppe, Bereich, Eigenschaften, Muskelanteile, Technik-Tipp), `REIHEN` (leicht nach schwer),
  `PLAENE` (fertige Trainings), `ROTATION` (Wechsel an den Trainingstagen). Plan-IDs und Übungs-IDs nie umbenennen, der Verlauf hängt daran.
  `naechsterPlan` nimmt das Training, das am besten zu `PAUSE_TAGE` und Muskelkater (`Z.training.weh`) passt, `einheitHeute` lässt schmerzende Muskeln weg und füllt aus `ERSATZ` auf.
  Geänderte und eigene Trainings liegen in `Z.training.plaene`, eigene Übungen in `Z.training.eigene` (`meldeEigene` trägt sie in `UEBUNGEN` ein), Wiederholungsbereiche in `Z.training.bereich`.
  Alles davon läuft beim Laden durch `pruefeTraining`. Namen eigener Übungen immer mit `esc()` ausgeben.
- **Nachschlag (2.7.1):** `laufend.zu` zeigt auf eine beendete Einheit. `beendetEinheit` hängt die fertigen Sätze dort an, bis dahin zählt die alte Einheit unverändert weiter.
- **Neu in 2.8.0, Scrollen:** Vollbild-Feed zum Wischen statt Insta. Inhalte im Datenteil (`SC_JP`, `SC_ZITATE`, `SC_ANSAGEN`, `SC_WISSEN`, `SC_LESEN`), **Reihenfolge nie ändern, nur hinten anhängen**
  (Kennung = Buchstabe + Nummer, daran hängen Gemerktes und gelernte Sätze). Jedes Zitat braucht eine echte Quelle, Unsicheres steht als „zugeschrieben“ da.
  `scNaechste` mischt nach `SC_MUSTER`, mit jedem gelesenen Stück kommen mehr lange Texte. Nach 24 Karten kommt eine Pause. XP gibt es fürs Lesen, Stillhalten und Antworten, **nie fürs Wischen**.
  Stand in `Z.leben.scroll` (`pruefeScroll`, `mischeScroll`). Klassen im Feed beginnen mit `sc-`. Zeichnungen liegen in `assets/scroll/` (720 × 1280, unteres Drittel dunkel für den Text) und im eigenen
  Cache `dojo-scroll-1`, der Updates übersteht. Ersetzt du ein Bild, `ZEICHNUNGEN` in `sw.js` hochzählen.
- **Neu in 2.9.0, Masken:** Jedes Level von 1 bis 50 hat eine eigene Maske (`assets/masken/m01.webp` bis `m50.webp`, 440 × 440, durchsichtig). Zehn Ränge (`RAENGE`) mit je fünf Stufen I bis V,
  `MASKEN_NEU` sagt, was neu ist. `rangInfo(level)`, `maskeNr(level)`, `maske(level, klasse)`. Nach Level 50 bleibt die letzte Maske („Legende V +3“). Die XP je Level sind unverändert.
  `aufstiegSzene(level, neu)`: neuer Rang = alte Maske zerspringt, neue Stufe = alte Maske glüht auf und kommt ausgebaut zurück. Die Masken liegen wie die Scroll-Bilder im Cache `dojo-scroll-1`,
  die nächste wird vorgeladen (`maskeVorladen`). Gesperrte Masken zeigt die Leiter nur als Umriss.
- **Neu in 2.10.0, Athletenplan:** `PROGRAMME` (athlet: O1, TB, SK, HX an Mo, Di, Do, Sa; muskeln: O1, BG, O2), gewählt in `training.programm`; ein eigener `rotation` geht vor. Alte Stände stellt `neuesProgramm` um und friert vorher alle alten Wochenziele in `training.ziele` ein, sonst gingen gewonnene Wochen nachträglich verloren.
  Pläne: `'id:4'` = vier Sätze (`soll`, im Comeback einer weniger), `'@1'`/`'@2'` = Übung der aktuellen Stufe des Fokus-Skills, aufgelöst nur in `planVon`. `SKILLS`: Stufen `[Übung, Menge in einem Satz]`, `skillStand` liest sie aus den Einheiten, „Kann ich schon“ steht in `training.skills.kann` und gibt keine XP. Reihenfolge der Stufen nie ändern.
  Übungen mit Flag `d` zählen in Metern (`U.meter`), immer `zaehltIn(U)` und `hoechstens(U)` benutzen. `athletStand` = Sätze der Woche je Fähigkeit (`GUETE`). Ein Hyrox-Kurs ab 30 Minuten zählt als HX-Tag und als Beintraining (`spaeter`).
- **Neu in 2.10.0, Form:** `formStand` zeigt auf der Körper-Seite, was gerade abbaut, was als Nächstes dran ist, und das Gewicht mit Eingabe. Muskeln (ab Tag 8) und die fünf Werte sinken, XP, Level und Masken nie.
- **Neu in 2.11.0, Übungen vormachen:** Script-Block `data-teil="figur"` mit `FIGUR` (Gelenkfigur auf Canvas, keine Videos). Jede Übung in `UEBUNGEN` braucht eine Szene in `SZ`, der Test prüft das. Szene = Haltungen `P(hx, hy, neigung, arm, bein, mehr)` mit Dauer `d`, Halten `h`, Kurve `e`, oder `f(phase)` für Läufe. Arm und Bein: `T` Ziel im Raum, `R` Ziel ab Schulter, `K` Hand am Kopf, `W`/`V` Winkel zum Körper/Raum, `kn` Gelenk direkt. `v: 1` = von vorn, `hinten`/`mitte`/`vorn` = Geräte.
  Oberfläche: `fig(id, lauf)` liefert die Zeichenfläche, ein MutationObserver findet neue, bewegt wird nur, was sichtbar ist (`data-lauf`). Große Ansicht `uebungZeigen(id)` (`#ueb`). Bei „Bewegung reduzieren“ startet sie angehalten. Nach Änderungen an Szenen immer als Bilderbogen ansehen.
- **Nach einer Zahleneingabe nie im `change`-Ereignis neu zeichnen:** Der Tipp auf den nächsten Knopf geht sonst verloren. Werte an Ort und Stelle auffrischen (`mahlZahlen`).
- **`.nojekyll` nicht löschen:** Die Seite ist fertig gebaut, GitHub Pages soll sie direkt ausliefern statt über Jekyll.
- **Icon und Name:** iOS ändert beides an einer abgelegten Web-App nie. Dafür gibt es `umzugSheet` (Stand kopieren, neu ablegen, Stand einfügen).
- Vollbild-Ebenen heißen `.vollbild` (Klasse `.voll` ist für breite Knöpfe vergeben). Uhrzeit immer über `stunde()` lesen (Tests setzen `UI.stundeTest`).
- Apple Health: nur über einen Kurzbefehl und die Zwischenablage (`leseHealth`), Web-Apps haben keinen direkten Zugriff.
- Backup-Import führt zusammen (`verschmelze`), es geht nichts verloren.
- Läuft die Seite als Artefakt in Claude, speichert `SYNC` dort; auf GitHub Pages bleibt alles lokal.

## Daten-Konventionen
- Rezeptwerte (kcal, Protein, Kosten) werden **aus der Zutatentabelle berechnet** – nie von Hand eintragen.
- Rezept-Zutaten: `[[zutatId, menge], …]` in der Einheit der Zutat (g/ml/Stk).
- Hauptmahlzeiten (Frühstück/Mittag/Abend) 500–800 kcal, Snacks/Shakes 300–500 kcal (Test prüft das).
- **Küche: Herd + Heißluftfritteuse, KEIN Backofen.** Mikrowelle nur optional – immer eine Pfannen/Topf-Alternative nennen.
- Keine Tiefkühlware (kein Gefrierfach). `haltbarRohTage` = Tage ab Einkauf (Einkaufstag = Tag 1).
- Gekochtes max. 3 Tage, Meal-Prep max. 3 Portionen. Basis-Ketten über `basisId` + `BASEN`.
- Schärfe > 1 braucht `mildVersion` (Standard: max. Schärfe 1). `magenschonend` nur ohne Reizfaktoren.
- Premium = Rezept mit ≥ 75 g Steak/Lachs/Räucherlachs.

## Generator (Kurzfassung)
Simulated Annealing über 7×5 Slots, Strafpunkte in `bewertePlan()`:
harte Regeln (kcal ±5 %, Protein ≥ 90 %, Frische, Chill-Tage Aufwand ≤ 1, max. 3× pro Gericht, Magen,
Budget) mit steigendem Gewicht (`GEN.hartStart` → `GEN.hartEnde`), weiche Kriterien (Kosten, Premium 2–3,
Abwechslung, Reste-Bonus, Angebote). Tagesabhängige Rezept-Pools verhindern Frische-Verstöße.
Danach `poliere()`, Budget-Reparatur und Sicherheitsnetz-Neustarts. Portionsfaktor pro Tag (0,75–1,35).
Parameter in `GEN` – nach Änderungen immer `node tests/run.js` laufen lassen (50 Wochen).

## Testen
- `node tests/run.js` – Daten-Checks, Generator 50×, Prognose, XP/Rückgängig, Speicher/Migration, Export/Import.
  Härtetest: `WOCHEN=150 node tests/run.js`.
- `tests/e2e.js` – Klick-Test in echtem Chromium bei 390 px (Playwright, nicht im Repo installiert):
  `PLAYWRIGHT_PFAD=/pfad/node_modules/playwright SHOTS=/tmp/shots node tests/e2e.js`
  (gegen live: `BASIS=https://solerooo.github.io/mampf-dojo/ OHNE_UPDATE=1 …`).
- `tests/update-live.js` – echter Update-Weg gegen GitHub Pages (Phase `installieren` vor, `pruefen <version>` nach dem Push).
- Hinweis: Der eingebaute Vorschau-Browser der Desktop-App kann keine Service Worker registrieren – SW/Offline mit
  Playwright testen.
- Lokaler Server: `node tools/devserver.js` → http://localhost:8777 (eigener Port!). Bei 390 px Breite durchklicken.
- Test-Datum: `?datum=2026-10-20` an die URL hängen (simuliert einen anderen Tag).
- Icons: `python3 tools/erzeuge-icons.py` (Pillow), Hörnermaske auf Rot.

## Veröffentlichen
`git push` auf `main` → GitHub Pages aktualisiert sich automatisch. Vorher Version erhöhen, sonst kommt das
Update-Banner nicht.
