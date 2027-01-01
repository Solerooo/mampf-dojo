// Automatische Tests für Dojo (ohne Zusatzpakete): node tests/run.js
// Prüft Datenbank, Generator (50 Wochen), Prognose, XP, Speicher, Kalibrierung, Tauschen, Training.
'use strict';
const fs = require('fs');
const path = require('path');
const { ladeApp } = require('./lade-app.js');
const A = ladeApp();

const nurId = q => q.split(':')[0], bekannt = q => /^@[12]$/.test(nurId(q)) || !!A.UEBUNGEN[nurId(q)];
let ok = 0, fehler = 0;
function pruefe(bed, text, detail) {
  if (bed) { ok++; if (process.env.LAUT) console.log('  ✅ ' + text); }
  else { fehler++; console.log('  ❌ ' + text + (detail ? ' → ' + detail : '')); }
}
function abschnitt(t) { console.log('\n' + t); }
function profil(extra) {
  const z = A.leererZustand();
  z.profil = Object.assign({}, A.PROFIL_STANDARD, { name: 'Test', alter: 25, geschlecht: 'm', aktivitaet: 1.55, einkaufstag: 6 }, extra || {});
  return z;
}

/* ------------------------------------------------------------------ */
abschnitt('1) Rezeptdatenbank & Zutaten');
const R = A.REZEPTE, anz = m => R.filter(r => r.mahlzeit === m).length;
pruefe(R.length >= 70, `mind. 70 Rezepte (${R.length})`);
pruefe(anz('fruehstueck') >= 16, `mind. 16 Frühstück (${anz('fruehstueck')})`);
pruefe(anz('mittag') >= 20, `mind. 20 Mittag (${anz('mittag')})`);
pruefe(anz('abend') >= 20, `mind. 20 Abend (${anz('abend')})`);
pruefe(anz('snack') >= 14, `mind. 14 Snacks/Shakes (${anz('snack')})`);
pruefe(R.filter(r => r.aufwand === 0).length >= 20, `mind. 20 Rezepte ohne Kochen (${R.filter(r => r.aufwand === 0).length})`);
const alleVersionen = R.concat(Object.values(A.REZEPT_MILD));
const ausserhalb = alleVersionen.filter(r => r.mahlzeit === 'snack' ? (r.kcal < 300 || r.kcal > 500) : (r.kcal < 500 || r.kcal > 800));
pruefe(!ausserhalb.length, 'Portionsgrößen: Haupt 500–800, Snack 300–500 kcal', ausserhalb.map(r => r.id + (r.istMild ? '(mild)' : '') + ':' + r.kcal).join(', '));
const felder = ['id', 'name', 'emoji', 'mahlzeit', 'kueche', 'kcal', 'protein', 'zeitMin', 'kosten', 'fancy', 'premium', 'schaerfe', 'magenschonend', 'aufwand', 'abwasch', 'mealPrepPortionen', 'haltbarTage', 'basisId', 'variante', 'mildVersion', 'zutaten', 'schritte'];
pruefe(R.every(r => felder.every(f => f in r)), 'alle Pflichtfelder vorhanden');
pruefe(R.every(r => r.zutaten.every(z => z.name && z.menge > 0 && z.einheit && z.abteilung)), 'Zutaten mit name/menge/einheit/abteilung');
pruefe(R.every(r => r.schritte.length >= 3), 'jedes Rezept hat mind. 3 Schritte');
pruefe(R.every(r => r.schaerfe >= 0 && r.schaerfe <= 3 && r.aufwand >= 0 && r.aufwand <= 2), 'Schärfe 0–3, Aufwand 0–2');
pruefe(R.every(r => r.haltbarTage <= 3 && r.mealPrepPortionen >= 1 && r.mealPrepPortionen <= 3), 'gekocht max. 3 Tage, Meal-Prep max. 3 Portionen');
const scharfOhneMild = R.filter(r => r.schaerfe > 1 && !(A.REZEPT_MILD[r.id] && A.REZEPT_MILD[r.id].schaerfe <= 1));
pruefe(!scharfOhneMild.length, 'scharfe Gerichte haben eine Mild-Version', scharfOhneMild.map(r => r.id).join(', '));
pruefe(R.every(r => !r.magenschonend || r.reiz.length === 0), 'magenschonend nur ohne Reizfaktoren');
const texte = r => [r.name].concat(r.schritte, r.tipps || []).join(' ');
const mitOfen = R.filter(r => /backofen|\bofen\b|ofenkartoffel|aufs blech|umluft|auflaufform|kastenform/i.test(texte(r)));
pruefe(!mitOfen.length, 'kein Backofen nötig (nur Herd + Heißluftfritteuse)', mitOfen.map(r => r.id).join(', '));
const nurMikrowelle = R.filter(r => r.schritte.concat(r.tipps || []).some(t => /mikrowelle/i.test(t) && !/oder/i.test(t)));
pruefe(!nurMikrowelle.length, 'Mikrowelle immer mit Pfannen-/Topf-Alternative', nurMikrowelle.map(r => r.id).join(', '));
pruefe(A.ZUTATEN.every(z => z.tiefkuehl === false && !/\bTK\b|tiefgek/i.test(z.name)), 'keine Tiefkühlware');
pruefe(A.ZUTATEN.every(z => z.kcal >= 0 && z.protein >= 0 && z.preis > 0 && z.packung > 0 && z.haltbarRohTage > 0), 'Zutaten: Nährwerte, Preis, Packung, Haltbarkeit');
pruefe(A.ZUTATEN.filter(z => ['haehnchen', 'hack', 'lachs', 'himbeeren', 'spinat', 'salat'].includes(z.id)).every(z => z.haltbarRohTage <= 4), 'Empfindliches (Hack, Fisch, Hähnchen, Beeren, Salat) kurz haltbar');
pruefe(new Set(R.map(r => r.kueche)).size >= 10, `mind. 10 Länderküchen (${new Set(R.map(r => r.kueche)).size})`);
pruefe(R.filter(r => r.basisId).length >= 10, 'Basis-Ketten vorhanden');
pruefe(R.filter(r => r.premium).length >= 3, 'Premium-Gerichte vorhanden');
const anzSprueche = Object.values(A.SPRUECHE).reduce((s, l) => s + l.length, 0);
pruefe(anzSprueche >= 25, `mind. 25 Sprüche (${anzSprueche})`);
pruefe(A.ERFOLGE.length >= 25, `mind. 25 Erfolge (${A.ERFOLGE.length})`);
pruefe(new Set(A.ERFOLGE.map(e => e.id)).size === A.ERFOLGE.length, 'Erfolg-IDs eindeutig');
pruefe(A.RAENGE.map(r => r.name).join('|') === 'Namenlos|Schüler|Wanderer|Oni|Ronin|Eiserner|Todesblume|Drache|Schatten|Legende', 'Ränge vollständig');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const wurzel = path.join(__dirname, '..');
const bilderImCode = [...new Set((html.match(/const MASKOTTCHEN_BILDER = \{([^}]*)\}/) || [, ''])[1].match(/'([a-z]+)'/g) || [])].map(x => x.replace(/'/g, ''));
const bild = n => fs.existsSync(path.join(wurzel, 'assets/bilder', n + '.webp'));
pruefe(A.BOSSE.every(b => bild(b.bild)) && A.WEGE.every(w => bild(w.bild)), 'Bilder für Boss und Bereiche vorhanden');
pruefe(A.MASKEN === 50 && A.RAENGE.every((x, i) => x.abLevel === i * 5 + 1 && x.kanji && x.text) && new Set(A.MASKEN_NEU).size === 50 && Array.from({ length: 50 }, (_, i) => `assets/masken/m${String(i + 1).padStart(2, '0')}.webp`).every(f => fs.existsSync(path.join(wurzel, f))), '50 Level, 50 Masken, zu jeder ein Satz');
pruefe(A.KATALOG.every(k => bild('k-' + k.bild) && Object.keys(k.werte).every(w => A.WERTE.some(x => x.id === w))) && Object.values(A.WEG_BILD).every(b => bild('k-' + b)), 'jede Gewohnheit hat ein Bild und bekannte Werte');
const swText = fs.readFileSync(path.join(wurzel, 'sw.js'), 'utf8');
const assetDateien = [];
(function sammle(d) { for (const f of fs.readdirSync(path.join(wurzel, d))) { const r = d + '/' + f; if (fs.statSync(path.join(wurzel, r)).isDirectory()) sammle(r); else if (!f.endsWith('.txt')) assetDateien.push(r); } })('assets');
const scrollBilder = assetDateien.filter(f => f.startsWith('assets/scroll/')), maskenBilder = assetDateien.filter(f => f.startsWith('assets/masken/')), grundDateien = assetDateien.filter(f => !/^assets\/(scroll|masken)\//.test(f));
pruefe(grundDateien.every(f => swText.includes("'./" + f + "'")), 'Service Worker cacht alle Bilder & Schriften (offline)', grundDateien.filter(f => !swText.includes("'./" + f + "'")).join(', '));
const swListe = (swText.match(/const DATEIEN = \[([\s\S]*?)\];/) || [, ''])[1].match(/'\.\/([^']+)'/g) || [];
pruefe(swListe.every(x => { const f = x.slice(3, -1); return f === '' || fs.existsSync(path.join(wurzel, f)); }), 'alle Dateien der Service-Worker-Liste existieren');
const scBytes = scrollBilder.reduce((s, f) => s + fs.statSync(path.join(wurzel, f)).size, 0); pruefe(/dojo-scroll-\d/.test(swText) && swText.includes('(scroll|masken)') && !swText.includes("'./assets/scroll") && scBytes < 4200 * 1024, `Zeichnungen zum Scrollen im eigenen Speicher (${scrollBilder.length} Bilder, ${Math.round(scBytes / 1024)} KB)`); const mkBytes = maskenBilder.map(f => fs.statSync(path.join(wurzel, f)).size); pruefe(maskenBilder.length === 50 && Math.max(...mkBytes) < 60 * 1024, `Masken im eigenen Speicher (${Math.round(mkBytes.reduce((a, b) => a + b) / 1024)} KB, die größte ${Math.round(Math.max(...mkBytes) / 1024)} KB)`);
const bildBytes = grundDateien.filter(f => f.endsWith('.webp')).reduce((s, f) => s + fs.statSync(path.join(wurzel, f)).size, 0);
pruefe(bildBytes < 900 * 1024, `Bilder zusammen klein genug fürs Handy (${Math.round(bildBytes / 1024)} KB < 900 KB)`);
pruefe(!/fonts\.googleapis|fonts\.gstatic/.test(html) && fs.existsSync(path.join(wurzel, 'assets/fonts/Bangers-OFL.txt')), 'Schriften lokal mit OFL-Lizenz');
pruefe(!/https?:\/\/(cdn|fonts|unpkg|cdnjs)/.test(html) && !/<script[^>]+src=/.test(html) && !/<link[^>]+stylesheet/.test(html), 'keine CDNs/externen Skripte/Schriften');

/* ------------------------------------------------------------------ */
abschnitt('2) Version');
const swVersion = (fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8').match(/const VERSION = '([^']+)'/) || [])[1];
pruefe(!/prefers-color-scheme/.test(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')), 'Farben hängen nicht am Dunkelmodus des Handys');
pruefe(swVersion === A.APP_VERSION, `APP_VERSION (${A.APP_VERSION}) = sw.js VERSION (${swVersion})`);
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'dojo.webmanifest'), 'utf8'));
pruefe(manifest.icons.some(i => i.purpose === 'maskable') && manifest.icons.some(i => i.sizes === '512x512') && manifest.icons.some(i => i.sizes === '192x192'), 'Manifest: Icons 192/512 + maskable');
pruefe(manifest.icons.every(i => fs.existsSync(path.join(__dirname, '..', i.src))), 'Manifest: alle Icon-Dateien existieren');

/* ------------------------------------------------------------------ */
abschnitt('3) Generator: 50 Wochen');
const N = +(process.env.WOCHEN || 50);
const starts = ['2026-10-17', '2026-10-19', '2026-10-21', '2026-11-05', '2026-12-12'];
let premiumOk = 0, sumKosten = 0, msGesamt = 0;
const verstoesse = {};
const merke = (k, info) => { (verstoesse[k] = verstoesse[k] || []).push(info); };
for (let i = 0; i < N; i++) {
  const z = profil();
  const start = starts[i % starts.length];
  const t0 = Date.now();
  const w = A.generiereWoche(z, { start, seed: 500 + i });
  msGesamt += Date.now() - t0;
  const An = A.analysiereWoche(w);
  const zz = A.ziele(z);
  An.tage.forEach((t, ti) => {
    if (Math.abs(t.kcal - zz.kcal) / zz.kcal > 0.05) merke('kcal ±5 %', `#${i} Tag ${ti}: ${t.kcal}`);
    if (t.protein < zz.protein * 0.9) merke('Protein ≥ 90 %', `#${i} Tag ${ti}: ${t.protein}`);
    if (t.reiz > 1) merke('Magen: max. 1 reizendes Gericht/Tag', `#${i} Tag ${ti}`);
  });
  if (w.einkauf.kostenPlan > w.budget) merke('Budget', `#${i}: ${w.einkauf.kostenPlan} > ${w.budget}`);
  if (An.frisch.length) merke('Haltbarkeit roh', `#${i}: ` + An.frisch.map(f => f.zutat + '@' + f.tag).join(','));
  w.tage.forEach((t, ti) => t.slots.forEach((s, si) => {
    const r = A.rezeptVon(s.rid, s.mild), inf = An.slotInfo[ti][si];
    if (r.schaerfe > z.profil.maxSchaerfe) merke('Schärfe ≤ 1', `#${i} ${r.id}`);
    if (inf.rest && tiDiff(w, inf.kochDatum, t.datum) >= r.haltbarTage) merke('Haltbarkeit gekocht', `#${i} ${r.id}`);
    if (inf.portionen > 3) merke('Meal-Prep max. 3 Portionen', `#${i} ${r.id}`);
    if (r.zutaten.some(x => A.ZUTAT[x.id].tiefkuehl)) merke('keine Tiefkühlware', r.id);
  }));
  for (const [rid, n] of Object.entries(An.rCount)) if (n > 3) merke('max. 3× pro Gericht', `#${i} ${rid}: ${n}`);
  const chill = w.tage.filter(t => t.chill);
  if (chill.length !== 2) merke('2 Chill-Tage', `#${i}: ${chill.length}`);
  w.tage.forEach((t, ti) => { if (t.chill && An.slotInfo[ti].some(x => x.aufwand > 1)) merke('Chill-Tage Aufwand 0–1', `#${i} Tag ${ti}`); });
  if (w.tage.slice(0, 2).some(t => t.chill)) merke('Koch-Tage direkt nach dem Einkauf', `#${i}`);
  if (An.premium >= 2 && An.premium <= 3) premiumOk++;
  sumKosten += w.einkauf.kostenPlan;
  // Einkaufsliste deckt den Bedarf, sortiert nach Abteilung
  const ord = w.einkauf.items.map(it => A.ABTEILUNGEN.findIndex(a => a.id === A.ZUTAT[it.id].abteilung));
  if (ord.some((o, k) => k && o < ord[k - 1])) merke('Einkaufsliste nach Abteilung sortiert', `#${i}`);
  if (w.einkauf.items.some(it => it.kaufMenge + it.bestand < it.menge * 0.97 - 1)) merke('Packungen decken Bedarf', `#${i}`);
}
function tiDiff(w, a, b) { return A.tageZwischen(a, b); }
for (const regel of ['kcal ±5 %', 'Protein ≥ 90 %', 'Budget', 'Haltbarkeit roh', 'Haltbarkeit gekocht', 'Schärfe ≤ 1', 'max. 3× pro Gericht',
  '2 Chill-Tage', 'Chill-Tage Aufwand 0–1', 'Koch-Tage direkt nach dem Einkauf', 'Magen: max. 1 reizendes Gericht/Tag', 'Meal-Prep max. 3 Portionen',
  'keine Tiefkühlware', 'Einkaufsliste nach Abteilung sortiert', 'Packungen decken Bedarf']) {
  const v = verstoesse[regel] || [];
  pruefe(!v.length, `${regel}: ${N - new Set(v.map(x => x.split(' ')[0])).size}/${N} Wochen ok`, v.slice(0, 4).join(' | '));
}
pruefe(premiumOk >= N * 0.9, `2–3 Premium-Gerichte in ${premiumOk}/${N} Wochen (mind. 90 %)`);
console.log(`  ℹ️  Ø Wochenkosten ${(sumKosten / N).toFixed(2)} € (Budget ${A.wochenbudget(profil().profil).toFixed(2)} €), Ø ${Math.round(msGesamt / N)} ms pro Woche`);

/* ------------------------------------------------------------------ */
abschnitt('4) Prognose');
{
  const z = profil();
  const p = z.profil;
  const ziel = A.simulierePrognose(p, 62, 72, 'ziel');
  pruefe(ziel.status === 'ok' && ziel.wochen > 25 && ziel.wochen < 30, `180 cm, 62→72 kg, +400 kcal: ${ziel.wochen.toFixed(1)} Wochen (≈ halbes Jahr)`);
  const fix = A.simulierePrognose(p, 62, 72, 'fix', A.ziele(z).kcal);
  pruefe(fix.status === 'ok' && fix.wochen > ziel.wochen, `Feste kcal: länger, weil TDEE mitwächst (${fix.wochen.toFixed(1)} Wochen)`);
  const defizit = A.simulierePrognose(p, 62, 72, 'fix', 2300);
  pruefe(defizit.status === 'defizit' && defizit.verlauf.length === 0, 'Unter TDEE: keine Prognose ins Minus');
  const plateau = A.simulierePrognose(p, 62, 72, 'fix', 2600);
  pruefe(plateau.status === 'plateau' && plateau.plateauKg < 72 && plateau.plateauKg > 62, `Plateau erkannt (${plateau.plateauKg.toFixed(1)} kg)`);
  pruefe(Math.round(A.grundumsatz(p, 62)) === 1625 && Math.round(A.tdee(p, 62)) === 2519, 'Mifflin-St-Jeor × 1,55 korrekt (1625 / 2519 kcal)');
  pruefe(A.proteinZiel(62) === 112, 'Protein 1,8 g/kg');
  pruefe(Math.abs(A.wochenbudget(p) - 250 * 12 / 52) < 1e-9, 'Wochenbudget = Monat × 12 / 52');
}

/* ------------------------------------------------------------------ */
abschnitt('5) XP, Streak, Level, Rückgängig');
{
  const z = profil();
  const h = A.heute();
  const w = A.generiereWoche(z, { start: A.addTage(h, -2), seed: 1 });
  z.wochen.push(w);
  const xp0 = A.berechneSpielstand(z).xp;
  w.tage[0].slots.forEach(s => { s.gegessen = true; });
  const sp1 = A.berechneSpielstand(z);
  pruefe(sp1.proTag[w.tage[0].datum].zielErreicht && sp1.proTag[w.tage[0].datum].alle5, 'Tag 1: Ziel + alle 5');
  const tag1 = sp1.xp;
  w.tage[1].slots.forEach(s => { s.gegessen = true; });
  const sp2 = A.berechneSpielstand(z);
  pruefe(sp2.proTag[w.tage[1].datum].mult === 1.1, 'Streak-Bonus +10 % am 2. Tag');
  w.tage[1].slots[4].gegessen = false;
  const sp3 = A.berechneSpielstand(z);
  w.tage[1].slots[4].gegessen = true;
  pruefe(A.berechneSpielstand(z).xp === sp2.xp && sp3.xp < sp2.xp, 'Rückgängig zieht XP exakt ab (inkl. Boni)');
  pruefe(A.levelAusXP(0) === 1 && A.levelAusXP(499) === 1 && A.levelAusXP(500) === 2 && A.levelAusXP(1500) === 3, 'Level n braucht 500 × n XP');
  pruefe(A.rangFuer(20).name === 'Oni' && A.rangFuer(30).name === 'Eiserner' && A.rangInfo(1).voll === 'Namenlos I' && A.rangInfo(5).voll === 'Namenlos V' && A.rangInfo(6).voll === 'Schüler I' && A.rangInfo(50).voll === 'Legende V' && A.rangInfo(53).voll === 'Legende V +3' && A.maskeNr(0) === 1 && A.maskeNr(99) === 50, 'Ränge nach Level, jede Stufe aufsteigend');
  pruefe(Array.from({ length: 50 }, (_, i) => A.rangInfo(i + 1)).every((x, i) => x.i === Math.floor(i / 5) && x.stufe === A.STUFEN[i % 5] && x.neu === A.MASKEN_NEU[i]) && ['level5', 'level10', 'level20'].map(id => A.ERFOLGE.find(e => e.id === id).name).join() === 'Maske: Namenlos V,Maske: Schüler V,Maske: Oni V', 'jede Stufe hat ihre Maske, Erfolge nennen sie');
  // Kappe bei 110 %
  const e = { kcalListe: [5000], kcal: 5000, protein: 0, ziel: { kcal: 2900, protein: 112 }, slotAnzahl: 5, gegessen: 1 };
  pruefe(Math.round(A.tagesXPRoh(e).mahlXP) === 319, 'XP zählen nur bis 110 % des Tagesziels');
  // Einkauf & Gewicht
  const vorher = A.berechneSpielstand(z).xp;
  w.einkauf.erledigt = true;
  pruefe(A.berechneSpielstand(z).xp - vorher === 150, 'Wocheneinkauf +150 XP');
  z.gewichte.push({ id: 'g1', datum: h, kg: 63 });
  pruefe(A.berechneSpielstand(z).xp - vorher === 150 + 30 + 100, 'Gewicht +30, neues Höchstgewicht +100');
  const b = A.bossStatus(w, A.tagesUebersicht(z));
  pruefe(b.hp === w.tage.reduce((s, t) => s + t.zielKcal, 0) && b.schaden > 0, 'Boss-HP = Wochen-Kalorienziel, Schaden = gegessene kcal');
  pruefe(xp0 === 0 && tag1 > 400, 'XP startet bei 0, voller Tag ≈ 500 XP');
  const neu = A.pruefeErfolge(z, A.berechneSpielstand(z));
  pruefe(neu.some(x => x.id === 'erster_bissen') && neu.some(x => x.id === 'einkauf1'), 'Erfolge werden freigeschaltet');
}

/* ------------------------------------------------------------------ */
abschnitt('6) Kein-Bock, Magen-Tag, Tauschen');
{
  const z = profil();
  const h = A.heute();
  z.wochen.push(A.generiereWoche(z, { start: A.addTage(h, -1), seed: 77 }));
  const kand = A.ersatzKandidaten(z, 0, 1, 2, 'tausch');
  pruefe(kand.some(k => !k.nichtGekauft), `Tauschen findet Alternativen mit Einkaufs-Zutaten (${kand.filter(k => !k.nichtGekauft).length})`);
  const erg = A.tauscheTag(z, 0, 1, 'keinbock');
  const An = A.analysiereWoche(z.wochen[0]);
  pruefe(An.slotInfo[1].every(x => x.aufwand <= 1), `Kein-Bock: alle Mahlzeiten Aufwand 0–1 (${erg.getauscht} getauscht)`);
  pruefe(z.log[z.wochen[0].tage[1].datum].keinBock === true, 'Kein-Bock-Tag wird gemerkt (Lazy Legend)');
  A.tauscheTag(z, 0, 1, 'magen');
  pruefe(z.wochen[0].tage[1].slots.every(s => A.rezeptVon(s.rid, s.mild).magenschonend), 'Magen-Tag: alles magenschonend');
  const kcal = z.wochen[0].tage[1].slots.reduce((s, x) => s + x.kcal, 0);
  pruefe(Math.abs(kcal - z.wochen[0].tage[1].zielKcal) / z.wochen[0].tage[1].zielKcal < 0.12, `Magen-Tag: kcal bleiben ähnlich (${kcal})`);
}

/* ------------------------------------------------------------------ */
abschnitt('7) Speicher, Migration, Export/Import');
{
  const z = profil();
  z.wochen.push(A.generiereWoche(z, { start: '2026-10-17', seed: 3 }));
  z.gewichte.push({ id: 'g', datum: '2026-10-18', kg: 62.5 });
  const json = A.exportiereDaten(z);
  const zurueck = A.importiereDaten(json);
  pruefe(JSON.stringify(zurueck) === JSON.stringify(A.migriere(JSON.parse(JSON.stringify(z)))), 'Export → Import: identisch');
  let wurf = false;
  try { A.importiereDaten('{"hallo":1}'); } catch (e) { wurf = true; }
  pruefe(wurf, 'Import lehnt fremde Dateien ab');
  const alt = A.migriere({ profil: { alter: 30 }, wochen: [] });
  pruefe(alt.schema === A.SCHEMA_VERSION && Array.isArray(alt.gewichte) && alt.profil.groesse === 180, 'Migration ergänzt fehlende Felder (Schema 0 → aktuell)');
  pruefe(A.migriere(null).wochen.length === 0 && A.migriere('kaputt').schema === A.SCHEMA_VERSION, 'Kaputte Daten → leerer Zustand');
  pruefe(A.ladeZustand().profil === null, 'Start ohne Speicher funktioniert');
}

/* ------------------------------------------------------------------ */
abschnitt('8) Kalibrierung & Zu-schnell-Warnung');
{
  const z = profil();
  const h = A.heute();
  // 21 Tage je 3300 kcal gegessen, Gewicht steigt 0,8 kg/Woche → echter Verbrauch niedriger als Formel
  for (let i = 1; i <= 21; i++) z.log[A.addTage(h, -i)] = { extras: [{ id: 'x' + i, kcal: 3300, protein: 120 }] };
  [21, 14, 7, 1].forEach(t => z.gewichte.push({ id: 'g' + t, datum: A.addTage(h, -t), kg: 62 + (21 - t) * 0.8 / 7 }));
  const k = A.pruefeKalibrierung(z);
  pruefe(k && k.delta < 0 && k.delta >= -150, `Kalibrierung korrigiert TDEE geglättet (max. ±150): ${k && k.delta} kcal`);
  pruefe(A.nimmtZuSchnellZu(z), 'Mehr als 0,5 kg/Woche wird erkannt');
  const zielVor = A.ziele(z).kcal;
  A.wendeKalibrierungAn(z, k);
  pruefe(A.ziele(z).kcal < zielVor, 'Tagesziel wird angepasst');
  pruefe(A.pruefeKalibrierung(z) === null, 'Höchstens einmal pro Woche');
}


/* ------------------------------------------------------------------ */
abschnitt('9) Training: XP, Rekorde, Schatten-Ich, Doppel-Combo, Migration');
{
  const h = A.heute(), tag = n => A.addTage(h, n), mo = A.montagVon(h);
  const einheit = (id, datum, plan, kg, saetze, wdh) => ({ id, plan, datum, start: 1, ende: 2, uebungen: A.PLAENE[plan].uebungen.map(u => ({ id: u, saetze: Array.from({ length: saetze }, () => ({ kg, wdh: wdh || 8, ok: true })) })) });
  pruefe(Object.values(A.PLAENE).every(p => p.uebungen.every(bekannt)), 'Pläne nutzen nur bekannte Übungen');
  pruefe(A.FORMEN.length === A.RAENGE.length && A.FORMEN.every((f, i) => f.abLevel === A.RAENGE[i].abLevel), 'jeder Rang hat eine Form');
  pruefe(Object.values(A.HYPE_BILDER).every(b => fs.existsSync(path.join(__dirname, '..', 'assets/bilder', b.datei + '.webp'))), 'alle Szenenbilder vorhanden');
  pruefe(A.HYPE_SZENEN.every(s => s.every(x => A.HYPE_BILDER[x[2]])), 'Hype-Szenen nutzen nur bekannte Bilder');
  let z = profil();
  const leer = A.berechneSpielstand(z).xp;
  pruefe(leer === 0 && A.berechneSpielstand(z).training.xp === 0, 'ohne Training keine Trainings-XP');
  z.training.einheiten.push(einheit('a', h, 'A', 40, 2));
  pruefe(A.berechneSpielstand(z).xp === 10 * 10 + 100, 'Einheit mit 10 Sätzen = 200 XP', String(A.berechneSpielstand(z).xp));
  z.training.einheiten.push(einheit('b', h, 'A', 60, 2));
  const zwei = A.berechneSpielstand(z);
  pruefe(zwei.xp === 150 + 100 + 100 && zwei.training.einheiten === 1, 'Tagesgrenzen: max. 15 Sätze, 1 Einheit, 2 Rekorde', String(zwei.xp));
  z.training.einheiten.pop(); z.training.einheiten[0].uebungen = z.training.einheiten[0].uebungen.slice(0, 1);
  pruefe(A.berechneSpielstand(z).xp === 20, 'unter 5 Sätzen kein Einheiten-Bonus');
  z = profil(); z.training.reps.push({ id: 'r', datum: h, uebung: 'liegestuetze', wdh: 40 });
  pruefe(A.berechneSpielstand(z).xp === 40, '40 Liegestütze = 40 XP');
  z.training.reps.push({ id: 'r2', datum: h, uebung: 'liegestuetze', wdh: 400 });
  pruefe(A.berechneSpielstand(z).xp === 100, 'Reps: höchstens 100 XP am Tag');
  z.training.reps = [{ id: 'r', datum: tag(1), uebung: 'liegestuetze', wdh: 40 }];
  pruefe(A.berechneSpielstand(z).xp === 0, 'Einträge in der Zukunft zählen nicht');
  // Schatten-Ich: Wochengegner mit eingefrorenem Ziel
  z = profil(); const alt = A.addTage(mo, -7); z.training.ziele[alt] = 1;
  z.training.einheiten.push(einheit('a', alt, 'A', 40, 3));
  let sp = A.berechneSpielstand(z);
  pruefe(sp.training.schatten === 1 && sp.xp === 250 + 300, 'Schatten-Ich besiegt: +300 XP', String(sp.xp));
  z.training.tage = [1, 2, 3, 4, 5];
  pruefe(A.berechneSpielstand(z).training.schatten === 1, 'spätere Trainingstage ändern alte Siege nicht');
  // Doppel-Combo und Boss-Schaden
  z = profil(); const w = A.generiereWoche(z, { start: h, seed: 3 }); z.wochen.push(w); w.tage[0].slots.forEach(s => { s.gegessen = true; });
  const nurEssen = A.berechneSpielstand(z), bossVor = A.bossStatus(w, nurEssen.tu).schaden;
  z.training.reps.push({ id: 'r', datum: h, uebung: 'liegestuetze', wdh: 30 });
  sp = A.berechneSpielstand(z);
  pruefe(nurEssen.proTag[h].zielErreicht && sp.xp - nurEssen.xp === 30 + 100, 'Doppel-Combo: Tagesziel + 30 Reps = +100 XP', String(sp.xp - nurEssen.xp));
  pruefe(A.bossStatus(w, sp.tu).schaden - bossVor === 60, 'Training macht Zusatzschaden am Wochen-Boss');
  // Vorschläge: Comeback, Steigern, Wechsel A/B
  z = profil(); z.training.rotation = ['A', 'B'];
  pruefe(A.naechsterPlan(z) === 'A' && A.neueEinheit(z, 'A').uebungen.every(u => u.saetze.length === 2), 'Comeback: Start mit A und 2 Sätzen');
  for (let i = 0; i < 4; i++) z.training.einheiten.push(einheit('e' + i, tag(-10 + i), 'A', 40, 3, i === 3 ? 10 : 8));
  pruefe(A.naechsterPlan(z) === 'B' && A.neueEinheit(z, 'B').uebungen.every(u => u.saetze.length === 3), 'danach B und 3 Sätze');
  pruefe(A.vorschlag(z, 'bankdruecken').kg === 42.5 && A.vorschlag(z, 'rudern').kg === 40 && A.vorschlag(z, 'rudern').wdh === 11, 'Vorschlag: oben angekommen → Gewicht rauf, sonst 1 Wdh. mehr');
  // Migration 1 → 2
  const v1 = JSON.parse(JSON.stringify(profil())); v1.schema = 1; delete v1.training; v1.einstellungen = { theme: 'auto' }; v1.gewichte = [{ id: 'g', datum: tag(-3), kg: 63 }];
  const m = A.migriere(JSON.parse(JSON.stringify(v1)));
  pruefe(m.schema === 3 && Array.isArray(m.leben.routinen) && m.koerper.start && m.training.einheiten.length === 0 && m.gewichte.length === 1 && m.einstellungen.theme === 'tusche', 'alter Speicherstand: Daten bleiben, Training kommt dazu');
  m.einstellungen.theme = 'nacht';
  pruefe(A.migriere(JSON.parse(JSON.stringify(m))).einstellungen.theme === 'nacht', 'selbst gewähltes Farbschema bleibt');
}

/* ------------------------------------------------------------------ */
abschnitt('10) Körper, Gewohnheiten, Werte, 66 Tage');
{
  pruefe(A.WEISE.length >= 35 && A.WEISE.every(s => s.t && s.v && (!s.j || s.l)), 'Sprüche: Autor überall, Lautschrift bei jedem japanischen');
  const h = A.heute(), tag = n => A.addTage(h, n);
  const einheit = (d, kg) => ({ id: d, plan: 'A', datum: d, start: 1, ende: 2, uebungen: A.PLAENE.A.uebungen.map(u => ({ id: u, saetze: [1, 2, 3].map(() => ({ kg: kg || 40, wdh: 8, ok: true })) })) });
  pruefe(Object.keys(A.UEBUNGEN).every(u => A.MUSKEL_ANTEIL[u]) && A.REPS_UEBUNGEN.every(u => A.REPS_ANTEIL[u.id]), 'jede Übung trifft bekannte Muskeln');
  let z = profil(); z.koerper = { ab: tag(-40), start: { brust: 4 } };
  const nix = A.berechneSpielstand(z).muskeln;
  pruefe(nix.brust.wert < 4.35 - .4 && nix.brust.hochLevel === 4 && nix.brust.faellt, 'ohne Training schrumpft ein Muskel (Brust 4 → ' + nix.brust.wert.toFixed(2) + ')');
  pruefe(nix.waden.level === 1 && !nix.waden.faellt, 'Level 1 ist die Untergrenze');
  for (let i = 39; i >= 0; i -= 3) z.training.einheiten.push(einheit(tag(-i)));
  const viel = A.berechneSpielstand(z).muskeln;
  pruefe(viel.brust.wert > 4.5 && viel.quads.level >= 3 && viel.brust.wert > viel.waden.wert, 'mit Training wächst er (Brust ' + viel.brust.wert.toFixed(2) + ', Quadrizeps ' + viel.quads.wert.toFixed(2) + ')');
  // Gewohnheiten
  z = profil(); z.koerper.ab = tag(-20); z.leben.werte0 = { staerke: 58, fokus: 53, disziplin: 44, selbst: 47, weisheit: 51 };
  const lesen = A.neueRoutine(A.kat('lesen'), { ab: tag(-20), seit: tag(-20) }), wasser = A.neueRoutine(A.kat('wasser'), { ab: tag(-20), seit: tag(-20) }), dusche = A.neueRoutine(A.kat('dusche'), { ab: tag(-20), seit: tag(-20) });
  z.leben.routinen = [lesen, wasser, dusche];
  const leer = A.berechneSpielstand(z).xp;
  z.lesen.log.push({ id: 'l', datum: h, seiten: 9 }); A.vermerkeMengen(z, h);
  pruefe(!A.routineOk(z, lesen, h) && A.berechneSpielstand(z).xp === leer + 9, 'neun Seiten: 9 XP, Ziel noch offen');
  z.lesen.log.push({ id: 'l2', datum: h, seiten: 1 }); A.vermerkeMengen(z, h);
  pruefe(A.routineOk(z, lesen, h) && A.berechneSpielstand(z).xp === leer + 10 + 20, 'zehn Seiten: Gewohnheit erledigt, +20 XP');
  z.lesen.log.pop(); A.vermerkeMengen(z, h); pruefe(!A.routineOk(z, lesen, h), 'Rücknahme öffnet sie wieder');
  z.leben.menge[h] = { wasser: 2.5 }; A.vermerkeMengen(z, h); pruefe(A.routineOk(z, wasser, h), 'Wasser: 2,5 L erreicht');
  // Stufen
  z = profil(); z.koerper.ab = tag(-20); const r = A.neueRoutine(A.kat('lesen'), { ab: tag(-20), seit: tag(-20) }); z.leben.routinen = [r];
  const setze = (n, ok) => { z.tage[tag(-n)] = { soll: 2, ist: ok ? 1 : 0, p: ['essen', 'lesen'], o: ok ? ['lesen'] : [] }; };
  for (const n of [9, 8, 7, 6]) setze(n, true); A.pruefeStufen(z); pruefe(r.menge === 10, 'vier gute Tage: Menge bleibt');
  setze(5, true); A.pruefeStufen(z); pruefe(r.menge === 20 && r.seit === h, 'fünf gute Tage: nächste Stufe (20 Seiten)');
  r.seit = tag(-8); z.tage = {}; for (let n = 8; n >= 1; n--) setze(n, false); A.pruefeStufen(z); pruefe(r.menge === 10, 'sieben verpasste Tage: eine Stufe zurück');
  A.pruefeStufen(z); r.seit = tag(-8); A.pruefeStufen(z); pruefe(r.menge === 10, 'nie unter den Startwert');
  // Werte
  z = profil(); z.koerper.ab = h; z.leben.werte0 = { weisheit: 51 }; pruefe(A.berechneSpielstand(z).werte.weisheit.wert === 51, 'Werte starten mit den eigenen Zahlen');
  z.koerper.ab = tag(-30); const w0 = A.berechneSpielstand(z).werte.weisheit.wert; pruefe(w0 < 45, 'ohne Einsatz sinken sie (51 → ' + w0 + ')');
  for (let n = 30; n >= 0; n--) z.leben.erledigt[tag(-n)] = { lesen: 'kopf:2:lesen' }; const w1 = A.berechneSpielstand(z).werte.weisheit.wert; pruefe(w1 > 60 && w1 <= 99, 'mit täglichem Lesen steigen sie (51 → ' + w1 + ')');
  // Runde, Lücken, voller Tag
  z = profil(); z.koerper.ab = tag(-65); z.leben.start = tag(-65); pruefe(A.runde(z).tag === 66 && A.runde(z).nr === 1 && A.runde(z).abschnitt === 5, 'Tag 66 von 66'); z.leben.start = tag(-66); pruefe(A.runde(z).tag === 1 && A.runde(z).nr === 2, 'danach beginnt Runde 2');
  z.koerper.ab = tag(-3); z.leben.routinen = ['dusche', 'aufstehen', 'handy'].map(k => A.neueRoutine(A.kat(k), { ab: tag(-3) })); A.fuelleLuecken(z, A.berechneSpielstand(z));
  pruefe(Object.keys(z.tage).length === 3 && A.disziplin(z).wert === 0, 'Tage ohne App zählen als verpasst');
  z.leben.erledigt[h] = { dusche: 'leben:1:dusche', aufstehen: 'leben:1:aufstehen', handy: 'leben:2:handy' }; A.merkeTag(z, A.berechneSpielstand(z)); pruefe(!z.leben.voll[h], 'ohne Essen kein voller Tag');
  // Apple Health über den Kurzbefehl
  const lies = x => A.leseHealth(x); pruefe(lies('Schritte: 8.432\nGewicht: 64,2 kg').schritte === 8432 && lies('Schritte: 8.432\nGewicht: 64,2 kg').kg === 64.2, 'Health: deutsche Zahlen');
  pruefe(lies('Schritte: 8432,75').schritte === 8433 && lies('schritte: 12,345').schritte === 12345 && lies('Schritte: 1.234,5 Schritte').schritte === 1235 && lies('Gewicht: 64.25').kg === 64.3, 'Health: andere Schreibweisen');
  pruefe(lies('hallo') === null && lies('') === null && lies('Gewicht: 5 kg') === null, 'Health: Unsinn wird abgelehnt');
  const hz = profil(); hz.leben.routinen = [A.neueRoutine(A.kat('schritte'))]; hz.gewichte = [{ id: 'g', datum: tag(-2), kg: 64 }]; A.uebernimmHealth(hz, lies('Schritte: 6100\nGewicht: 64,6 kg')); A.uebernimmHealth(hz, lies('Schritte: 6100\nGewicht: 64,6 kg')); A.vermerkeMengen(hz, h);
  pruefe(hz.leben.health[h].schritte === 6100 && hz.gewichte.length === 2 && A.routineOk(hz, hz.leben.routinen[0], h), 'Health: Werte des Tages, doppelt einfügen zählt nicht doppelt');
  // Backup dazuladen
  const alt = profil(); alt.wochen.push(A.generiereWoche(alt, { start: tag(-7), seed: 5 })); alt.gewichte = [{ id: 'a', datum: tag(-9), kg: 62 }, { id: 'b', datum: h, kg: 63 }]; alt.training.reps.push({ id: 'r1', datum: h, uebung: 'liegestuetze', wdh: 20 }); alt.log[h] = { extras: [{ id: 'x1', kcal: 250, protein: 4, text: 'a' }] };
  const neu = profil(); neu.profil = null; neu.gewichte = [{ id: 'g2', datum: h, kg: 64 }]; neu.training.reps.push({ id: 'r2', datum: h, uebung: 'liegestuetze', wdh: 10 }); neu.leben.routinen = [A.neueRoutine(A.kat('lesen'))]; neu.log[h] = { extras: [{ id: 'x2', kcal: 400, protein: 4, text: 'b' }] };
  const zus = A.verschmelze(alt, neu);
  pruefe(zus.wochen.length === 1 && zus.training.reps.length === 2 && zus.leben.routinen.length === 1 && zus.log[h].extras.length === 2 && zus.profil && zus.profil.groesse === alt.profil.groesse, 'Backup dazuladen: alles aus beiden Ständen ist da');
  pruefe(zus.gewichte.length === 2 && zus.gewichte.find(g => g.datum === h).kg === 64, 'gleicher Tag: Gewicht aus dem Backup gewinnt');
  pruefe(JSON.stringify(A.verschmelze(zus, neu)) === JSON.stringify(A.verschmelze(A.verschmelze(zus, neu), neu)), 'doppelt laden ändert nichts');
  pruefe(A.quote(z, tag(-3), h).aktiv === 1 && A.gewohnheitsQuoten(z, tag(-3)).find(g => g.id === 'dusche').q === .25, 'Quote je Gewohnheit stimmt');
}
console.log('\n11) Japanisch-Kurs, Prüfungen, Arbeit, schnelle Kalorien');
{
  const h = A.heute(), tag = n => A.addTage(h, n), profil = () => { const z = A.leererZustand(); z.profil = Object.assign({}, A.PROFIL_STANDARD); return z; };
  pruefe(A.HIRAGANA.length === 46 && A.KATAKANA.length === 46 && A.KANJI.length === 20 && A.KURS.length === 66, 'Kurs: 46 + 46 + 20 Zeichen, 66 Wörter');
  const alle = [].concat(...Array.from({ length: 66 }, (_, n) => A.lektion(n).zeichen)); pruefe(alle.length === 112 && new Set(alle).size === 112 && Math.max(...alle) === 111, 'jedes Zeichen kommt genau einmal dran');
  pruefe(A.KURS.every(w => w.length === 5 && w.every(x => x && x.length)) && new Set(A.KURS.map(w => w[0])).size === 66 && new Set(A.ZEICHEN.map(x => x.z)).size === 112, 'Wörter vollständig und eindeutig');
  pruefe(A.KANJI.every((k, i) => A.KURS[46 + i][0].includes(k[0])), 'Kanji-Lektionen: das Wort enthält das neue Zeichen');
  pruefe(A.WEISE_HEUTE.length === A.WEISE.length, 'zu jedem Satz gibt es einen Gedanken für heute');
  let gut = true; for (let n = 0; n < 200; n++) for (const id of ['z' + n % 112, 'w' + n % 66]) { const f = A.jpFrage(id, Math.random); if (f.antworten.length !== 4 || new Set(f.antworten).size !== 4 || f.antworten.filter(a => a === f.richtig).length !== 1) gut = false; } pruefe(gut, 'jede Frage: vier verschiedene Antworten, genau eine richtig');
  const z = profil(); z.koerper.ab = tag(-10); const x0 = A.berechneSpielstand(z).xp; z.leben.kursTage[tag(-1)] = 1; pruefe(A.jpHeute(z).nr === 1 && !A.jpFertig(z) && A.jpKannst(z).length === 3, 'nach einer Lektion ist morgen die nächste dran'); pruefe(A.berechneSpielstand(z).xp === x0 + 15, 'Lektion: 15 XP');
  A.jpAntwort(z, 'z0', true); A.jpAntwort(z, 'z1', false); pruefe(z.leben.kurs.z0.t === tag(1) && z.leben.kurs.z1.t === h && A.jpFaellig(z).includes('z1') && !A.jpFaellig(z).includes('z0'), 'Gewusstes kommt später, Falsches bleibt fällig');
  const a0 = A.berechneSpielstand(z).xp; z.leben.arbeit[h] = { anrufe: 10, gespraeche: 2, termine: 1 }; pruefe(A.berechneSpielstand(z).xp === a0 + 56, 'Arbeit: 10 Anrufe, 2 Gespräche, 1 Termin = 56 XP'); z.leben.arbeit[h].termine = 9; pruefe(A.berechneSpielstand(z).xp === a0 + 120, 'Arbeit: höchstens 120 XP am Tag');
  const p = profil(), m = A.montagVon(h); p.koerper.ab = tag(-20); pruefe([0, 1, 2, 3, 4, 5].every(n => { const l = A.wochenPruefungen(A.addTage(m, 7 * n)); return l.length === 3 && new Set(l.map(q => q.id)).size === 3; }) && A.wochenPruefungen(m)[0].id !== A.wochenPruefungen(A.addTage(m, 7))[0].id, 'jede Woche drei andere Prüfungen');
  const vor = A.addTage(m, -7), tage = [0, 1, 2, 3, 4, 5, 6].map(i => A.addTage(vor, i)), ids = A.wochenPruefungen(vor).map(q => q.id), b0 = A.berechneSpielstand(p).pruefungen.xp; pruefe(b0 === 0, 'ohne Einträge keine Prüfungs-XP');
  for (const d of tage) { p.training.reps.push({ id: 'r' + d, datum: d, uebung: 'liegestuetze', wdh: 40 }); p.lesen.log.push({ id: 'l' + d, datum: d, seiten: 20, buch: null }); p.leben.kursTage[d] = 1; p.leben.zeit.push({ id: 't' + d, datum: d, art: 'fokus', min: 30 }); p.leben.wichtig[d] = { t: 'x', ok: true }; p.leben.schlaf[d] = 8; p.leben.abend[d] = true; }
  const st = A.berechneSpielstand(p).pruefungen; pruefe(st.ok >= 2 && st.xp >= 150, `gefüllte Woche besteht mindestens zwei Prüfungen (${ids.join(', ')}: ${st.ok})`);
  pruefe(A.SCHNELL.every(s => s.z.every(([id]) => A.ZUTAT[id])), 'schnelle Kalorien nur mit bekannten Zutaten'); const w = A.SCHNELL.map(s => A.schnellWerte(s)); pruefe(w.every(x => x.kcal >= 150 && x.kcal <= 1000 && x.protein >= 5), 'schnelle Kalorien mit plausiblen Werten (' + w.map(x => x.kcal).join(', ') + ')');
  const u = profil(); u.profil.unvertraeglich = ['milch']; pruefe(A.lueckeVorschlaege(u, 700).every(s => !/Milch/.test(s.wie)) && A.lueckeVorschlaege(profil(), 700).length === 3, 'Vorschläge achten auf Unverträgliches');
  const n = profil(); n.profil = null; n.leben.kursTage[tag(-2)] = 1; n.leben.sprueche = ['a']; z.leben.sprueche = ['b']; const v = A.verschmelze(z, n); pruefe(Object.keys(v.leben.kursTage).length === 2 && v.leben.sprueche.length === 2 && v.leben.arbeit[h].anrufe === 10, 'Backup dazuladen nimmt auch die neuen Einträge mit');
  const altd = JSON.parse(JSON.stringify(profil())); delete altd.leben.kursTage; delete altd.leben.wichtig; delete altd.leben.arbeit; delete altd.leben.schlaf; pruefe(A.berechneSpielstand(A.migriere(altd)).xp >= 0, 'alter Stand ohne die neuen Felder läuft weiter');
}
console.log('\n12) Essen scannen, suchen, eigene Lebensmittel');
{
  const D = A.ESSEN_DB, namen = D.map(x => x.name), woerter = new Int8Array(fs.readFileSync(path.join(__dirname, '..', 'scan/woerter.bin'))), z = A.leererZustand();
  pruefe(D.length >= 550 && new Set(namen).size === D.length, `Lebensmittel eindeutig (${D.length})`);
  pruefe(woerter.length === D.length * A.SCAN_DIM, 'zu jedem Lebensmittel gibt es einen Wortvektor');
  pruefe(D.every(x => x.kcal >= 0 && x.kcal <= 900 && x.p >= 0 && x.p <= 90 && x.p * 4 <= x.kcal * 1.15 + 5 && x.g > 0 && x.n > 0 && x.einheit), 'Nährwerte plausibel', D.filter(x => x.p * 4 > x.kcal * 1.15 + 5).map(x => x.name).join(', '));
  pruefe(D.every(x => A.essenWert(x).kcal <= 1500), 'übliche Portionen unter 1500 kcal'); const g = [].concat(...A.ESSEN_GRUPPEN); pruefe(g.every(n => namen.includes(n)) && new Set(g).size === g.length, 'Gruppen ohne Tippfehler und Doppelte');
  const su = A.essenSuche(z, 'sushi')[0], w = A.essenWert(D.find(x => x.name === 'Sushi gemischt')); pruefe(/Sushi/.test(su.name) && w.kcal === 450 && w.protein === 20, '10 Stück gemischtes Sushi: 450 kcal, 20 g Protein');
  pruefe(A.essenSuche(z, 'gurken')[0].name.startsWith('Gurken') && A.essenSuche(z, 'DÖNER')[0].name === 'Döner' && A.essenSuche(z, 'doner')[0].name === 'Döner' && !A.essenSuche(z, 'xyzq').length && !A.essenSuche(z, ' ').length, 'Suche: Umlaute, Groß und Klein, nichts gefunden');
  pruefe(A.REZEPTE.some(r => A.essenSuche(z, r.name, 7).some(x => x.rezept)), 'Suche findet auch die eigenen Rezepte');
  const e1 = A.eigenesEssen({ name: 'Omas Auflauf', kcal: 620, p: 31, je: 'portion' }), e2 = A.eigenesEssen({ name: 'Riegel', kcal: 400, p: 30, je: '100', g: 55 }); pruefe(A.essenWert(e1).kcal === 620 && A.essenWert(e1).protein === 31 && A.essenWert(e2).kcal === 220 && A.essenMenge(e2) === '55 g', 'Eigenes Essen: pro Portion und pro 100 g');
  z.leben.essen.eigene.push(e1); pruefe(A.essenSuche(z, 'auflauf')[0].name === 'Omas Auflauf', 'Eigenes steht in der Suche oben');
  // Ganze Mahlzeit als Text
  const lies = t => A.essenText(z, t).map(r => r.x ? `${r.x.name}, ${A.essenMenge(r.x)}` : '?' + r.text).join(' | '), kc = t => A.essenText(z, t).reduce((a, r) => a + (r.x ? A.essenWert(r.x).kcal : 0), 0), teller = '1,5 kotelett mit 5-6 kleinen Kartoffeln und tomatensalat mit gebratenen kohl';
  for (const [t, soll] of [[teller, 'Kotelett, 1,5 Stück | Salzkartoffeln, 5,5 Stück | Tomatensalat, 1 Schale | Gebratener Kohl, 1 Portion'], ['10 sushi und ein gurkensalat', 'Sushi gemischt, 10 Stück | Gurkensalat, 1 Schale'], ['kotlett kartofeln', 'Kotelett, 1 Stück | Salzkartoffeln, 1 Portion'], ['Reis 200g mit 150 g hähnchen', 'Reis, 200 g gekocht | Hähnchenbrust, 150 g'], ['spaghetti mit tomatensoße', 'Nudeln mit Tomatensoße, 1 Teller'], ['ne halbe pizza', 'Pizza Margherita, 0,5 Pizza'], ['ein halbes hähnchen mit kartoffelsalat', 'Halbes Hähnchen, 1 Stück | Kartoffelsalat, 1 Portion'], ['1 1/2 semmeln, butter', 'Brötchen, 1,5 Stück | Butter, 1 Portion'], ['blubberkram und reis', '?blubberkram | Reis, 1 Portion'], ['3 stück pizza', 'Pizzastück, 3 Stück'], ['omas auflauf', 'Omas Auflauf, 1 Portion'], ['mit und', ''], ['', ''], ['Reis, hackfleisch 200g, tiefkühlgemüse', 'Reis, 1 Portion | Hackfleisch, 200 g | Tiefkühlgemüse, 1 Portion'], ['Haferflocken 80g mit 300ml milch und einer banane', 'Haferflocken, 80 g | Milch, 300 g | Banane, 1 Stück'], ['müsli 100g mit milch', 'Müsli, 100 g | Milch, 1 Glas'], ['reis 100g roh', 'Reis, 100 g roh'], ['300 g nudeln mit hackfleischsoße', 'Nudeln, 300 g gekocht | Bolognese, 1 Portion'], ['rührei aus 3 eiern', 'Rührei, 3 Eier'], ['chips halbe packung', 'Chips, 88 g'], ['2 nutellabrote', 'Vollkornbrot, 2 Scheiben | Nutella, 2 EL'], ['200g hackfleisch mit reis und erbsen', 'Hackfleisch, 200 g | Reis, 1 Portion | Erbsen, 1 Portion'], ['saure sahne', 'Sauerrahm, 2 EL'], ['ritter sport', 'Schokolade, 3 Riegel'], ['sauerbraten', 'Rinderbraten, 1 Portion'], ['brokoli', 'Brokkoli, 1 Portion']]) pruefe(lies(t) === soll, `Text „${t}“`, lies(t));
  pruefe(kc(teller) === 967, 'Kotelett-Teller: etwa 967 kcal', kc(teller)); pruefe(Object.values(A.ESSEN_KURZ).every(n => namen.includes(n)) && Object.keys(A.ESSEN_STK).every(n => namen.includes(n)), 'Kurzwörter und Stückgewichte zeigen auf echte Einträge');
  pruefe(lies('<img src=x>, '.repeat(60)).length < 2000 && D.every(x => A.essenText(z, x.name)[0].x.name === x.name), 'jedes Lebensmittel findet sich über seinen Namen', D.filter(x => { const r = A.essenText(z, x.name)[0]; return !r || !r.x || r.x.name !== x.name; }).map(x => x.name).join());
  const grob = A.essenText(z, 'ziegenkäse')[0]; pruefe(grob.x.name === 'Käse' && grob.grob && !A.essenText(z, 'gouda')[0].grob, 'Unbekannte Käsesorte zählt grob wie Käse und ist als Tipp markiert');
  const alltag = 'apfel banane trauben melone tomaten gurke karotten zwiebel knoblauch zucchini broccoli blumenkohl spinat lauch pilze pfifferlinge kartoffeln süßkartoffeln pommes knödel nudeln penne makkaroni reis basmatireis couscous linsen hackfleisch rinderhack putenhack hähnchen hähnchenkeule pute schweinefleisch rindfleisch lammkeule reh gulasch frikadellen bratwurst leberkäse lachs thunfisch garnelen brot toast semmeln brezn butter käse mozzarella frischkäse quark skyr joghurt sahne milch schinken salami speck eier haferflocken müsli nüsse erdnussmus nutella honig öl ketchup mayo soße pesto pizza burger döner sushi curry lasagne suppe salat schokolade chips kekse kuchen eis pudding proteinriegel wasser cola kaffee tee bier wein proteinshake'.split(' '), leer = alltag.filter(w => { const r = A.essenText(z, w); return r.length !== 1 || !r[0].x; }); pruefe(!leer.length, `${alltag.length} Alltagswörter werden erkannt`, leer.join());
  const vek = i => { const v = new Float32Array(A.SCAN_DIM); let l = 0; for (let j = 0; j < A.SCAN_DIM; j++) { v[j] = woerter[i * A.SCAN_DIM + j]; l += v[j] * v[j]; } return v.map(x => x / Math.sqrt(l)); }, viele = i => A.scanFelder(1000, 1000).map(() => vek(i));
  const r = A.scanAuswerten(viele(namen.indexOf('Gurkensalat')), woerter, []); pruefe(r.sicher.length <= 1 && (r.sicher[0] || r.rest[0]) === 'Gurkensalat', 'Auswertung findet das passende Wort');
  const merk = A.vekText(vek(namen.indexOf('Pommes'))), l = A.scanAuswerten(viele(namen.indexOf('Pommes')), woerter, [{ l: [['Omas Auflauf', 1.5]], v: merk }]); pruefe(merk.length === 684 && l.sicher.join() === 'Omas Auflauf' && l.mengen['Omas Auflauf'] === 1.5, 'Gemerkte Mahlzeit schlägt die Liste, samt Menge');
  pruefe(A.scanFelder(1000, 1000).length === 15 && A.scanFelder(1600, 900).length === 17 && A.scanFelder(1600, 900).every(([x, y, k]) => x >= 0 && y >= 0 && x + k <= 1600 && y + k <= 900), 'Bildausschnitte bleiben im Bild');
  const y = A.leererZustand(); y.leben.essen.eigene.push(A.eigenesEssen({ name: 'Bowl', kcal: 500, p: 20, je: 'portion' })); y.leben.essen.gelernt.push({ l: [['Bowl', 1]], v: merk }); const v = A.verschmelze(z, y); pruefe(v.leben.essen.eigene.length === 2 && v.leben.essen.gelernt.length === 1, 'Zusammenführen behält eigene Lebensmittel');
  const alt = JSON.parse(JSON.stringify(A.leererZustand())); delete alt.leben.essen; pruefe(A.migriere(alt).leben.essen.eigene.length === 0, 'alter Stand ohne Essensliste läuft weiter');
  const boese = A.pruefeEssen({ eigene: [{ name: 'x', kcal: 'viel' }, null, { name: 'ok', kcal: 1, p: 1, g: 100, n: 1, einheit: '<b>' }], gelernt: [{ l: [['x', 1]], v: '<img>' }], zuletzt: 5 }); pruefe(boese.eigene.length === 1 && boese.eigene[0].einheit === 'Portion' && !boese.gelernt.length && !boese.zuletzt.length, 'kaputte Einträge aus einem Backup fallen weg');
  pruefe(!/mampf/i.test(html.replace(/mampfDojo\.(v1|bilder)|'mampf-dojo'|solerooo\.github\.io\/mampf-dojo/g, '')), 'der alte Name steht nirgends mehr in der App');
  for (const f of ['modell.onnx', 'ort-wasm-simd-threaded.wasm', 'ort.mjs', 'LIZENZEN.md']) pruefe(fs.existsSync(path.join(__dirname, '..', 'scan', f)), 'scan/' + f + ' ist da');
}
abschnitt('13) Einträge ändern');
{
  const z = profil(), h = A.heute(); z.wochen.push(A.generiereWoche(z, { start: h, seed: 3 })); const s = z.wochen[0].tage[0].slots; s[1].gegessen = true; s[1].kcal = 629; s[1].protein = 32.4;
  z.log[h] = { extras: [['Bier, 1,5 Gläser', 323, 3], ['Subway Teriyaki, 0,75 Portion', 1125, 53], ['Cookie subway, 1 Portion', 220, 2], ['Pizza Baguette, 2 Portionen', 600, 22], ['Granola mit Joghurt, 0,5 Schale', 181, 7]].map(([text, kcal, protein], i) => ({ id: 'a' + i, text, kcal, protein })) };
  const summe = () => A.tagesEintraege(z, h).reduce((a, x) => a + x.kcal, 0), oben = () => A.tagesUebersicht(z)[h].kcal;
  pruefe(oben() === 3078 && summe() === 3078 && A.tagesEintraege(z, h).length === 6, 'Liste und Anzeige oben ergeben dasselbe, Plan-Mahlzeit inbegriffen', oben() + '/' + summe());
  s[1].anteil = .5; pruefe(oben() === 2449 + 315 && summe() === oben(), 'halbe Plan-Mahlzeit zählt halb'); s[1].anteil = -3; pruefe(oben() === 3078, 'kaputter Anteil zählt als ganze Portion'); delete s[1].anteil;
  const x = z.log[h].extras, m = A.eintragMenge(x[3]); pruefe(m.name === 'Pizza Baguette' && m.einheit === 'Portion' && m.n === 2 && m.kcal === 300 && m.p === 11, 'Menge aus altem Eintrag gelesen');
  m.n = 1; A.setzeEintrag(x[3], m); pruefe(x[3].kcal === 300 && x[3].protein === 11 && x[3].text === 'Pizza Baguette, 1 Portion' && summe() === oben() && oben() === 2778, '2 Portionen auf 1 geändert');
  const g = A.eintragMenge(x[0]); pruefe(g.einheit === 'Glas' && g.n === 1.5, 'Mehrzahl wird zur Einheit'); g.n = 1; A.setzeEintrag(x[0], g); pruefe(x[0].text === 'Bier, 1 Glas' && x[0].kcal === 215, 'Glas richtig geschrieben');
  const r = { id: 'r', text: 'Basmatireis, 80 g roh', kcal: 280, protein: 6 }, q = A.eintragMenge(r); pruefe(q.einheit === '100 g' && q.n === .8 && q.roh, 'Gramm und „roh“ gelesen');
  const d = { id: 'd', text: 'Döner', kcal: 700, protein: 30 }, e = A.eintragMenge(d); e.n = .5; A.setzeEintrag(d, e); pruefe(d.text === 'Döner, 0,5 Portion' && d.kcal === 350 && A.eintragMenge(d).n === .5, 'Eintrag ohne Menge zählt als eine Portion');
  const leer = A.eintragMenge({ id: 'e', text: '', kcal: 321 }); pruefe(leer.name === 'Extra' && leer.p === 0, 'nur Kalorien eingetragen'); const boese = A.eintragMenge({ id: 'b', text: 'Brot, 2 Scheiben', kcal: 200, protein: 8, m: { name: 5, einheit: {}, n: 'x' } }); pruefe(boese.name === 'Brot' && boese.einheit === 'Scheibe', 'kaputte Menge im Backup wird ignoriert');
  const w = A.essenText(z, '200 g Hackfleisch')[0].x, mm = A.mengeAlsM(w), ww = A.essenWert(w); pruefe(Math.round(mm.kcal * mm.n) === ww.kcal && Math.round(mm.p * mm.n) === ww.protein, 'neue Einträge merken sich die Menge genau');
}
abschnitt('14) Übungen, Pläne, Pausen, eigene Übungen');
{
  const h = A.heute(), tag = n => A.addTage(h, n), ein = (plan, d, ids, n, extra) => ({ id: plan + d, plan, datum: d, start: 1, ende: 2, uebungen: ids.map(id => Object.assign({ id, saetze: Array.from({ length: n || 3 }, () => ({ kg: 40, wdh: 8, ok: true })) }, extra)) }), ids = Object.keys(A.UEBUNGEN);
  pruefe(ids.length >= 110 && ids.every(id => { const u = A.UEBUNGEN[id]; return u.name && u.tipp && u.von >= 1 && u.bis >= u.von && A.UEB_GRUPPEN.includes(u.gruppe) && Object.keys(A.MUSKEL_ANTEIL[id]).every(m => A.MUSKELN.some(x => x.id === m)); }), ids.length + ' Übungen, alle mit Technik-Tipp, Gruppe und bekannten Muskeln');
  pruefe(new Set(ids.map(id => A.UEBUNGEN[id].name)).size === ids.length, 'kein Name doppelt'); pruefe(A.REIHEN.flat().concat(A.ERSATZ, Object.values(A.PLAENE).flatMap(p => p.uebungen)).every(bekannt), 'Stufen, Ersatz und Pläne nutzen nur bekannte Übungen');
  const koerper = ids.filter(id => A.UEBUNGEN[id].koerper && !A.UEBUNGEN[id].mobil).length; pruefe(koerper >= 30 && A.UEB_GRUPPEN.every(g => ids.filter(id => A.UEBUNGEN[id].gruppe === g).length >= 5), koerper + ' Calisthenics-Übungen, jede Gruppe mit mindestens fünf');
  const z = profil(); z.training.programm = 'muskeln'; pruefe(A.naechsterPlan(z) === 'O1', 'Start mit Oberkörper 1');
  z.training.einheiten.push(ein('BG', tag(-2), ['kniebeuge', 'rdl'])); pruefe(A.muede(z).join() === 'Beine' && A.naechsterPlan(z) === 'O2', 'Beine brauchen nach zwei Tagen noch Pause'); pruefe(A.muede(z, tag(1)).length === 0, 'nach drei Tagen sind sie erholt');
  z.training.einheiten.push(ein('O2', tag(-1), ['klimmzuege', 'dips', 'kh_rudern', 'seitheben', 'hammer'])); pruefe(A.naechsterPlan(z, true) === 'O1' && A.stoerung(z, 'O1') > .5, 'am Tag danach passt noch kein Oberkörper');
  // Muskelkater: Übungen fallen weg, Ersatz kommt dazu
  const k = profil(); k.training.weh = { datum: h, liste: ['Beine', 'Brust', 'Schultern', 'Nacken'] }; for (const id of Object.keys(A.PLAENE)) { const e = A.einheitHeute(k, id); pruefe(e.uebungen.every(u => !k.training.weh.liste.some(g => A.trifft(u.id, g))) && new Set(e.uebungen.map(u => u.id)).size === e.uebungen.length, id + ': keine schmerzende Muskelgruppe dabei'); }
  const a = A.einheitHeute(k, 'A'); pruefe(a.raus.includes('kniebeuge') && a.dazu.length >= 3 && a.uebungen.length === 5, 'Ersatz füllt das Training wieder auf'); k.training.weh.liste = Object.keys(A.GRUPPEN); pruefe(A.einheitHeute(k, 'O1').uebungen.length === 0 && A.einheitHeute(k, 'MO').uebungen.length === 7, 'alles tut weh: nur Beweglichkeit bleibt'); k.training.weh.datum = tag(-1); pruefe(A.einheitHeute(k, 'O1').raus.length === 0, 'Muskelkater von gestern zählt heute nicht mehr');
  // Sätze und eigene Pläne
  A.pruefeTraining(k.training); k.training.plaene.O1 = { name: 'Oberkörper 1', uebungen: [{ id: 'bizeps', saetze: 5 }, { id: 'hammer', saetze: null }] }; const n = A.neueEinheit(k, 'O1'); pruefe(n.uebungen.length === 2 && n.uebungen[0].saetze.length === 5 && n.uebungen[1].saetze.length === 2, 'eigene Satzzahl gilt auch im Comeback');
  k.training.eigene.push({ id: 'e-test', name: 'Landminen Press', gruppe: 'Schultern', von: 8, bis: 12, art: 'kg', weg: false }); k.training.plaene['p-x'] = { name: '<b>Mein</b>', uebungen: [{ id: 'e-test', saetze: 4 }] }; k.training.einheiten.push(ein('p-x', h, ['e-test'], 5)); const m = A.importiereDaten(A.exportiereDaten(k));
  pruefe(m.training.eigene.length === 1 && A.UEBUNGEN['e-test'].name === 'Landminen Press' && m.training.einheiten[0].uebungen.length === 1 && m.training.einheiten[0].plan === 'p-x' && m.training.plaene['p-x'].uebungen[0].saetze === 4, 'eigene Übung und eigener Plan überstehen das Backup'); pruefe(A.muskelReize(m)[h].schultern === 5, 'eigene Übung trainiert ihren Muskel');
  m.training.eigene[0].weg = true; A.meldeEigene(m.training); pruefe(A.planVon(m, 'p-x').uebungen.length === 0 && A.migriere(JSON.parse(JSON.stringify(m))).training.einheiten[0].uebungen.length === 1, 'gelöschte Übung fehlt im Plan, bleibt aber im Verlauf');
  delete m.training.plaene['p-x']; m.training.einheiten[0].name = 'Mein Plan'; pruefe(A.planName(A.migriere(JSON.parse(JSON.stringify(m))), { plan: 'p-x', name: 'Mein Plan' }) === 'Mein Plan', 'Verlauf behält den Namen eines gelöschten Plans');
  const v = A.verschmelze(k, profil()); pruefe(v.training.plaene.O1 && v.training.eigene.length === 1, 'Zusammenführen behält Pläne und eigene Übungen');
  const alt = JSON.parse(JSON.stringify(profil())); for (const f of ['eigene', 'plaene', 'rotation', 'bereich', 'weh', 'wahl']) delete alt.training[f]; alt.training.einheiten = [ein('A', tag(-5), A.PLAENE.A.uebungen)]; const mi = A.migriere(alt); pruefe(mi.training.einheiten.length === 1 && A.naechsterPlan(mi) === 'O1' && A.planName(mi, mi.training.einheiten[0]) === 'Ganzkörper A', 'alter Stand läuft weiter');
  const boese = { eigene: [{ id: '<x>', name: 'a', gruppe: 'Brust', von: 1, bis: 2 }, { id: 'e-1', name: 'b', gruppe: 'Nase', von: 1, bis: 2 }, null], plaene: { O1: 5, 'p-1': { name: '', uebungen: [] }, '<i>': { name: 'x', uebungen: [] } }, bereich: { bizeps: { von: 9, bis: 2 } }, rotation: ['weg'], weh: 7, einheiten: [], tage: [1] }; A.pruefeTraining(boese); pruefe(!boese.eigene.length && !Object.keys(boese.plaene).length && !Object.keys(boese.bereich).length && boese.rotation === null && boese.weh === null, 'kaputte Trainingsdaten aus einem Backup werden verworfen');
  // Nachschlag nach der beendeten Einheit
  { const q = profil(), voll = id => ({ id, saetze: [1, 2].map(() => ({ kg: 40, wdh: 8, ok: true })) }); q.training.einheiten.push({ id: 'g', plan: 'A', datum: h, start: 1, ende: 2, uebungen: A.PLAENE.A.uebungen.map(voll) }); const vor = A.berechneSpielstand(q).xp, brust = A.muskelReize(q)[h].brust;
    const nach = A.neuerNachschlag(q, q.training.einheiten[0], 'kh_bank'); pruefe(nach.uebungen[0].saetze.length === 1 && nach.zu === 'g' && nach.datum === h, 'Nachschlag startet mit einem Satz'); const fertig = id => ({ id: 'n', plan: 'A', datum: h, uebungen: [{ id, saetze: [{ kg: 20, wdh: 10, ok: true }] }] });
    A.beendetEinheit(q, fertig('kh_bank'), 'g'); pruefe(q.training.einheiten.length === 1 && q.training.einheiten[0].uebungen.length === 6 && A.berechneSpielstand(q).xp === vor + 10 && A.muskelReize(q)[h].brust === brust + 1, 'Satz Brust zählt zur selben Einheit, +10 XP'); A.beendetEinheit(q, fertig('bankdruecken'), 'g'); pruefe(q.training.einheiten[0].uebungen.find(u => u.id === 'bankdruecken').saetze.length === 3, 'gleiche Übung: Satz wird angehängt'); A.beendetEinheit(q, fertig('dips'), 'weg'); pruefe(q.training.einheiten.length === 2, 'Einheit inzwischen gelöscht: nichts geht verloren'); }
  // XP und Steigern
  const b = profil(); b.training.einheiten.push({ id: 'm', plan: 'MO', datum: h, start: 1, ende: 2, uebungen: A.PLAENE.MO.uebungen.map(id => ({ id, saetze: [{ kg: 0, wdh: 8, ok: true }] })) }); const sp = A.berechneSpielstand(b); pruefe(sp.training.xp === 35 && !sp.training.proTag[h].einheit && A.istComeback(b) && A.zaehlendeEinheiten(b) === 0, 'Beweglichkeit: halbe XP, zählt nicht als Einheit', String(sp.training.xp));
  const lp = (id, wdh, kg) => { const q = profil(); q.training.einheiten = [0, 1, 2, 3].map(i => ({ id: 'q' + i, plan: 'CA', datum: tag(-20 + i), start: 1, uebungen: [{ id, saetze: [{ kg: kg || 0, wdh, ok: true }] }] })); return A.vorschlag(q, id); };
  pruefe(lp('liegestuetze', 25).text.includes('Füße erhöht') && lp('liegestuetze', 25).kg === null && lp('liegestuetze', 12).wdh === 13, 'Calisthenics: oben angekommen, nächste Stufe'); pruefe(lp('klimmzuege', 10).kg === 2.5, 'Klimmzüge: danach mit Zusatzgewicht'); pruefe(lp('plank', 30).wdh === 35 && lp('kastensprung', 5).text.includes('schneller'), 'Halten: 5 Sekunden länger, Sprünge: schneller statt öfter');
}
abschnitt('15) Scrollen');
{
  const da = n => fs.existsSync(path.join(wurzel, 'assets/scroll', n + '.webp')), W = t => t.split(/\s+/).length;
  pruefe(A.SC_BILDER.every(da) && scrollBilder.length === A.SC_BILDER.length && A.SC_JAPAN.concat(A.SC_RUHE, A.SC_ZITATE.map(z => z[0]), A.SC_WISSEN.map(w => w[1]).filter(Boolean), A.SC_LESEN.map(l => l[1])).every(b => A.SC_BILDER.includes(b)), 'jede Karte hat ihre Zeichnung');
  pruefe(A.SC_JP.length >= 60 && A.SC_JP.every(x => x[0] && x[1] && x[2] && (x[3] ? x[3].split(';').every(t => t.split('|').length === 3) : x[4])), A.SC_JP.length + ' Sätze vollständig'); pruefe(new Set(A.SC_JP.map(x => x[0])).size === A.SC_JP.length && new Set(A.SC_ZITATE.map(x => x[1])).size === A.SC_ZITATE.length && new Set(A.SC_ANSAGEN).size === A.SC_ANSAGEN.length, 'nichts doppelt');
  pruefe(A.SC_ZITATE.every(z => z[1].length <= 200 && z[2] && z[3]) && A.SC_WISSEN.every(w => w[3].length <= 340), 'Texte passen auf eine Karte, jedes Zitat mit Quelle'); const lang = A.SC_LESEN.map(l => W(l[3].join(' '))); pruefe(lang.every((n, i) => !i || n >= lang[i - 1] - 8) && lang[lang.length - 1] > lang[0] * 2.5, 'Lesestücke werden länger: ' + lang.join(', '));
  const alles = [].concat(A.SC_JP.flat(), A.SC_ZITATE.flat(), A.SC_ANSAGEN, A.SC_WISSEN.flat(), A.SC_LESEN.flat(2)).filter(Boolean).join(' '); pruefe(!/[\u2013\u2014]/.test(alles) && !/\b(ß{2}|undefined|TODO)\b/.test(alles), 'keine Gedankenstriche, keine Reste');
  // Reihenfolge: endlos, ohne Wiederholung, Pausen, Abfragen
  const s = A.leeresScroll(), lage = { pos: 0, letzte: [], bild: '' }, ids = []; let z = 7; const rnd = () => (z = z * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) { const id = A.scNaechste(s, lage, rnd); ids.push(id); lage.letzte.push(id); if (id !== 'p') lage.pos++; lage.bild = A.scBildVon(id); if (id[0] === 'j') A.scGesehen(s, +id.slice(1)); if (id[0] === 'f') A.scAntwort(s, +id.slice(1), i % 5 !== 0); }
  pruefe(ids.every(id => id === 'p' || id === 'h' || A.scGut(id) || (id[0] === 'f' && A.SC_JP[+id.slice(1)])), '400 Karten am Stück, alle gültig'); const zit = ids.filter(x => x[0] === 'z').slice(0, A.SC_ZITATE.length); pruefe(new Set(zit).size === zit.length, 'kein Zitat kommt doppelt, bevor alle da waren');
  const pausen = ids.map((x, i) => x === 'p' ? i : -1).filter(i => i >= 0); pruefe(pausen.length >= 15 && pausen.every((i, n) => i === n * 25 + 24), 'Pause nach je 24 Karten'); pruefe(ids[1] === 'j0' && Object.keys(s.jp).length === 8 && ids.some(x => x[0] === 'f'), 'höchstens acht neue Sätze am Tag, danach wiederholen');
  const lg = ids.filter(x => x[0] === 'l'); pruefe(lg[0] === 'l0' && lg[1] === 'l1', 'Lesestücke von kurz nach lang'); const viel = A.leeresScroll(), zaehl = g => { const q = A.leeresScroll(), la = { pos: 0, letzte: [], bild: '' }; q.gelesen = g; let n = 0; for (let i = 0; i < 48; i++) { const id = A.scNaechste(q, la, rnd); la.letzte.push(id); if (id !== 'p') la.pos++; if (id[0] === 'l') n++; } return n; }; pruefe(zaehl(0) < zaehl(5) && zaehl(5) < zaehl(20), `mit der Übung mehr lange Texte (${zaehl(0)}, ${zaehl(5)}, ${zaehl(20)})`);
  const f = A.scFrage(3, rnd); pruefe(f.length === 3 && f.includes(3) && new Set(f.map(i => A.SC_JP[i][2])).size === 3, 'Abfrage mit drei verschiedenen Antworten');
  // XP, Laden, Zusammenführen
  const p = profil(), vor = A.berechneSpielstand(p).xp, h = A.heute(); p.leben.scroll.tage[h] = { k: 90, s: 1200, l: 0, h: 0, f: 0 }; pruefe(A.berechneSpielstand(p).xp === vor, 'Wischen allein gibt keine XP'); p.leben.scroll.tage[h].l = 2; p.leben.scroll.tage[h].h = 1; p.leben.scroll.tage[h].f = 3; pruefe(A.berechneSpielstand(p).xp === vor + 16, 'Lesen, Halten und Antworten geben XP'); p.leben.scroll.tage[h].l = 50; pruefe(A.berechneSpielstand(p).xp === vor + 40, 'höchstens 40 XP am Tag');
  const alt = JSON.parse(JSON.stringify(profil())); delete alt.leben.scroll; const mi = A.migriere(alt); pruefe(mi.leben.scroll.halt === 10 && mi.leben.scroll.merk.length === 0, 'alter Stand ohne Scrollen lädt');
  const boese = A.pruefeScroll({ folge: { z: [1, 1, -2, 'x', 9999], q: [1] }, merk: ['z1', 'z1', '<b>', 'j999', 5], jp: { 1: { b: 99, t: '2027-01-01' }, '<i>': { b: 1, t: '2027-01-01' }, 2: 3 }, tage: { '2027-01-01': { k: -5, s: 'x', l: 1e9 }, quatsch: {} }, halt: 9e9, gelesen: 'a' }); pruefe(boese.folge.z.join() === '1' && !boese.folge.q && boese.merk.join() === 'z1' && Object.keys(boese.jp).join() === '1' && boese.jp[1].b === 5 && boese.tage['2027-01-01'].k === 0 && boese.tage['2027-01-01'].l === 500 && Object.keys(boese.tage).length === 1 && boese.halt === 60 && boese.gelesen === 0, 'kaputter Stand wird gesäubert'); pruefe(JSON.stringify(A.pruefeScroll(null)) === JSON.stringify(A.leeresScroll()), 'leer bleibt leer');
  const a1 = profil(), b1 = profil(); a1.leben.scroll.merk = ['z1']; b1.leben.scroll.merk = ['w2']; a1.leben.scroll.jp[4] = { b: 3, t: h, n: h }; const v = A.verschmelze(a1, b1); pruefe(v.leben.scroll.merk.length === 2 && v.leben.scroll.jp[4].b === 3, 'Zusammenführen behält Gemerktes und gelernte Sätze');
}
abschnitt('16) Athletenplan, Skills, Form');
{
  const h = A.heute(), tag = n => A.addTage(h, n), satz = (wdh, kg) => ({ kg: kg || 0, wdh, ok: true }), ein = (plan, d, l) => ({ id: plan + d, plan, datum: d, start: 1, ende: 2, uebungen: l.map(([id, w, n]) => ({ id, saetze: Array.from({ length: n || 3 }, () => satz(w, 20)) })) });
  const z = profil(); pruefe(A.rotationVon(z).join() === 'O1,TB,SK,HX' && A.naechsterPlan(z) === 'O1', 'Athlet: vier Trainings im Wechsel'); pruefe(Object.values(A.PROGRAMME).every(p => p.rot.every(id => A.PLAENE[id]) && p.tage.length === p.rot.length), 'Programme kennen ihre Trainings');
  pruefe(A.SKILLS.every(S => S.stufen.length >= 3 && S.stufen.every(([u, n]) => A.UEBUNGEN[u] && n >= 1)), 'jede Skill-Stufe hat eine Übung'); pruefe(A.GUETE.every(([id]) => Object.keys(A.UEBUNGEN).some(u => A.gueteVon(u) === id)), 'jede Fähigkeit hat Übungen');
  // Der Wechsel: O1, Tempo, Skills, Hyrox, mit Pausen dazwischen
  const folge = profil(), tage = [-21, -20, -18, -16, -14, -13, -11, -9], plaene = []; for (const t of tage) { const p = A.naechsterPlan(folge, true, tag(t)); plaene.push(p); folge.training.einheiten.push(Object.assign(A.neueEinheit(folge, p), { id: 'f' + t, datum: tag(t), start: 1, ende: 2 })); for (const u of folge.training.einheiten[folge.training.einheiten.length - 1].uebungen) u.saetze.forEach(s => { s.ok = true; s.wdh = s.wdh || 8; s.kg = s.kg || 0; }); }
  pruefe(plaene.join() === 'O1,TB,SK,HX,O1,TB,SK,HX', 'zwei Wochen laufen sauber durch', plaene.join());
  const v = A.planVon(z, 'SK'); pruefe(v.uebungen[0].id === 'klimmzuege' && v.uebungen[0].skill === 1 && v.uebungen[1].id === 'pike' && new Set(v.uebungen.map(u => u.id)).size === v.uebungen.length, 'Skills am Anfang, nichts doppelt'); pruefe(A.satzZahl(z, { id: 'sprint', saetze: null, soll: 4 }) === 3 && A.satzZahl(folge, { id: 'sprint', saetze: null, soll: 4 }) === 4, 'im Comeback ein Satz weniger');
  // Stufen steigen mit der Leistung, nicht rückwärts, auch von Hand
  const s = profil(); s.training.einheiten.push(ein('SK', tag(-3), [['klimmzuege', 8], ['dips', 10]])); let st = A.skillStand(s); pruefe(st.mu.stufe === 2 && A.planVon(s, 'SK').uebungen[0].id === 'klimm_hoch', 'Muscle-up: zwei Stufen geschafft, hohe Klimmzüge sind dran'); const ohne = profil(); ohne.training.einheiten.push(ein('SK', tag(-3), [['klimmzuege', 7], ['dips', 9]])); pruefe(A.skillStand(ohne).mu.stufe === 0 && A.berechneSpielstand(s).training.skills === 2, 'knapp daneben zählt nicht, geschaffte Stufen geben XP');
  s.training.skills.kann.hs = 2; st = A.skillStand(s); pruefe(st.hs.stufe === 2 && A.planVon(s, 'SK').uebungen[1].id === 'hs_tippen' && A.berechneSpielstand(s).training.skills === 2, 'Kann ich schon: Stufe springt, aber ohne XP'); s.training.skills.kann.fl = 5; s.training.skills.fokus = ['fl', 'du']; pruefe(A.skillStand(s).fl.fertig && A.planVon(s, 'SK').uebungen[0].id === 'front_lever', 'fertiger Skill bleibt frisch');
  // Alter Stand: Tage wechseln, alte Wochen behalten ihr Ziel
  const alt = JSON.parse(JSON.stringify(profil())); for (const f of ['programm', 'programmNeu', 'skills']) delete alt.training[f]; alt.training.tage = [1, 3, 5]; const mo = A.montagVon(tag(-14)); alt.training.einheiten = [0, 2, 4].map(i => ein('O1', A.addTage(mo, i), [['bankdruecken', 8], ['rudern', 8]])); const alteWoche = JSON.parse(JSON.stringify(alt)); alteWoche.training.programm = 'muskeln'; const xpVor = A.berechneSpielstand(A.migriere(alteWoche)).xp, neu = A.migriere(alt);
  pruefe(neu.training.programm === 'athlet' && neu.training.programmNeu && neu.training.tage.join() === '1,2,4,6' && neu.training.ziele[mo] === 3, 'alter Stand bekommt den Athletenplan'); pruefe(A.berechneSpielstand(neu).xp === xpVor, 'XP und Level bleiben gleich', A.berechneSpielstand(neu).xp + ' statt ' + xpVor); pruefe(A.migriere(JSON.parse(JSON.stringify(neu))).training.tage.join() === '1,2,4,6', 'zweites Laden ändert nichts mehr');
  const eigen = JSON.parse(JSON.stringify(profil())); for (const f of ['programm', 'programmNeu', 'skills']) delete eigen.training[f]; eigen.training.rotation = ['A', 'B']; eigen.training.tage = [2, 5]; const e2 = A.migriere(eigen); pruefe(A.rotationVon(e2).join() === 'A,B' && e2.training.tage.join() === '2,5' && !e2.training.programmNeu, 'eigener Wechsel bleibt unangetastet');
  const boese = A.leeresTraining(); boese.programm = '<b>'; boese.skills = { fokus: ['mu', 'mu', 'x'], kann: { mu: 99, hs: -1, fl: '2', '<i>': 3 } }; boese.plaene = { SK: { name: 'x', uebungen: [{ id: '@1', saetze: 4 }, { id: '@9', saetze: 1 }, { id: 'dips', saetze: null, soll: 99 }] } }; A.pruefeTraining(boese); pruefe(boese.programm === 'athlet' && boese.skills.fokus.length === 2 && new Set(boese.skills.fokus).size === 2 && !boese.skills.kann.mu && !boese.skills.kann.hs && boese.plaene.SK.uebungen.length === 2 && boese.plaene.SK.uebungen[1].soll === null, 'kaputte Angaben werden ignoriert');
  // Meter, Hyrox-Kurs, Woche
  const m = profil(); m.training.einheiten = [0, 1, 2].map(i => ein('HX', tag(-20 + i), [['lauf_kurz', 400], ['schlitten', 20]])); for (const q of m.training.einheiten) q.uebungen[0].saetze.forEach(s => { s.kg = 0; }); pruefe(A.vorschlag(m, 'lauf_kurz').wdh === 450 && A.vorschlag(m, 'lauf_kurz').text.includes('Meter weiter') && A.volumen(m.training.einheiten[0]) === 0, 'Läufe steigern sich in Metern und zählen nicht als gehobenes Gewicht');
  const k = profil(); k.training.einheiten.push(ein('SK', tag(-2), [['klimmzuege', 5]])); k.training.sport.push({ id: 'hx', datum: tag(-1), art: 'hyrox', min: 60 }); pruefe(A.naechsterPlan(k, true) === 'O1' && A.muede(k).includes('Beine'), 'Hyrox-Kurs zählt als Hyrox-Tag, die Beine brauchen danach Pause'); pruefe(A.athletStand(k, tag(-1)).ausdauer.ist >= 12, 'Hyrox-Kurs füllt die Ausdauer');
  const zus = A.verschmelze((() => { const q = profil(); q.training.skills.kann.pl = 2; return q; })(), profil()); pruefe(zus.training.skills.kann.pl === 2, 'Zusammenführen behält Skills');
  // Form: aufbauen, halten, verlieren
  const f = profil(); f.training.einheiten = [-40, -38, -36, -34, -32, -30, -28, -26, -24].map(t => ein('O1', tag(t), [['bankdruecken', 8, 4], ['rudern', 8, 4]])); const sp = A.berechneSpielstand(f), F = A.formStand(f, sp.muskeln, sp.proTag); pruefe(F.verlauf.length > 30 && F.jetzt < F.hoch && F.woche < 0 && F.faellt.some(x => x.m.id === 'brust') && !F.bald.length, 'drei Wochen Pause: Form fällt, Brust baut ab'); const xpPause = sp.xp; f.training.einheiten.push(ein('O1', h, [['bankdruecken', 8, 4]])); const sp2 = A.berechneSpielstand(f), F2 = A.formStand(f, sp2.muskeln, sp2.proTag); pruefe(!F2.faellt.some(x => x.m.id === 'brust') && sp2.xp >= xpPause, 'ein Training stoppt den Abbau, XP gehen nie verloren');
  const w = profil(); w.training.einheiten = [-10, -8, -6].map(t => ein('O1', tag(t), [['bankdruecken', 8, 4]])); const sw = A.berechneSpielstand(w), W = A.formStand(w, sw.muskeln, sw.proTag); pruefe(W.bald.some(x => x.m.id === 'brust' && x.in === 2), 'sagt vorher, wann ein Muskel abbaut', JSON.stringify(W.bald.map(x => [x.m.id, x.in]))); const leer = profil(), sl = A.berechneSpielstand(leer); pruefe(A.formStand(leer, sl.muskeln, sl.proTag).jetzt === 1, 'ohne Training kein Fehler');
}
abschnitt('17) Übungen vormachen');
{
  const F = A.FIGUR, ids = Object.keys(A.UEBUNGEN).filter(id => !A.UEBUNGEN[id].eigen), tief = [], kaputt = [], steht = [];
  pruefe(ids.every(id => F.hat(id)), ids.length + ' Übungen, alle mit Animation', ids.filter(id => !F.hat(id)).join(', ')); pruefe(F.ids().every(id => A.UEBUNGEN[id]), 'keine Animation ohne Übung');
  for (const id of F.ids()) { const D = F.dauer(id); let weg = 0, vor = null; for (let i = 0; i < 48; i++) { const g = F.lage(id, D * i / 48), p = ['a', 'A', 'f', 'F'].flatMap(k => g[k]).concat([g.H, g.S]); if (!p.flat().every(Number.isFinite)) kaputt.push(id); if (Math.min(...p.map(q => q[1])) < 0) tief.push(id + ' ' + Math.round(Math.min(...p.map(q => q[1])))); if (vor) p.forEach((q, j) => { weg = Math.max(weg, Math.hypot(q[0] - vor[j][0], q[1] - vor[j][1])); }); vor = p; } if (!F.steht(id) && weg < .5 && !['handgelenk', 'katzekuh'].includes(id)) steht.push(id); /* dort bewegen sich nur Hand und Wirbelsäule */ if (!(D > 300 && D < 9000)) kaputt.push(id + ' Dauer'); }
  pruefe(!kaputt.length, 'alle Gelenke berechenbar', kaputt.join(', ')); pruefe(!new Set(tief).size, 'niemand sinkt in den Boden', [...new Set(tief)].join(', ')); pruefe(!steht.length, 'alles bewegt sich, außer den Halteübungen', steht.join(', '));
}
console.log(`\n${fehler ? '❌' : '✅'} ${ok} Prüfungen ok, ${fehler} fehlgeschlagen.`);
process.exit(fehler ? 1 : 0);
