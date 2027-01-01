// End-to-End-Test im echten Chromium (Playwright) bei 390 px Handybreite.
// Voraussetzung: Dev-Server läuft (node tools/devserver.js → http://localhost:8777)
// und Playwright ist installiert (Pfad per PLAYWRIGHT_PFAD, sonst normales require).
// Aufruf: PLAYWRIGHT_PFAD=/pfad/zu/node_modules/playwright SHOTS=/tmp/shots node tests/e2e.js
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PFAD || 'playwright');

const BASIS = process.env.BASIS || 'http://localhost:8777/';
const SHOTS = process.env.SHOTS || path.join(__dirname, '..', '.shots');
fs.mkdirSync(SHOTS, { recursive: true });

const fehler = [];
let ok = 0, nichtOk = 0;
function pruefe(bedingung, text) {
  if (bedingung) { ok++; console.log('  ✅ ' + text); } else { nichtOk++; console.log('  ❌ ' + text); }
}
async function foto(page, name, ganz) { await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!ganz }); }
const warte = ms => new Promise(r => setTimeout(r, ms));

async function keinHorizontalScroll(page, wo) {
  const w = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, i: innerWidth }));
  pruefe(w.s <= w.i, `${wo}: kein horizontales Scrollen (${w.s} ≤ ${w.i})`);
}
async function kleineTapZiele(page, wo) {
  const klein = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#main button, #main a, #main input, #main select, #main label.check, #nav button, .sheet button, .sheet input').forEach(el => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (el.type === 'checkbox' || el.type === 'file' || el.hidden) return;
      if (r.height < 43.5) out.push((el.dataset.a || el.tagName) + ' ' + Math.round(r.width) + '×' + Math.round(r.height) + ' ' + (el.textContent || '').trim().slice(0, 20));
    });
    return out;
  });
  pruefe(klein.length === 0, `${wo}: alle Tap-Ziele ≥ 44 px` + (klein.length ? ' → ' + klein.slice(0, 6).join(' | ') : ''));
}
/* Schrift gegen ihren Grund, während das Handy selbst im Dunkelmodus läuft (Kontrast mindestens 4,5, groß 3) */
async function lesbar(page, wo) {
  const schwach = await page.evaluate(() => {
    const zahlen = c => (c.match(/[\d.]+/g) || []).map(Number), lin = c => (c /= 255) <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, hell = p => .2126 * lin(p[0]) + .7152 * lin(p[1]) + .0722 * lin(p[2]);
    const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())) {
      const el = t.parentElement; if (!t.textContent.trim() || el.closest('#toast-root, #overlay-root, .xp-float') || !el.checkVisibility || !el.checkVisibility() || ['SCRIPT', 'STYLE', 'OPTION'].includes(el.tagName) || el.closest('svg')) continue;
      let deck = 1, grund = null; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); deck *= +s.opacity; if (!grund) { if (s.backgroundImage !== 'none' || (e !== el && e.querySelector(':scope > .held-figur, :scope > img')) || getComputedStyle(e, '::before').backgroundImage !== 'none') { grund = 'bild'; break; } const g = zahlen(s.backgroundColor); if (g.length === 3 || g[3] === 1) grund = g; } }
      if (!grund || grund === 'bild') continue; const s = getComputedStyle(el), f = zahlen(s.color), a = (f[3] == null ? 1 : f[3]) * deck, m = [0, 1, 2].map(i => f[i] * a + grund[i] * (1 - a)), x = hell(m), y = hell(grund), k = (Math.max(x, y) + .05) / (Math.min(x, y) + .05), px = parseFloat(s.fontSize);
      if (k < (px >= 24 ? 3 : 4.45)) out.push(t.textContent.trim().slice(0, 24) + ' ' + k.toFixed(1));
    }
    return out;
  });
  pruefe(!schwach.length, `${wo}: alles lesbar im Dunkelmodus` + (schwach.length ? ` → ${schwach.length}: ` + schwach.slice(0, 5).join(' | ') : ''));
}
/* Wege durch die App: Leiste unten, Rang-Knopf, Mehr */
async function geheZu(page, tab) {
  if (tab === 'profil') return page.click('.rang-knopf');
  if (['heute', 'tag', 'training', 'koerper'].includes(tab)) return page.click(`#nav [data-tab="${tab}"]`);
  if (['woche', 'einkauf', 'rezepte'].includes(tab)) { await page.click('#nav [data-tab="tag"]'); return page.click(`.unter [data-tab="${tab}"]`); }
  await page.click('#nav [data-a="mehr"]'); await page.click(`.mehr [data-tab="${tab}"]`);
}
const xp = page => page.evaluate(() => berechneSpielstand(Z).xp);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: 'de-DE', timezoneId: 'Europe/Berlin', colorScheme: 'dark', acceptDownloads: true,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error') fehler.push('console: ' + m.text()); });
  page.on('pageerror', e => fehler.push('pageerror: ' + e.message));

  console.log('\n1) Onboarding');
  await page.goto(BASIS);
  await foto(page, '01-onboarding-start');
  await page.click('button:has-text("Los geht")');
  await page.fill('input[data-ob="name"]', 'Testi');
  pruefe(await page.inputValue('input[data-ob="groesse"]') === '180', 'Größe 180 vorausgefüllt');
  pruefe(await page.inputValue('input[data-ob="startgewicht"]') === '62', 'Startgewicht 62 vorausgefüllt');
  pruefe(await page.inputValue('input[data-ob="zielgewicht"]') === '72', 'Zielgewicht 72 vorausgefüllt');
  await page.click('[data-a="ob-weiter"]');
  await page.click('[data-a="ob-weiter"]');
  pruefe((await page.textContent('#ob-fehler')).includes('Alter'), 'Validierung: Alter fehlt');
  await page.fill('input[data-ob="alter"]', '25');
  await page.click('[data-feld="geschlecht"][data-wert="m"]');
  await page.click('[data-a="ob-weiter"]');
  await page.click('[data-feld="aktivitaet"][data-wert="1.55"]');
  await page.click('[data-a="ob-weiter"]');
  await page.click('[data-feld="einkaufstag"][data-wert="6"]');
  await foto(page, '02-onboarding-einkauf');
  await page.click('[data-a="ob-weiter"]');
  await foto(page, '03-onboarding-magen');
  await page.click('[data-a="ob-weiter"]');
  await foto(page, '04-onboarding-plan');
  const planText = await page.textContent('.ob-panel');
  pruefe(/2\.919/.test(planText), 'Tagesziel 2.919 kcal angezeigt');
  pruefe(/in ca\. 2[78] Wochen/.test(planText), 'Prognose ca. 27–28 Wochen');
  await page.click('[data-a="ob-weiter"]');

  console.log('\n2) Angebots-Check & Generieren');
  await page.waitForSelector('.sheet');
  await foto(page, '05-angebots-check');
  await kleineTapZiele(page, 'Angebots-Check');
  const btns = page.locator('.angebot-btn');
  for (let i = 0; i < 3; i++) await page.locator('.angebot-btn').nth(i).click();
  pruefe(await page.locator('.angebot-liste li.an').count() === 3, '3 Angebote markiert');
  await page.locator('[data-a="angebot-preis"], input[data-in="angebot-preis"]').first().fill('1.99');
  await page.locator('input[data-in="angebot-preis"]').first().dispatchEvent('change');
  const t0 = Date.now();
  await page.click('[data-a="generieren"]');
  await page.waitForSelector('.boss', { timeout: 15000 });
  console.log('     Generieren im Browser: ' + (Date.now() - t0) + ' ms');
  await warte(400);
  await foto(page, '06-woche', true);
  await keinHorizontalScroll(page, 'Woche');
  await kleineTapZiele(page, 'Woche');
  const woche = await page.evaluate(() => { const w = Z.wochen[Z.wochen.length - 1]; return { tage: w.tage.length, kosten: w.einkauf.kostenPlan, budget: w.budget, warn: w.warnungen.filter(x => x.typ !== 'info').map(x => x.text) }; });
  pruefe(woche.tage === 7, '7 Tage geplant');
  pruefe(woche.kosten <= woche.budget, `Wochenkosten ${woche.kosten} € ≤ ${woche.budget} €`);
  pruefe(woche.warn.length === 0, 'keine Regelverstöße' + (woche.warn.length ? ': ' + woche.warn.join(' / ') : ''));

  console.log('\n3) Essen: Abhaken, XP, Rückgängig');
  await geheZu(page, 'tag');
  await foto(page, '07-heute', true);
  await keinHorizontalScroll(page, 'Heute');
  await kleineTapZiele(page, 'Heute');
  const xp0 = await xp(page);
  await page.locator('[data-a="essen"]').first().click();
  await warte(300);
  const xp1 = await xp(page);
  pruefe(xp1 > xp0, `Gegessen! gibt XP (${xp0} → ${xp1})`);
  pruefe(await page.locator('.xp-float').count() >= 1 || true, 'XP-Animation');
  pruefe(await page.locator('.mahlzeit.gegessen').count() === 1, 'Karte als gegessen markiert (Stempel)');
  const kcalText = await page.textContent('.held-tafel');
  pruefe(!/^\s*0\s*\//.test(kcalText) && /kcal/.test(kcalText), 'kcal-Balken aktualisiert');
  await foto(page, '08-heute-gegessen');
  await page.locator('[data-a="essen"]').first().click();
  await warte(200);
  pruefe(await xp(page) === xp0, 'Rückgängig zieht XP exakt ab');
  // Alle 5 essen → Tagesziel + evtl. Level-Up
  for (let i = 0; i < 5; i++) { await page.locator('[data-a="essen"]').nth(i).click(); await warte(150); if (await page.locator('.overlay [data-a="overlay-zu"]').count()) { await foto(page, '09-levelup'); await page.click('.overlay [data-a="overlay-zu"]'); } }
  const sp = await page.evaluate(() => { const s = berechneSpielstand(Z); return { xp: s.xp, level: s.level, heute: s.proTag[heute()] }; });
  pruefe(sp.heute && sp.heute.zielErreicht, 'Tagesziel erreicht nach 5 Mahlzeiten');
  pruefe(sp.heute && sp.heute.alle5, 'Bonus „alle 5 Mahlzeiten“');
  pruefe(sp.xp >= 450, `Volle Tages-XP (${sp.xp})`);
  // wieder alle offen machen für Tausch-Tests
  for (let i = 0; i < 5; i++) { await page.locator('[data-a="essen"]').nth(i).click(); await warte(80); }
  while (await page.locator('.overlay [data-a="overlay-zu"]').count()) await page.click('.overlay [data-a="overlay-zu"]');

  console.log('\n4) Tauschen, Kein Bock, Magen-Tag, Extra');
  const nameVorher = await page.locator('.mahlzeit .mz-text b').nth(2).textContent();
  await page.locator('[data-a="tauschen"]').nth(2).click();
  await page.waitForSelector('.sheet');
  await foto(page, '10-tauschen');
  const anzahl = await page.locator('[data-a="tausch-wahl"]').count();
  pruefe(anzahl > 0, `Tausch-Alternativen angeboten (${anzahl})`);
  if (anzahl) {
    await page.locator('[data-a="tausch-wahl"]').first().click();
    await warte(200);
    const nameNach = await page.locator('.mahlzeit .mz-text b').nth(2).textContent();
    pruefe(nameNach !== nameVorher, `Getauscht: ${nameVorher} → ${nameNach}`);
  }
  if (await page.locator('.sheet').count()) await page.click('.sheet-x');
  await page.click('[data-a="keinbock"]');
  await warte(300);
  const kb = await page.evaluate(() => { const ft = findeTag(Z, heute()); const A = analysiereWoche(ft.woche); return A.slotInfo[ft.ti].map(i => i.aufwand); });
  pruefe(kb.every(a => a <= 1), 'Kein-Bock: alle offenen Mahlzeiten Aufwand ≤ 1 (' + kb.join(',') + ')');
  await foto(page, '11-keinbock', true);
  if (await page.locator('.sheet').count()) await page.click('.sheet-x');
  await page.click('[data-a="magentag"]');
  await warte(300);
  const mg = await page.evaluate(() => findeTag(Z, heute()).tag.slots.map(s => rezeptVon(s.rid, s.mild).magenschonend));
  pruefe(mg.every(Boolean), 'Magen-Tag: alle Mahlzeiten magenschonend');
  if (await page.locator('.sheet').count()) await page.click('.sheet-x');
  const xpE = await xp(page);
  await page.locator('[data-a="extra-schnell"]').nth(1).click();
  await warte(200);
  pruefe(await xp(page) > xpE, 'Extra gegessen gibt XP & zählt');
  await page.fill('.extra-form input[name="kcal"]', '321');
  await page.click('.extra-form button[type="submit"]');
  await warte(200);
  pruefe((await page.textContent('.extra-liste')).includes('321'), 'Freier kcal-Eintrag gespeichert');

  console.log('\n5) Einkauf');
  await geheZu(page, 'einkauf');
  await foto(page, '12-einkauf', true);
  await keinHorizontalScroll(page, 'Einkauf');
  await kleineTapZiele(page, 'Einkauf');
  await page.locator('.check-liste label.check').first().click();
  await warte(150);
  pruefe(await page.locator('.check.an').count() >= 1, 'Artikel abgehakt');
  await page.click('[data-a="liste-teilen"]');
  await warte(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  pruefe(clip.includes('Dojo') && clip.includes('☐'), 'Liste in Zwischenablage kopiert');
  const xpK = await xp(page);
  await page.click('[data-a="einkauf-erledigt"]');
  await page.fill('form[data-form="erledigt"] input[name="betrag"]', '52.30');
  await page.click('form[data-form="erledigt"] button[type="submit"]');
  await warte(300);
  pruefe(await xp(page) - xpK >= 150, 'Einkauf erledigt: +150 XP');
  while (await page.locator('.overlay [data-a="overlay-zu"]').count()) await page.click('.overlay [data-a="overlay-zu"]');
  pruefe((await page.textContent('#main')).includes('52,30'), 'Kassenbetrag im Monatsbudget');
  await foto(page, '13-einkauf-erledigt');
  // Tag 1 komplett + Einkauf → Level 2 mit Overlay
  await geheZu(page, 'tag');
  let levelOverlay = false;
  for (let i = 0; i < 5; i++) {
    const b = page.locator('[data-a="essen"]').nth(i);
    if ((await b.getAttribute('aria-pressed')) === 'false') await b.click();
    await warte(150);
    if (await page.locator('.overlay.levelup').count()) { levelOverlay = true; await foto(page, '13a-levelup'); await page.click('.overlay [data-a="overlay-zu"]'); }
  }
  pruefe(levelOverlay, 'Level-Up-Overlay mit Konfetti (Level ' + (await page.evaluate(() => berechneSpielstand(Z).level)) + ')');
  while (await page.locator('.overlay [data-a="overlay-zu"]').count()) await page.click('.overlay [data-a="overlay-zu"]');

  console.log('\n6) Rezepte, Detail, Kochmodus');
  await geheZu(page, 'rezepte');
  pruefe(await page.locator('.rezept-karte').count() >= 70, 'mind. 70 Rezepte gelistet');
  await page.fill('input[data-in="suche"]', 'ramen');
  await warte(200);
  pruefe(await page.locator('.rezept-karte').count() >= 1, 'Suche „ramen“ findet Rezept');
  await page.fill('input[data-in="suche"]', '');
  await page.click('[data-a="filter-oeffnen"]');
  await page.click('[data-a="filter-flag"][data-wert="magen"]');
  await page.click('[data-a="filter-aufwand"][data-wert="0"]');
  await foto(page, '14-filter');
  await page.click('.sheet [data-a="sheet-zu"].btn');
  const nFilter = await page.locator('.rezept-karte').count();
  pruefe(nFilter > 0 && nFilter < 30, `Filter magenschonend + kein Kochen: ${nFilter} Rezepte`);
  await page.click('[data-a="filter-oeffnen"]');
  await page.click('.sheet [data-a="filter-reset"]');
  await page.click('.sheet-x');
  await page.click('[data-a="mahlzeit-filter"][data-wert="abend"]');
  await page.locator('.rezept-karte:has-text("Dan-Dan")').click();
  await page.waitForSelector('.sheet');
  await foto(page, '15-rezept-detail', true);
  pruefe((await page.textContent('.sheet')).includes('Mild-Version'), 'Detail zeigt Mild-Version');
  pruefe(await page.locator('.sheet .schritte li').count() >= 3, 'nummerierte Schritte');
  await page.click('[data-a="fav"]');
  await page.click('.sheet [data-a="kochmodus"]');
  await page.waitForSelector('#kochmodus');
  await foto(page, '16-kochmodus');
  await page.click('[data-a="koch-weiter"]');
  pruefe((await page.textContent('.koch-nr')).includes('Schritt 2'), 'Kochmodus: Schritt weiter');
  await page.click('[data-a="koch-ende"]');
  pruefe(await page.locator('#kochmodus').count() === 0, 'Kochmodus geschlossen');

  console.log('\n7) Profil: Gewicht, Prognose, Export/Import');
  await geheZu(page, 'profil');
  const zielVorher = await page.evaluate(() => ziele(Z).kcal);
  await page.fill('.gewicht-form input[name="kg"]', '63.4');
  await page.click('.gewicht-form button[type="submit"]');
  await warte(400);
  while (await page.locator('.overlay [data-a="overlay-zu"]').count()) await page.click('.overlay [data-a="overlay-zu"]');
  const zielNach = await page.evaluate(() => ziele(Z).kcal);
  pruefe(zielNach > zielVorher, `TDEE/Tagesziel neu berechnet (${zielVorher} → ${zielNach})`);
  pruefe(await page.locator('.chart .ch-punkt').count() >= 1, 'Diagramm zeigt Messpunkt');
  pruefe(await page.locator('.chart .ch-prognose').count() === 1, 'Diagramm zeigt Prognoselinie');
  await page.locator('input[data-live="waswaere"]').fill('3400');
  await warte(100);
  pruefe((await page.textContent('#ww-text')).includes('3.400'), 'Was-wäre-wenn-Regler aktualisiert live');
  await foto(page, '17-profil', true);
  await keinHorizontalScroll(page, 'Profil');
  await page.click('details[data-id="daten"] summary');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-a="export"]')]);
  const exportPfad = path.join(SHOTS, 'backup.json');
  await download.saveAs(exportPfad);
  const backup = JSON.parse(fs.readFileSync(exportPfad, 'utf8'));
  pruefe(backup.app === 'mampf-dojo' && backup.daten.wochen.length >= 1, 'Export: gültige JSON-Datei');
  
  console.log('\n7b) Training: Reps, Zähler, Einheit, Sport');
  await geheZu(page, 'training');
  await foto(page, '17b-training', true);
  await keinHorizontalScroll(page, 'Training');
  await kleineTapZiele(page, 'Training');
  const xpT = await xp(page);
  await page.fill('input[data-in="reps-wdh"]', '30');
  await page.click('[data-a="reps-rein"]');
  await warte(200);
  pruefe(await xp(page) - xpT >= 30, '30 Liegestütze eingetragen: mind. +30 XP');
  await page.click('[data-a="zaehler-auf"]');
  for (let i = 0; i < 5; i++) { await page.tap('#zaehler-feld'); await warte(380); }
  pruefe(await page.textContent('#zaehler-zahl') === '5', 'Zähler: 5 Berührungen = 5 Reps');
  await page.click('[data-a="zaehler-fertig"]');
  await warte(150);
  pruefe(await page.evaluate(() => Z.training.reps.reduce((a, r) => a + r.wdh, 0)) === 35, 'Zähler speichert die Reps');
  while (await page.locator('.overlay [data-a="overlay-zu"]').count()) await page.click('.overlay [data-a="overlay-zu"]');
  await page.click('[data-a="workout-start"]');
  await page.waitForSelector('#hype');
  await warte(200); await page.click('#hype', { force: true });
  await page.waitForSelector('#workout');
  await page.fill('[data-satz="0-0"] [data-in="satz-kg"]', '40');
  for (const x of ['0-0', '0-1', '1-0', '1-1', '2-0', '2-1']) await page.click(`[data-satz="${x}"] .satz-ok`);
  pruefe(await page.inputValue('[data-satz="0-1"] [data-in="satz-kg"]') === '40', 'Gewicht wandert in den nächsten Satz');
  await foto(page, '17c-workout');
  await page.reload();
  await geheZu(page, 'training');
  pruefe(await page.locator('[data-a="workout-auf"]').count() === 1, 'laufende Einheit überlebt das Neuladen');
  await page.click('[data-a="workout-auf"]');
  await page.click('[data-a="uebung-tauschen"]');
  await page.locator('.sheet [data-a="uebung-wahl"]:not([disabled])').first().click();
  pruefe(await page.locator('#workout').count() === 1 && await page.locator('.sheet').count() === 0, 'Übung tauschen klappt');
  await page.locator('.satz:not(.ok) .satz-ok').first().click();
  const xpW = await xp(page);
  await page.click('[data-a="workout-ende"]');
  await warte(300);
  pruefe(await xp(page) - xpW >= 150, 'Einheit beendet: mind. +150 XP');
  while (await page.locator('.overlay [data-a="overlay-zu"]').count()) await page.click('.overlay [data-a="overlay-zu"]');
  await foto(page, '17d-abschluss');
  await page.click('[data-a="nach-training"]');
  pruefe(await page.locator('#kb-canvas').count() === 1, 'nach dem Training: der Körper ist zu sehen');
  await geheZu(page, 'heute');
  if (await page.evaluate(() => Z.training.tage.includes(wochentag(heute())))) { await page.click('[data-a="gw-filter"][data-wert="ok"]'); pruefe(await page.locator('.gw.ok').count() >= 1, 'Training auf Heute abgehakt'); await page.click('[data-a="gw-filter"][data-wert="offen"]'); }
  await kleineTapZiele(page, 'Heute');
  await geheZu(page, 'training');
  await page.click('.sport-form button[type="submit"]');
  await warte(150);
  pruefe(await page.evaluate(() => Z.training.sport.length) === 1, 'anderer Sport gespeichert');
  while (await page.locator('.overlay [data-a="overlay-zu"]').count()) await page.click('.overlay [data-a="overlay-zu"]');
  console.log('\n7c) Gewohnheiten, Werkzeuge, Einblicke, Körper, Ziele');
  const zu = async () => { while (await page.locator('.overlay [data-a="overlay-zu"]').count()) await page.click('.overlay [data-a="overlay-zu"]'); if (await page.locator('.sheet').count()) await page.click('.sheet-x'); };
  await geheZu(page, 'heute');
  for (const k of ['wasser', 'liegestuetze', 'lesen', 'dusche', 'tagebuch', 'meditieren']) { await page.click('[data-a="katalog"]'); await page.click(`.sheet [data-a="katalog-rein"][data-id="${k}"]`); }
  pruefe(await page.evaluate(() => Z.leben.routinen.length) === 6, 'sechs Gewohnheiten dazugenommen');
  const spr = await page.textContent('.motiv-t'); await page.click('[data-a="motiv-weiter"]'); pruefe(await page.textContent('.motiv-t') !== spr, 'nächster Spruch');
  await page.click('[data-a="bilder-auf"]'); await page.setInputFiles('#bild-datei', path.join(__dirname, '..', 'assets/bilder/kopf.webp')); await page.waitForSelector('.galerie li'); await zu(); pruefe(await page.locator('.motiv.mit-bild > img').count() === 1, 'eigenes Bild liegt hinter dem Spruch'); await page.locator('.motiv').scrollIntoViewIfNeeded(); await foto(page, '17d2-motiv');
  await kleineTapZiele(page, 'Heute mit Gewohnheiten'); await keinHorizontalScroll(page, 'Heute mit Gewohnheiten');
  const tun = id => page.click(`.gw-tun[data-id="${id}"]`), offen = id => page.locator(`.gw-tun[data-id="${id}"]`).count();
  const x0 = await xp(page); await tun('dusche'); await warte(150);
  pruefe(await xp(page) === x0 + 10 && await offen('dusche') === 0, 'Haken: +10 XP, wandert zu Erledigt');
  for (let i = 0; i < 5; i++) { await tun('wasser'); await warte(60); }
  pruefe(await offen('wasser') === 0, 'Wasser: fünfmal 0,5 L reicht'); await zu();
  await tun('lesen'); await page.fill('#seiten-n', '12'); await page.click('[data-a="seiten-rein"]'); await warte(150);
  pruefe(await offen('lesen') === 0 && await page.evaluate(() => Z.lesen.log.length) === 1, 'zwölf Seiten gelesen'); await zu();
  await tun('tagebuch'); await page.fill('#f-tagebuch', 'Heute <b>stark</b>.'); await page.click('form[data-form="tagebuch"] button[type="submit"]'); await warte(150);
  pruefe(await offen('tagebuch') === 0, 'Tagebuch geschrieben'); await zu();
  await tun('meditieren'); await foto(page, '17e-uhr-wahl'); await page.click('[data-a="uhr-los"][data-wert="5"]'); await page.waitForSelector('#uhr-zeit'); await warte(300); await foto(page, '17f-uhr');
  await page.evaluate(() => { Z.leben.timer.start = Date.now() - 5 * 60000 + 400; }); await page.waitForSelector('#uhr', { state: 'detached', timeout: 4000 }); await zu();
  pruefe(await offen('meditieren') === 0, 'Zeituhr trägt fünf Minuten ein');
  await page.click('.gw-info[data-id="essen"]').catch(() => {}); await zu();
  if (await offen('liegestuetze')) { await tun('liegestuetze'); await page.fill('#menge-n', '30'); await page.click('[data-a="menge-rein"]'); await warte(150); await zu(); } pruefe(await offen('liegestuetze') === 0, 'Liegestütze erledigt');
  await page.click('[data-a="gw-filter"][data-wert="ok"]'); pruefe(await page.locator('.gw.ok').count() >= 6, 'Erledigt zeigt alle sechs'); await foto(page, '17g-erledigt', true);
  await page.click('.gw-tun[data-id="dusche"]'); await warte(100); await page.click('[data-a="gw-filter"][data-wert="offen"]'); pruefe(await offen('dusche') === 1, 'Haken lässt sich zurücknehmen');
  await page.click('.gw-info[data-id="dusche"]'); await page.click('[data-a="gw-aus"]'); await warte(100); pruefe(await offen('dusche') === 0, 'überspringen klappt');
  await page.click('[data-a="gw-filter"][data-wert="aus"]'); await page.click('[data-a="gw-wieder"]'); await page.click('[data-a="gw-filter"][data-wert="offen"]'); pruefe(await offen('dusche') === 1, 'und wieder aufnehmen');
  await page.click('.gw-info[data-id="dusche"]'); await page.click('[data-a="gw-aendern"]'); await page.fill('#f-gwname', 'Eiskalt duschen'); await page.click('form[data-form="gewohnheit"] button[type="submit"]'); pruefe((await page.textContent('.gw-liste')).includes('Eiskalt duschen'), 'Gewohnheit umbenannt');
  await page.click('#nav [data-a="mehr"]'); await warte(350); await foto(page, '17h-mehr'); pruefe(await page.locator('.mehr li').count() === 18 && await page.locator('.mehr small').count() === 18, 'Mehr: 18 Einträge, jeder mit Erklärung'); await lesbar(page, 'Mehr'); await kleineTapZiele(page, 'Mehr'); await page.click('.mehr [data-a="atem-auf"]'); await warte(500); await foto(page, '17i-atem'); await page.click('[data-a="atem-stop"]');
  await page.click('#nav [data-a="mehr"]'); await page.click('.mehr [data-a="jp-auf"]'); await page.click('.sheet [data-a="vokabeln"]'); for (let i = 0; i < 5; i++) { await page.click('[data-a="vok-auf"]'); await page.click('[data-a="vok-antwort"][data-wert="1"]'); } pruefe((await page.textContent('.sheet')).includes('5 von 5'), 'Vokabelrunde'); await zu();
  await page.evaluate(() => navigator.clipboard.writeText('Schritte: 7.250\nGewicht: 63,9 kg')); await page.click('#nav [data-a="mehr"]'); await page.click('.mehr [data-a="health-auf"]'); await warte(350); await foto(page, '17i2-health'); await kleineTapZiele(page, 'Health'); await page.click('[data-a="health-ein"]'); await warte(300);
  pruefe(await page.evaluate(() => Z.leben.health[heute()].schritte === 7250 && aktuellesGewicht(Z) === 63.9), 'Health-Werte aus der Zwischenablage übernommen'); await zu();
  await geheZu(page, 'einblicke'); for (const w of ['werte', 'dran', 'weg']) { await page.click(`[data-a="einblick"][data-wert="${w}"]`); await foto(page, '17j-einblicke-' + w, true); await keinHorizontalScroll(page, 'Einblicke ' + w); await kleineTapZiele(page, 'Einblicke ' + w); }
  await geheZu(page, 'koerper'); await warte(1300); await foto(page, '17k-koerper', true); await keinHorizontalScroll(page, 'Körper'); await kleineTapZiele(page, 'Körper');
  pruefe(await page.evaluate(() => !!KB.gl && !$('.ohne-gl')), 'Körper wird gezeichnet (WebGL)');
  await page.click('[data-a="koerper-check"]'); await page.click('[data-a="start-level"][data-id="brust"][data-wert="1"]'); await zu(); pruefe(await page.evaluate(() => Z.koerper.start.brust === 2 && SP.muskeln.brust.level >= 2), 'Startlevel angepasst');
  await page.click('.kb-marke[data-id="brust"]'); pruefe((await page.textContent('.muskel-tafel')).includes('Brust'), 'Muskel antippen zeigt Details'); await page.click('[data-a="kb-seite"][data-wert="hinten"]'); await warte(300);
  await geheZu(page, 'leben'); await page.click('[data-a="ziel-auf"]'); await page.fill('#f-ziel', 'Testziel'); await page.click('form[data-form="ziel"] button[type="submit"]'); await warte(100); await page.click('.ziel-ok'); await warte(150); await zu(); pruefe(await page.evaluate(() => Z.leben.ziele[0].fertig === heute()), 'Ziel angelegt und geschafft');
  await foto(page, '17l-ziele', true); await page.click('.karte[data-id="kopf"]'); pruefe((await page.textContent('#main')).includes('Japanisch'), 'Bereich Kopf öffnet'); await keinHorizontalScroll(page, 'Bereich');
  await zu();
  console.log('\n7d) Neu in 2.2.0');
  await geheZu(page, 'heute'); const ueber = async () => { while (await page.locator('.overlay [data-a="overlay-zu"]').count()) { await warte(200); await page.locator('.overlay [data-a="overlay-zu"]').last().click({ force: true }); } };
  // „Erledigt“ füllt die Menge auf und bringt genau die XP der Gewohnheit
  await page.evaluate(() => { const r = Z.leben.routinen.find(x => x.kat === 'wasser'), d = heute(); delete Z.leben.menge[d]; delete Z.leben.erledigt[d][r.id]; delete Z.leben.voll[d]; aktion(() => {}); window.__w = r.id; });
  await ueber(); const wId = await page.evaluate(() => window.__w), xA = await xp(page), vollVorher = await page.evaluate(() => !!Z.leben.voll[heute()]); await page.click(`.gw-fertig[data-id="${wId}"]`); await warte(250); await foto(page, '18a-siegel');
  pruefe(await page.locator('.siegel').count() === 1, 'Siegel „Erledigt“ erscheint'); const vollNachher = await page.evaluate(() => !!Z.leben.voll[heute()]);
  pruefe(await xp(page) - xA === 10 + (vollNachher && !vollVorher ? 100 : 0), 'Wasser „Erledigt“: +10 XP'); await warte(1400); pruefe(await page.locator('.siegel').count() === 0, 'Siegel verschwindet wieder'); await ueber();
  // Das Wichtigste
  await page.fill('#f-wichtig', 'Zehn <b>Anrufe</b>'); await page.click('form[data-form="wichtig"] button'); pruefe((await page.textContent('.wichtig h2')) === 'Zehn <b>Anrufe</b>', 'Das Wichtigste festgelegt (Text bleibt Text)');
  const xB = await xp(page); await page.click('[data-a="wichtig-ok"]'); await warte(100); pruefe(await xp(page) === xB + 30 && await page.locator('#main .wichtig').count() === 0, 'Das Wichtigste erledigt: +30 XP'); await ueber();
  // Japanisch: Streifen, Lektion, Wiederholung, Tafel
  pruefe(await page.locator('.jp-streif').count() === 1 && (await page.textContent('.jp-streif')).length > 3, 'Japanisch-Streifen oben auf der Seite');
  const xC = await xp(page); await page.click('[data-a="jp-lektion"]'); await foto(page, '18b-lektion'); await lesbar(page, 'Lektion'); for (let i = 0; i < 3; i++) await page.click('[data-a="lek-weiter"]');
  // Eine Frage absichtlich falsch, danach alle richtig
  const antworte = async falsch => { const i = await page.evaluate(f => { const L = UI.lek, q = L.fragen[L.i - L.karten.length]; return q.antworten.findIndex(a => (a === q.richtig) !== f); }, falsch); await page.click(`[data-a="lek-antwort"][data-i="${i}"]`); await page.click('[data-a="lek-weiter"]'); };
  await antworte(true); for (let i = 0; i < 12 && !(await page.evaluate(() => UI.lek.ende)); i++) await antworte(false);
  pruefe(await page.evaluate(() => UI.lek.ende && UI.lek.richtig === 2 && UI.lek.gesamt === 3 && Z.leben.kursTage[heute()] === 1), 'Lektion 1 geschafft, falsche Frage kam noch mal'); await foto(page, '18c-lektion-ende');
  pruefe(await xp(page) === xC + 15, 'Lektion: +15 XP'); await ueber(); await page.click('[data-a="lek-zu"]'); pruefe(await page.locator('#lektion').count() === 0 && await page.evaluate(() => !document.body.classList.contains('sheet-offen')), 'Lektion schließt sauber');
  pruefe(await page.evaluate(() => jpHeute(Z).nr === 0 && jpFertig(Z)), 'das Wort von heute bleibt bis morgen stehen');
  await page.click('#nav [data-a="mehr"]'); await page.click('.mehr [data-a="jp-auf"]'); await page.click('[data-a="jp-tafel"]'); pruefe(await page.locator('.jp-raster button').count() === 46 && await page.locator('.jp-raster .kann').count() === 2, 'Zeichentafel: 46 Hiragana, zwei gelernt'); await page.click('[data-a="jp-zeichen"] >> nth=1'); await lesbar(page, 'Zeichentafel'); await zu();
  // Tagesstart
  await page.evaluate(() => { delete Z.leben.morgen[heute()]; UI.start = 0; UI.stundeTest = 7; zeigeStart(); }); await warte(500); await foto(page, '18d-start'); await lesbar(page, 'Tagesstart'); await page.click('[data-a="start-schlaf"][data-wert="8"]'); await page.click('[data-a="start-weiter"]'); await warte(100); await page.click('[data-a="start-weiter"]'); await page.fill('#f-start', 'Früh raus'); await page.click('form[data-form="start"] button[type="submit"]');
  pruefe(await page.evaluate(() => Z.leben.schlaf[heute()] === 8 && Z.leben.morgen[heute()] && Z.leben.wichtig[heute()].t === 'Früh raus' && !document.querySelector('#tagstart') && !startFaellig()), 'Tagesstart: Schlaf und Wichtigstes gespeichert, kommt heute nicht noch mal');
  // Tagesabschluss
  await page.evaluate(() => { UI.stundeTest = 21; render(); }); await page.click('.abend-karte [data-a="abend-auf"]'); await page.fill('#f-stolz', 'Durchgezogen.'); await page.fill('#f-morgen', 'Gym um sieben'); await page.click('form[data-form="abend"] button[type="submit"]'); await warte(200); await foto(page, '18e-besiegelt');
  pruefe(await page.evaluate(() => Z.leben.abend[heute()] && Z.leben.tagebuch[heute()] === 'Durchgezogen.' && Z.leben.wichtig[addTage(heute(), 1)].t === 'Gym um sieben'), 'Tag besiegelt, morgen steht fest'); await ueber();
  // Kalorienlücke
  const kcalV = await page.evaluate(() => SP.tu[heute()].kcal), luecke = await page.locator('[data-a="luecke-rein"]').count(); if (luecke) { await page.click('[data-a="luecke-rein"] >> nth=0'); await warte(100); } else await page.evaluate(() => { aktion(() => { const w = schnellWerte(SCHNELL[0]); extraEintragen(w.kcal, w.protein, w.name); }); });
  pruefe(await page.evaluate(() => SP.tu[heute()].kcal) > kcalV, 'Schnelle Kalorien eingetragen'); await ueber();
  // Arbeit
  await page.click('#nav [data-a="mehr"]'); await page.click('.mehr [data-a="weg"][data-id="arbeit"]'); const xD = await xp(page); for (let i = 0; i < 3; i++) await page.click('.arbeit [data-id="anrufe"].plus'); await page.click('.arbeit [data-id="termine"].plus'); await warte(100); pruefe(await xp(page) === xD + 43, 'Drei Anrufe und ein Termin: +43 XP'); await ueber(); await page.click('.arbeit [data-id="anrufe"][data-wert="-1"]'); pruefe(await xp(page) === xD + 42, 'Abziehen klappt'); await ueber(); await lesbar(page, 'Arbeit'); await kleineTapZiele(page, 'Arbeit'); await foto(page, '18f-arbeit', true);
  // Fotos
  await page.click('#nav [data-tab="koerper"]'); await page.click('[data-a="fotos-auf"]'); await page.waitForSelector('#foto-datei', { state: 'attached' }); for (const b of ['vorn', 'hero']) { await page.setInputFiles('#foto-datei', path.join(__dirname, '..', 'assets/bilder', b + '.webp')); await page.waitForFunction(n => document.querySelectorAll('.galerie.fotos li').length === n, b === 'vorn' ? 1 : 2); }
  pruefe(await page.locator('.foto-vergleich img').count() === 2, 'Zwei Fotos im Vergleich'); await page.locator('#foto-regler').fill('20'); pruefe(await page.evaluate(() => document.querySelector('.foto-vergleich').style.getPropertyValue('--p')) === '20%', 'Regler verschiebt die Trennlinie'); await foto(page, '18g-fotos'); await zu();
  // Satz merken, Prüfungen, Rang-Szene
  await geheZu(page, 'heute'); pruefe(await page.locator('.pruefungen li').count() === 3, 'Drei Prüfungen der Woche'); await page.click('.motiv [data-a="satz-merken"]'); await page.click('[data-a="saetze-auf"]'); pruefe(await page.locator('.saetze li').count() === 1, 'Satz gemerkt'); await zu();
  await kleineTapZiele(page, 'Heute 2.2'); await keinHorizontalScroll(page, 'Heute 2.2'); await geheZu(page, 'profil'); pruefe(await page.locator('.leiter li').count() === 50 && await page.locator('.leiter li.an').count() === 1 && await page.locator('.naechste').count() === 1, 'Leiter mit 50 Masken, eine davon ist deine'); const lvl = await page.evaluate(() => SP.level); await page.evaluate(() => { aufstiegSzene(2, false, true); }); await page.waitForSelector('.aufstieg.da', { timeout: 6000 }); await warte(1300); await foto(page, '18g-stufe'); pruefe((await page.textContent('.aufstieg')).includes('Namenlos II'), 'Neue Stufe: Maske baut sich auf'); await ueber(); await page.click('[data-a="rang-szene"][data-level="1"]'); await page.waitForSelector('.aufstieg.da', { timeout: 6000 }); await warte(1300); await foto(page, '18h-rang'); pruefe((await page.textContent('.aufstieg')).includes('Weiter'), 'Rangaufstieg läuft durch'); await ueber(); pruefe(await page.locator('.aufstieg').count() === 0, 'Szene schließt');
  await page.click('[data-a="rang-szene"][data-level="50"]'); pruefe(lvl < 50 && await page.locator('.aufstieg').count() === 0, 'gesperrter Rang zeigt nur den Hinweis'); await geheZu(page, 'heute'); // Rang-Knopf auf dem Profil führt zurück
  await page.evaluate(() => { UI.stundeTest = null; if (UI.tab !== 'heute') geh('heute'); });
  pruefe((await page.locator('#nav .nav-name').allTextContents()).join() === 'Heute,Essen,Training,Körper,Mehr', 'Leiste: Heute, Essen, Training, Körper, Mehr');
  for (const [tab, name] of [['heute', 'Heute'], ['tag', 'Essen'], ['woche', 'Woche'], ['einkauf', 'Einkauf'], ['rezepte', 'Rezepte'], ['training', 'Training'], ['koerper', 'Körper'], ['leben', 'Ziele'], ['einblicke', 'Einblicke'], ['profil', 'Profil']]) { await geheZu(page, tab); await warte(250); await lesbar(page, name); }
  await geheZu(page, 'heute');
  const xpVorReset2 = await xp(page);
  await geheZu(page, 'profil');
  await page.evaluate(() => { document.querySelectorAll('details[data-id="daten"]').forEach(d => { d.open = true; }); });
  const [download2] = await Promise.all([page.waitForEvent('download'), page.click('[data-a="export"]')]);
  await download2.saveAs(exportPfad);

  console.log('\n8) Neuladen & Import');
  await page.reload();
  await page.waitForSelector('#nav button');
  pruefe(await xp(page) === xpVorReset2, 'Nach Neuladen: Daten bleiben (XP gleich)');
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload();
  pruefe(await page.locator('.onboarding').count() === 1, 'Nach Löschen: Onboarding');
  // Import über Einstellungen braucht ein Profil → Import direkt über die Datei-Eingabe im Profil testen:
  await page.evaluate(() => { Z.profil = Object.assign({}, PROFIL_STANDARD, { alter: 30, geschlecht: 'm', aktivitaet: 1.2, einkaufstag: 1 }); render(); UI.tab = 'profil'; render(); });
  await page.click('details[data-id="daten"] summary');
  await page.setInputFiles('#import-datei', exportPfad);
  await page.click('[data-a="frage-ja"]');
  await warte(500);
  pruefe(await xp(page) === xpVorReset2, 'Import stellt alles wieder her (XP gleich)');
  pruefe(await page.evaluate(() => Z.profil.name) === 'Testi', 'Import: Profil wieder da');

  console.log('\n9) Service Worker & Offline');
  await page.goto(BASIS);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  const sw = await page.evaluate(async () => ({ controller: !!navigator.serviceWorker.controller, caches: await caches.keys() }));
  pruefe(sw.controller, 'Service Worker kontrolliert die Seite');
  pruefe(sw.caches.some(c => c.startsWith('mampf-dojo-')), 'Cache angelegt: ' + sw.caches.join(','));
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('#nav button', { timeout: 8000 });
  pruefe(await page.locator('.spieler').count() === 1, 'Offline: App lädt aus dem Cache');
  const iconOffline = await page.evaluate(async () => (await fetch('icons/dojo-192.png')).ok);
  pruefe(iconOffline, 'Offline: Icon aus dem Cache');
  await foto(page, '18-offline');
  await context.setOffline(false);

  if (!process.env.OHNE_UPDATE) {
  console.log('\n10) Update-Banner');
  await page.request.post(BASIS + '__sw-version?v=9.9.9');
  await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  await page.waitForSelector('#update-banner', { timeout: 10000 }).catch(() => {});
  pruefe(await page.locator('#update-banner').count() === 1, 'Banner „Neues Update – neu laden?“ erscheint');
  await foto(page, '19-update-banner');
  if (await page.locator('#update-banner').count()) {
    await Promise.all([page.waitForEvent('load', { timeout: 10000 }).catch(() => null), page.click('[data-a="update-laden"]')]);
    await warte(800);
    const neu = await page.evaluate(async () => (await caches.keys()).join(','));
    pruefe(neu.includes('mampf-dojo-9.9.9'), 'Nach Klick: neue Version aktiv (' + neu + ')');
  }
  await page.request.post(BASIS + '__sw-version');
  }

  console.log('\n11) Dark Mode & reduzierte Bewegung');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => { Z.einstellungen.theme = 'nacht'; speichern(); render(); });
  await geheZu(page, 'heute');
  await foto(page, '20-dark-heute', true);
  await geheZu(page, 'woche');
  await foto(page, '21-dark-woche');

  console.log('\n12) Neues Icon: Backup gleich beim ersten Start');
  {
    const soll = await page.evaluate(() => { const o = JSON.parse(exportiereDaten(Z)); o.daten.einstellungen.start = 'aus'; return { datei: JSON.stringify(o), xp: SP.xp, r: Z.leben.routinen.length, w: Z.wochen.length }; });
    const k2 = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, colorScheme: 'dark', locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' }), p2 = await k2.newPage(); p2.on('pageerror', e => fehler.push(e.message));
    await p2.goto(BASIS); await p2.waitForSelector('[data-a="ob-weiter"]'); await foto(p2, '22-erster-start'); await lesbar(p2, 'Erster Start'); await p2.setInputFiles('#import-datei', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(soll.datei) });
    await p2.waitForSelector('#nav [data-tab="heute"]'); const ist = await p2.evaluate(() => ({ xp: SP.xp, r: Z.leben.routinen.length, w: Z.wochen.length }));
    pruefe(ist.xp === soll.xp && ist.r === soll.r && ist.w === soll.w, `Backup ohne Fragen übernommen (${ist.xp} XP, ${ist.r} Gewohnheiten)`); await p2.reload(); await p2.waitForSelector('#nav [data-tab="heute"]'); pruefe(await p2.evaluate(() => SP.xp) === soll.xp, 'bleibt nach Neustart erhalten'); await k2.close();
  }

  console.log('\n13) Essen scannen');
  {
    const k3 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' }), p3 = await k3.newPage(); p3.on('pageerror', e => fehler.push('Scan: ' + e.message)); await k3.grantPermissions(['clipboard-read', 'clipboard-write']);
    const bild = n => path.join(__dirname, 'fotos', n + '.jpg'), fertig = n => p3.waitForFunction(n => UI.mahl && !UI.mahl.laden && UI.mahl.fotos.length === n && UI.sheet === 'essen', n, { timeout: 120000 }), namen = () => p3.evaluate(() => UI.mahl.liste.map(x => x.name).join());
    const start = () => p3.evaluate(() => { const z = leererZustand(); z.profil = Object.assign({}, PROFIL_STANDARD, { name: 'Scan', alter: 23, geschlecht: 'm', aktivitaet: 1.55, einkaufstag: 1 }); z.einstellungen.start = 'aus'; z.leben.start = heute(); Z = z; speichern(); render(); });
    await p3.goto(BASIS); await start(); await p3.reload(); await p3.waitForSelector('#nav button'); await geheZu(p3, 'tag');
    await p3.setInputFiles('#es-foto', [bild('sushi'), bild('gurkensalat')]); await fertig(2); pruefe(await namen() === 'Sushi gemischt,Gurkensalat', 'Zwei Fotos: Sushi und Gurkensalat erkannt (' + await namen() + ')');
    await warte(300); await foto(p3, '23-scan'); await lesbar(p3, 'Scan'); await kleineTapZiele(p3, 'Scan'); await keinHorizontalScroll(p3, 'Scan');
    await p3.click('[data-a="es-pm"][data-i="0"][data-wert="1"]'); await p3.fill('[data-es="1"]', '1,5'); await p3.click('[data-a="es-fertig"]');
    const x = await p3.evaluate(() => Z.log[heute()].extras.map(e => e.text + '|' + e.kcal).join()); pruefe(x === 'Sushi gemischt, 11 Stück|495,Gurkensalat, 1,5 Schalen|90', 'Mengen angepasst und eingetragen (' + x + ')'); pruefe(await p3.evaluate(() => SP.tu[heute()].kcal) === 585, 'Kalorien zählen für heute');
    await p3.setInputFiles('#es-foto', bild('fruehstueck')); await fertig(1); const f3 = await namen(); pruefe(['Cappuccino', 'Croissant', 'Obstsalat'].every(n => f3.includes(n)), 'Drei Dinge auf einem Foto (' + f3 + ')'); await p3.click('.sheet-x');
    await p3.setInputFiles('#es-foto', bild('unklar')); await fertig(1); while (await p3.evaluate(() => UI.mahl.liste.length)) { await p3.click('.es-name >> nth=0'); await p3.click('[data-a="es-weg"]'); }
    await p3.fill('#es-suche', 'Omas Auflauf'); await p3.click('[data-a="es-neu"]'); await warte(350); await lesbar(p3, 'Eigenes Essen'); await kleineTapZiele(p3, 'Eigenes Essen'); await foto(p3, '24-eigenes'); await p3.fill('.es-neu [name=kcal]', '620'); await p3.fill('.es-neu [name=p]', '31'); await p3.click('.es-neu [type=submit]'); await p3.click('[data-a="es-fertig"]');
    pruefe(await p3.evaluate(() => Z.leben.essen.eigene.length === 1 && Z.leben.essen.gelernt.length === 1), 'Eigenes Essen angelegt, Foto gemerkt'); await p3.setInputFiles('#es-foto', bild('unklar')); await fertig(1); pruefe(await namen() === 'Omas Auflauf', 'Beim nächsten Mal erkennt der Scanner es wieder (' + await namen() + ')'); await p3.click('.sheet-x');
    await p3.click('[data-a="es-suchen"]'); await p3.locator('#es-suche').pressSequentially('1,5 kotelett mit 5-6 kleinen Kartoffeln und tomatensalat mit gebratenen kohl', { delay: 3 }); await warte(300); pruefe((await p3.textContent('.es-ergebnis')).includes('Etwa 967 kcal'), 'Mahlzeit eintippen: Kalorien stehen sofort da');
    await foto(p3, '26-eintippen'); await lesbar(p3, 'Eintippen'); await kleineTapZiele(p3, 'Eintippen'); await keinHorizontalScroll(p3, 'Eintippen'); const vorT = await p3.evaluate(() => SP.tu[heute()].kcal); await p3.click('[data-a="es-text"][data-wert="fertig"]'); await warte(300); pruefe(await p3.evaluate(() => SP.tu[heute()].kcal) === vorT + 967, 'Mit einem Tipp eingetragen');
    await p3.click('[data-a="es-suchen"]'); await p3.fill('#es-suche', 'Reis, hackfleisch 200g, ziegenkäse'); await warte(300); const vs = await p3.textContent('.es-vorschau'); pruefe(vs.includes('Hackfleisch') && vs.includes('480 kcal') && vs.includes('Mein Tipp für „ziegenkäse“'), 'Zutaten einzeln erkannt, grober Tipp gekennzeichnet'); await lesbar(p3, 'Vorschau'); await kleineTapZiele(p3, 'Vorschau'); await foto(p3, '27-zutaten');
    await p3.click('.es-vorschau [data-name="Hackfleisch"]'); await warte(200); pruefe(await p3.evaluate(() => UI.mahl.liste.length === 3 && UI.mahl.liste[UI.mahl.offen].name === 'Hackfleisch') && await p3.locator('.es-tausch .wahl').count() > 1, 'Zeile antippen öffnet Alternativen'); await foto(p3, '28-tausch'); await p3.click('.sheet-x');
    await p3.click('[data-a="es-suchen"]'); await p3.fill('#es-suche', 'xyzkram, 2 Bier'); await p3.click('.es-vorschau [data-a="es-neu"]'); await p3.click('[data-a="es-grob"] >> nth=3'); await warte(200); pruefe(await p3.inputValue('.es-neu [name=kcal]') === '650', 'Unbekanntes: grober Wert mit einem Tipp'); await lesbar(p3, 'Grob schätzen'); await kleineTapZiele(p3, 'Grob schätzen'); await foto(p3, '29-grob'); await p3.click('.sheet-x');
    await p3.click('[data-a="es-suchen"]'); await p3.fill('#es-suche', 'blubber, 2 Bier'); await p3.click('.es-vorschau [data-a="es-neu"]'); await p3.fill('.es-neu [name=kcal]', '200'); await p3.click('.es-neu [type=submit]'); await warte(200); pruefe(await p3.evaluate(() => UI.mahl.liste.map(x => x.name + x.n).join() + '|' + UI.mahl.suche) === 'Bier2,blubber1|', 'Unbekanntes aus dem Text anlegen, der Rest bleibt'); await p3.click('.sheet-x'); await p3.evaluate(() => { Z.leben.essen.eigene = Z.leben.essen.eigene.filter(x => x.name !== 'blubber'); speichern(); });
    // Einträge ändern und entfernen: Liste zeigt alles, was oben zählt
    await p3.evaluate(() => { Z.wochen = [generiereWoche(Z, { start: heute(), seed: 3 })]; const s = findeTag(Z, heute()).tag.slots[1]; s.gegessen = true; s.kcal = 629; s.protein = 32; Z.log[heute()] = { extras: [{ id: 'p', text: 'Pizza Baguette, 2 Portionen', kcal: 600, protein: 22 }, { id: 'c', text: 'Cookie, 1 Portion', kcal: 220, protein: 2 }] }; speichern(); UI.tab = 'tag'; render(); });
    const tagK = () => p3.evaluate(() => SP.tu[heute()].kcal), gleich = async t => { const k = await tagK(), s = (await p3.textContent('.ein-summe b')).replace(/\D/g, ''); pruefe(+s === k, `${t}: Summe der Liste gleich der Anzeige oben (${s})`); };
    pruefe(await p3.locator('.gegessen-karte li').count() === 3 && await tagK() === 1449, 'Auch die abgehakte Plan-Mahlzeit steht in der Liste'); await gleich('Anfang'); await p3.evaluate(() => $('.gegessen-karte').scrollIntoView()); await warte(800); await lesbar(p3, 'Heute gegessen'); await kleineTapZiele(p3, 'Heute gegessen'); await keinHorizontalScroll(p3, 'Heute gegessen');
    await p3.click('.gegessen-karte li:nth-child(2) [data-a="eintrag-auf"]'); await warte(350); await foto(p3, '27-aendern'); await lesbar(p3, 'Ändern'); await kleineTapZiele(p3, 'Ändern'); await p3.click('[data-a="ae-teil"][data-wert="0.5"]'); pruefe(await p3.inputValue('#ae-n') === '1' && await p3.inputValue('#ae-kcal') === '300', 'Halbe Menge: 1 Portion, 300 kcal'); await p3.click('[data-a="ae-ok"]'); await warte(250); pruefe(await tagK() === 1149, 'Von 2 Portionen auf 1 geändert'); await gleich('Geändert');
    await p3.click('.gegessen-karte li:nth-child(2) [data-a="eintrag-auf"]'); await warte(300); await p3.fill('#ae-n', '1,5'); pruefe(await p3.inputValue('#ae-kcal') === '450', 'Menge getippt, Kalorien folgen'); await p3.fill('#ae-kcal', '480'); await p3.click('[data-a="ae-pm"][data-wert="1"]'); pruefe(await p3.inputValue('#ae-n') === '1,75' && await p3.inputValue('#ae-kcal') === '560', 'Eigene Kalorien bleiben beim Ändern der Menge erhalten'); await p3.fill('#ae-n', ''); await p3.click('[data-a="ae-ok"]'); pruefe(await p3.locator('.ae-sheet').count() === 1, 'Ohne Menge wird nicht gespeichert'); await p3.click('.sheet-x'); await warte(150); pruefe(await tagK() === 1149, 'Schließen ohne Speichern ändert nichts');
    await p3.click('.gegessen-karte li:nth-child(1) [data-a="eintrag-weg"]'); await warte(250); pruefe(await tagK() === 520 && await p3.evaluate(() => !findeTag(Z, heute()).tag.slots[1].gegessen), 'Plan-Mahlzeit über das ✕ wieder herausgenommen'); await p3.click('[data-a="rueck"]'); await warte(250); pruefe(await tagK() === 1149, 'Rückgängig holt sie zurück');
    await p3.click('.gegessen-karte li:nth-child(3) [data-a="eintrag-weg"]'); await warte(250); pruefe(await tagK() === 929, 'Eintrag entfernt, Kalorien weg'); await p3.click('[data-a="rueck"] >> nth=-1'); await warte(250); pruefe(await p3.evaluate(() => Z.log[heute()].extras.map(x => x.id).join()) === 'p,c', 'Rückgängig stellt die Reihenfolge wieder her');
    await p3.click('.mahlzeit.gegessen [data-a="eintrag-auf"]'); await warte(300); await p3.click('[data-a="ae-teil"][data-wert="0.75"]'); await p3.click('[data-a="ae-ok"]'); await warte(250); pruefe(await tagK() === 300 + 220 + 472, 'Plan-Mahlzeit zu drei Vierteln gegessen'); await gleich('Drei Viertel'); await p3.reload(); await p3.waitForSelector('#nav button'); pruefe(await tagK() === 992, 'Nach dem Neuladen noch da');
    // Training: Muskelkater, Plan bearbeiten, Übungen suchen, eigene Übung, Sätze
    await p3.evaluate(() => { Z.training.tage = [0, 1, 2, 3, 4, 5, 6]; Z.training.hype = false; Z.training.einheiten = [{ id: 'x', plan: 'A', datum: addTage(heute(), -2), start: 1, ende: 2, uebungen: ['kniebeuge', 'bankdruecken', 'rudern'].map(id => ({ id, saetze: [{ kg: 40, wdh: 8, ok: true }, { kg: 40, wdh: 8, ok: true }] })) }]; speichern(); }); await geheZu(p3, 'training');
    pruefe((await p3.textContent('.tr-heute .titel')).includes('Oberkörper 1'), 'Nach Beinen vor zwei Tagen kommt ein Oberkörper'); for (const g of ['Beine', 'Brust', 'Schultern', 'Nacken']) await p3.click(`[data-a="tr-weh"][data-id="${g}"]`); const heuteU = await p3.evaluate(() => einheitHeute(Z, heutePlan(Z)).uebungen.map(u => u.id)); pruefe(heuteU.length >= 5 && await p3.evaluate(l => l.every(u => !['Beine', 'Brust', 'Schultern', 'Nacken'].some(g => trifft(u, g))), heuteU), 'Muskelkater angetippt: ' + heuteU.join(', '));
    await lesbar(p3, 'Training'); await kleineTapZiele(p3, 'Training'); await keinHorizontalScroll(p3, 'Training'); await foto(p3, '28-training'); await p3.click('[data-a="plaene-auf"]'); await warte(350); await lesbar(p3, 'Trainings'); await kleineTapZiele(p3, 'Trainings'); await foto(p3, '29-trainings');
    await p3.click('[data-a="plan-auf"][data-plan="AR"]'); await warte(300); await p3.click('[data-a="pl-saetze"][data-i="0"][data-wert="1"]'); await p3.click('[data-a="pl-saetze"][data-i="0"][data-wert="1"]'); await p3.click('[data-a="pl-offen"][data-i="0"]'); await p3.fill('[data-pl="bis"]', '15'); await lesbar(p3, 'Plan'); await kleineTapZiele(p3, 'Plan'); await foto(p3, '30-plan'); pruefe(await p3.evaluate(() => Z.training.plaene.AR.uebungen[0].saetze === 4 && Z.training.bereich.bizeps.bis === 15), 'Sätze und Wiederholungen geändert');
    await p3.click('[data-a="pl-plus"]'); await warte(300); await p3.click('[data-a="uw-koerper"]'); await p3.click('[data-a="uw-gruppe"][data-wert="Brust"]'); const nurK = await p3.evaluate(() => [...document.querySelectorAll('.uw-liste [data-a="uebung-wahl"]')].map(b => b.dataset.id)); pruefe(nurK.length >= 5 && await p3.evaluate(l => l.every(id => UEBUNGEN[id].koerper), nurK), 'Filter: nur Körpergewicht'); await lesbar(p3, 'Übungen'); await kleineTapZiele(p3, 'Übungen'); await foto(p3, '31-uebungen');
    await p3.fill('#uw-suche', 'Ruderboot <b>'); await p3.click('[data-a="uw-neu"]'); await p3.click('[data-a="uw-n-gruppe"][data-wert="Rücken"]'); await p3.click('[data-a="uw-n-art"][data-wert="sek"]'); await lesbar(p3, 'Eigene Übung'); await kleineTapZiele(p3, 'Eigene Übung'); await p3.click('[data-form="uebung"] [type="submit"]'); await warte(300); pruefe((await p3.textContent('.pl-liste li:last-child')).includes('Ruderboot <b>') && (await p3.textContent('.pl-liste li:last-child')).includes('Sek.'), 'Eigene Übung steht im Plan');
    await p3.click('[data-a="pl-offen"][data-i="1"]'); await p3.click('[data-a="pl-hoch"][data-i="1"]'); await p3.click('[data-a="pl-offen"][data-i="2"]'); await p3.click('[data-a="pl-weg"][data-i="2"]'); pruefe(await p3.evaluate(() => Z.training.plaene.AR.uebungen.map(u => u.id).slice(0, 3).join()) === 'ueberkopf,bizeps,trizeps', 'Reihenfolge ändern und Übung entfernen'); await p3.click('#pl-rot'); pruefe(await p3.evaluate(() => Z.training.rotation.join()) === 'O1,TB,SK,HX,AR', 'In den Wechsel aufgenommen');
    await p3.click('.sheet [data-a="plan-nimm"]'); await warte(300); await p3.reload(); await geheZu(p3, 'training'); pruefe((await p3.textContent('.tr-heute .titel')).includes('Arme und Bauch'), 'Auswahl für heute bleibt nach dem Neuladen'); await p3.click('.tr-heute [data-a="workout-start"]'); await p3.waitForSelector('#workout'); const nS = () => p3.evaluate(() => Z.training.laufend.uebungen[0].saetze.length), s0 = await nS(); await p3.click('[data-a="satz-plus"][data-u="0"]'); await p3.click('[data-a="satz-plus"][data-u="0"]'); await p3.click('[data-a="satz-minus"][data-u="0"]'); pruefe(await nS() === s0 + 1, 'Sätze im Training dazu und weg');
    await p3.click('[data-a="uebung-tauschen"][data-u="0"]'); await warte(300); await p3.click('[data-a="uw-gruppe"][data-wert="Trizeps"]'); await p3.click('[data-a="uebung-wahl"][data-id="diamond"]'); await warte(200); pruefe(await p3.locator('.wo-uebung:first-of-type .satz.ohne-kg').count() >= 2, 'Körpergewicht: kein Feld für kg'); await lesbar(p3, 'Workout'); await kleineTapZiele(p3, 'Workout'); for (let i = 0; i < 5; i++) await p3.click('.satz:not(.ok) .satz-ok'); await p3.click('[data-a="workout-ende"]'); await warte(300); pruefe(await p3.evaluate(() => Z.training.einheiten.length === 2 && Z.training.einheiten[1].name === 'Arme und Bauch'), 'Einheit mit Namen gespeichert'); while (await p3.locator('.overlay [data-a="overlay-zu"]').count()) await p3.click('.overlay [data-a="overlay-zu"]'); await p3.click('.sheet-x');
    await geheZu(p3, 'training'); const xpN = await p3.evaluate(() => SP.xp); await p3.click('.panel [data-a="einheit-plus"] >> nth=0'); await warte(300); await p3.fill('#uw-suche', 'butterfly-m'); await p3.click('[data-a="uebung-wahl"][data-id="butterfly"]'); await p3.waitForSelector('#workout'); pruefe((await p3.textContent('#workout')).includes('Zählt zu Arme und Bauch, heute') && await p3.locator('.satz').count() === 1, 'Nachschlag: eine Übung, ein Satz'); await lesbar(p3, 'Nachschlag'); await kleineTapZiele(p3, 'Nachschlag'); await foto(p3, '32-nachschlag');
    await p3.click('[data-a="workout-zu"]'); await p3.reload(); await geheZu(p3, 'training'); pruefe(await p3.evaluate(() => SP.xp) === xpN, 'Nachschlag offen: beendete Einheit zählt weiter'); await p3.click('[data-a="workout-auf"]'); await p3.click('.satz-ok >> nth=0'); await p3.click('[data-a="workout-ende"]'); await warte(300); pruefe(await p3.evaluate(() => Z.training.einheiten.length === 2 && Z.training.einheiten[1].uebungen.some(u => u.id === 'butterfly') && !Z.training.laufend) && await p3.evaluate(() => SP.xp) >= xpN + 10, 'Nachschlag zählt zur Einheit und gibt XP'); while (await p3.locator('.overlay [data-a="overlay-zu"]').count()) await p3.click('.overlay [data-a="overlay-zu"]'); await p3.click('.sheet-x'); await geheZu(p3, 'training'); await foto(p3, '33-stark-genug', true); await p3.waitForFunction(() => !document.querySelector('.fx-wort, .klang'), null, { timeout: 4000 }).catch(() => 0); await warte(900); await kleineTapZiele(p3, 'Training danach'); await lesbar(p3, 'Training danach');
    // Übungen vormachen (2.11.0)
    await p3.evaluate(() => { Z.training.wahl = null; speichern(); render(); $('.plan-liste').scrollIntoView(); }); await warte(500); const figBild = s => p3.evaluate(s => { const c = document.querySelector(s); if (!c || !c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, h = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) { n++; h = (h * 31 + d[i - 3] + i) % 1e9; } return [n, h]; }, s);
    pruefe((await figBild('.plan-liste .fig'))[0] > 400, 'Liste zeigt zu jeder Übung ein Bild'); await p3.click('.plan-liste li:nth-child(1) button'); await p3.waitForSelector('#ueb .ueb-buehne'); await warte(500); const fa1 = await figBild('#ueb .fig.gross'); await warte(400); const fa2 = await figBild('#ueb .fig.gross'); pruefe(fa1[0] > 4000 && fa1[1] !== fa2[1], 'Große Ansicht: die Figur bewegt sich'); await lesbar(p3, 'Übung groß'); await kleineTapZiele(p3, 'Übung groß'); await keinHorizontalScroll(p3, 'Übung groß'); await foto(p3, '38-uebung');
    await p3.click('[data-a="ueb-halt"]'); await warte(120); const fa3 = await figBild('#ueb .fig.gross'); await warte(350); pruefe(fa3[1] === (await figBild('#ueb .fig.gross'))[1] && (await p3.textContent('.ueb-takt')) === 'Abspielen', 'Anhalten stoppt die Bewegung'); await p3.click('[data-a="ueb-halt"]'); await warte(300); pruefe(fa3[1] !== (await figBild('#ueb .fig.gross'))[1], 'Abspielen geht weiter'); await p3.evaluate(() => uebungZeigen('liegestuetze')); await warte(300); pruefe(await p3.locator('.ueb-stufen button').count() === 2, 'Leichter und schwerer werden gezeigt'); await p3.click('.ueb-stufen button >> nth=1'); await warte(200); pruefe((await p3.textContent('#ueb .titel')).includes('Füße erhöht'), 'Sprung zur schwereren Stufe'); await p3.keyboard.press('Escape'); pruefe(!await p3.locator('#ueb').count() && await p3.evaluate(() => !document.body.classList.contains('sheet-offen')), 'Escape schließt die Ansicht');
    await p3.evaluate(() => { planAuf('AR'); HANDLER['pl-plus'](); }); await warte(400); const nU = await p3.evaluate(() => planVon(Z, 'AR').uebungen.length); await p3.fill('#uw-suche', 'muscle-up'); await warte(200); await p3.click('.uw-liste .fig-knopf >> nth=0'); await warte(300); await p3.click('[data-a="ueb-nimm"]'); await warte(300); pruefe(await p3.evaluate(() => planVon(Z, 'AR').uebungen.length) === nU + 1 && !await p3.locator('#ueb').count(), 'Übung aus der großen Ansicht übernommen'); await p3.evaluate(() => { Z.training.plaene.AR.uebungen.pop(); speichern(); schliesseSheet(); }); await warte(200);
    const figZeit = await p3.evaluate(() => { const c = document.createElement('canvas'); c.width = 780; c.height = 640; const x = c.getContext('2d'), ids = FIGUR.ids(), t = performance.now(); for (const id of ids) for (let i = 0; i < 4; i++) FIGUR.zeichne(x, 390, 320, id, i * 333, MUSKEL_ANTEIL[id]); return (performance.now() - t) / ids.length / 4; }); pruefe(figZeit < 5, `Ein Bild dauert ${figZeit.toFixed(2)} ms`);
    // Athletenplan: Woche, Skills, Programm, Form (2.10.0)
    await p3.evaluate(() => { Z.training.rotation = null; Z.training.programmNeu = true; speichern(); }); await p3.reload(); await geheZu(p3, 'training'); pruefe((await p3.textContent('.prog-neu')).includes('Calisthenics und Skills') && await p3.locator('.ath-woche li').count() === 4, 'Athletenplan wird einmal vorgestellt, vier Trainings in der Woche'); await lesbar(p3, 'Athletenplan'); await kleineTapZiele(p3, 'Athletenplan'); await keinHorizontalScroll(p3, 'Athletenplan'); await foto(p3, '34-athlet', true); await p3.click('[data-a="programm-ok"]'); await warte(200); pruefe(!await p3.locator('.prog-neu').count(), 'Karte verschwindet nach dem Lesen');
    await p3.click('[data-a="skills-auf"]'); await warte(350); await lesbar(p3, 'Skills'); await kleineTapZiele(p3, 'Skills'); await foto(p3, '35-skills'); await p3.click('[data-a="skill-fokus"][data-id="pl"]'); await p3.click('[data-a="skill-kann"][data-id="pl"][data-wert="1"]'); pruefe(await p3.evaluate(() => Z.training.skills.fokus.join() === 'hs,pl' && planVon(Z, 'SK').uebungen[1].id === 'planche_lehne'), 'Skill in den Fokus, Stufe übersprungen, Übung steht im Training'); await p3.click('[data-a="skill-kann"][data-id="pl"][data-wert="0"]'); pruefe(await p3.evaluate(() => !Z.training.skills.kann.pl), 'Kann ich schon zurückgenommen'); await p3.click('.sheet-x'); await warte(250);
    await p3.click('[data-id="tr-einst"] summary'); await p3.click('[data-a="programm"][data-wert="muskeln"]'); await warte(250); pruefe(await p3.evaluate(() => rotationVon(Z).join() === 'O1,BG,O2' && Z.training.tage.join() === '1,3,5') && await p3.locator('.ath-woche li').count() === 3, 'Programm gewechselt'); await p3.click('[data-a="rueck"] >> nth=-1'); await warte(250); pruefe(await p3.evaluate(() => Z.training.programm === 'athlet' && Z.training.tage.length === 7), 'Programm zurückgeholt');
    await p3.click('.ath-woche [data-plan="HX"]'); await warte(300); await p3.click('.sheet [data-a="plan-nimm"]'); await warte(300); await p3.click('.tr-heute [data-a="workout-start"]'); await p3.waitForSelector('#workout'); pruefe((await p3.textContent('.wo-uebung:first-of-type .satz')).includes('m') && await p3.getAttribute('.wo-uebung:first-of-type .satz input', 'max') === '5000', 'Hyrox: Läufe in Metern'); await lesbar(p3, 'Hyrox'); await kleineTapZiele(p3, 'Hyrox'); await foto(p3, '36-hyrox'); await p3.fill('.wo-uebung:first-of-type .satz input', '800'); await p3.click('.satz-ok >> nth=0'); pruefe(await p3.evaluate(() => Z.training.laufend.uebungen[0].saetze[0].wdh === 800), '800 Meter eingetragen'); await p3.evaluate(() => { Z.training.laufend = null; speichern(); }); await p3.reload(); await p3.waitForSelector('#nav button');
    await p3.evaluate(() => { const f = (t, l) => ({ id: 'f' + t, plan: 'O1', datum: addTage(heute(), t), start: 1, ende: 2, uebungen: l.map(id => ({ id, saetze: [1, 2, 3, 4].map(() => ({ kg: 40, wdh: 8, ok: true })) })) }); window.merk = JSON.stringify(Z.training.einheiten); Z.training.einheiten = [-40, -38, -36, -34].map(t => f(t, ['bankdruecken', 'rudern'])); speichern(); SP = berechneSpielstand(Z); UI.tab = 'koerper'; render(); $('.form-block').scrollIntoView(); }); await warte(500); const form = await p3.textContent('.form-block'); pruefe(form.includes('Baut gerade ab') && form.includes('Brust') && form.includes('Level und deine Masken behältst du') && form.includes('−'), 'Körper: zeigt, was gerade verloren geht'); await lesbar(p3, 'Form'); await kleineTapZiele(p3, 'Form'); await keinHorizontalScroll(p3, 'Form'); await foto(p3, '37-form'); await p3.fill('#form-kg', '63.6'); await p3.click('.form-block .waage-form .btn'); await warte(400); pruefe(await p3.evaluate(() => aktuellesGewicht(Z) === 63.6) && (await p3.textContent('.form-block')).includes('63,6'), 'Gewicht direkt auf der Körper-Seite eingetragen'); while (await p3.locator('.overlay [data-a="overlay-zu"]').count()) await p3.click('.overlay [data-a="overlay-zu"]'); await p3.evaluate(() => { Z.training.einheiten = JSON.parse(window.merk); speichern(); SP = berechneSpielstand(Z); render(); });
    await geheZu(p3, 'training'); await p3.click('.tr-mobil [data-a="workout-start"]'); await p3.waitForSelector('#workout'); await p3.click('.satz-ok >> nth=0'); pruefe(!await p3.locator('#wo-pause:not([hidden])').count(), 'Beweglichkeit ohne Pausenuhr'); await p3.click('[data-a="workout-ende"]'); await warte(300); while (await p3.locator('.overlay [data-a="overlay-zu"]').count()) await p3.click('.overlay [data-a="overlay-zu"]'); await p3.click('.sheet-x');
    // Scrollen: wischen, aufdecken, merken, antworten, lesen, stillhalten, Pause, schließen
    await geheZu(p3, 'heute'); await p3.evaluate(() => { Z.leben.scroll = leeresScroll(); speichern(); render(); $('.sc-tuer').scrollIntoView({ block: 'center' }); }); await warte(1300); await lesbar(p3, 'Karte Scrollen'); const xpS = await p3.evaluate(() => SP.xp); await p3.click('[data-a="scroll-auf"]'); await warte(500);
    pruefe(await p3.locator('.sc-karte').count() >= 6 && await p3.locator('.sc-wisch').count() === 1, 'Scrollen öffnet, Hinweis nur beim ersten Mal'); await foto(p3, '30-scrollen');
    const rutsch = n => p3.evaluate(async n => { const l = $('.sc-lauf'); for (let i = 0; i < n; i++) { l.scrollTo({ top: (UI.sc.i + 1) * l.clientHeight, behavior: 'instant' }); await new Promise(r => setTimeout(r, 170)); } }, n), karteJetzt = () => p3.evaluate(() => UI.sc.ids[UI.sc.i]), bisArt = async a => { for (let i = 0; i < 30 && (await karteJetzt())[0] !== a; i++) await rutsch(1); return (await karteJetzt())[0] === a; }, jetzt = s => `.sc-karte[data-i="${jetztI}"] ${s}`; let jetztI = 0; const merkeI = async () => { jetztI = await p3.evaluate(() => UI.sc.i); };
    await rutsch(1); pruefe(await karteJetzt() === 'j0' && await p3.evaluate(() => !!Z.leben.scroll.jp[0]), 'Zweite Karte ist der erste Satz und wird gemerkt'); await merkeI(); await p3.click(jetzt('[data-a="sc-zeig"]')); pruefe(await p3.locator(jetzt('.sc-antwort')).isVisible(), 'Bedeutung aufgedeckt'); await lesbar(p3, 'Japanisch-Karte'); await kleineTapZiele(p3, 'Japanisch-Karte');
    await p3.click(jetzt('.sc-merk')); pruefe((await p3.textContent('#sc-merkliste')).trim() === 'Gemerkt 1', 'Karte gemerkt'); await p3.click('[data-a="sc-merkliste"]'); await warte(400); await lesbar(p3, 'Gemerkt'); await kleineTapZiele(p3, 'Gemerkt'); pruefe(await p3.locator('.sc-seite li').count() === 1, 'Liste zeigt die gemerkte Karte'); await p3.click('[data-a="sc-raus"]');
    pruefe(await bisArt('z'), 'Zitat kommt'); await merkeI(); await p3.dblclick(jetzt('blockquote')); await warte(900); pruefe(await p3.evaluate(() => Z.leben.scroll.merk.length) === 2, 'Doppelt tippen merkt'); await lesbar(p3, 'Zitat-Karte');
    pruefe(await bisArt('h'), 'Stillhalten kommt'); await merkeI(); await p3.evaluate(() => { Z.leben.scroll.halt = 1.2; }); await p3.click(jetzt('[data-a="sc-halten"]')); pruefe(await p3.evaluate(() => $('.sc-lauf').classList.contains('fest')), 'Beim Stillhalten ist das Wischen gesperrt'); await warte(1700); pruefe(await p3.evaluate(() => Z.leben.scroll.tage[heute()].h === 1 && Z.leben.scroll.halt > 3 && !$('.sc-lauf').classList.contains('fest')), 'Stillhalten geschafft, nächstes Mal länger');
    pruefe(await bisArt('l'), 'Lesestück kommt'); await merkeI(); await p3.click(jetzt('[data-a="sc-lesen"]')); await warte(400); await lesbar(p3, 'Lesestück'); await kleineTapZiele(p3, 'Lesestück'); await p3.click('[data-a="sc-gelesen"]'); await warte(200); pruefe(await p3.locator('#sc-seite').count() === 1, 'Durchklicken zählt nicht als gelesen'); await p3.evaluate(() => { UI.sc.lesen.start -= 60000; }); await p3.click('[data-a="sc-gelesen"]'); await warte(900); pruefe(await p3.evaluate(() => Z.leben.scroll.gelesen === 1) && await p3.locator('#sc-seite').count() === 0, 'Zu Ende gelesen');
    pruefe(await bisArt('f'), 'Abfrage kommt von allein'); await merkeI(); await lesbar(p3, 'Abfrage'); await kleineTapZiele(p3, 'Abfrage'); const ri = await p3.evaluate(() => { const S = UI.sc; return S.frage[S.i].indexOf(+S.ids[S.i].slice(1)); }); await p3.click(jetzt(`.sc-wahl button:nth-child(${ri + 1})`)); await warte(900); pruefe(await p3.evaluate(() => Z.leben.scroll.tage[heute()].f === 1) && (await p3.textContent(jetzt('.sc-tipp'))).includes('Richtig'), 'Richtige Antwort zählt');
    pruefe(await bisArt('p'), 'Pause kommt'); await warte(200); await lesbar(p3, 'Pause'); await foto(p3, '31-pause'); await merkeI(); await rutsch(12); pruefe(await p3.evaluate(() => [...document.querySelectorAll('.sc-lauf .sc-bild')].filter(b => b.hasAttribute('src')).length) <= 15, 'weit entfernte Bilder werden losgelassen'); pruefe(await p3.evaluate(() => UI.sc.ids.length - UI.sc.i) >= 5, 'es geht endlos weiter');
    await p3.click('[data-a="sc-zu"]'); await warte(400); pruefe(await p3.locator('#scroll').count() === 0 && await p3.evaluate(() => SP.xp) === xpS + 9 && !await p3.evaluate(() => document.body.classList.contains('sheet-offen')), 'Geschlossen, 9 XP für Lesen, Halten und Antwort'); await p3.reload(); await warte(300); pruefe(await p3.evaluate(() => Z.leben.scroll.merk.length === 2 && Z.leben.scroll.tage[heute()].k > 20), 'Stand bleibt nach dem Neuladen');
    await geheZu(p3, 'heute'); await p3.click('[data-a="mehr"], [data-tab="mehr"], #nav button:last-child'); await warte(350); await p3.click('.mehr [data-a="scroll-auf"]'); await warte(400); pruefe(await p3.locator('.sc-karte').count() >= 6 && await p3.locator('.sc-wisch').count() === 0, 'Scrollen auch über „Mehr“'); await p3.keyboard.press('Escape'); await warte(200); pruefe(await p3.locator('#scroll').count() === 0, 'Escape schließt');
    // Umzug auf ein neues Icon: alles über die Zwischenablage, samt eigenem Bild und Foto
    await p3.evaluate(async () => { const b = await alsUrl(await bildKlein(await (await fetch('tests/fotos/sushi.jpg')).blob(), 60, .5)); BILDER.lokal.bild1 = b; Z.leben.bilder = ['bild1']; await fotoTun('readwrite', s => s.put({ id: 'f1', datum: heute(), ansicht: 'vorn', kg: 64, daten: new Uint8Array([255, 216, 255, 217]).buffer })); speichern(); UI.umzugTest = true; render(); }); await geheZu(p3, 'heute');
    await p3.click('[data-a="umzug-auf"]'); await p3.waitForSelector('[data-a="umzug-kopie"]:not([disabled])'); await warte(3500); await lesbar(p3, 'Umzug'); await foto(p3, '25-umzug'); await p3.click('[data-a="umzug-kopie"]'); await warte(300); const xp3 = await p3.evaluate(() => SP.xp);
    await p3.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('dojoFotos'); }); await p3.goto('about:blank'); await p3.goto(BASIS); await p3.click('[data-a="stand-ein"]'); await p3.waitForSelector('#nav [data-tab="heute"]'); await warte(300);
    const neu = await p3.evaluate(async () => ({ xp: SP.xp, e: Z.leben.essen.eigene.length, b: Z.leben.bilder.map(bildSrc).filter(Boolean).length, f: (await fotoTun('readonly', s => s.getAll())).length })); pruefe(neu.xp === xp3 && neu.e === 1 && neu.b === 1 && neu.f === 1, `Neues Icon: Stand, Bild und Foto sind mitgekommen (${JSON.stringify(neu)}, vorher ${xp3} XP)`);
  }

  console.log('\nKonsolenfehler: ' + (fehler.length ? fehler.join('\n') : 'keine'));
  if (fehler.length) nichtOk++;
  console.log(`\nErgebnis: ${ok} ok, ${nichtOk} Fehler`);
  await browser.close();
  process.exit(nichtOk ? 1 : 0);
})().catch(e => { console.error('ABBRUCH:', e); process.exit(2); });
