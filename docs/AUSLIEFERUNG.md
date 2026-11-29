# Auslieferung und Updates

Stand 80. Wie BORSTENBOOM! auf die Geräte kommt und wie ein Update gelingt, ohne dass gespeicherte Daten verloren gehen.

## Zwei Wege

| Weg | Was | Update |
|---|---|---|
| **Webseite (PWA)** | `https://recurrentanalytics.github.io/Hockey/welt.html`, im Browser oder „Zum Startbildschirm hinzufügen“ | Kommt von selbst: Jeder Push auf den veröffentlichten Branch ist die neue Version. Der Service Worker (`sw.js`) holt die Spieldateien zuerst frisch aus dem Netz und hält eine Kopie für offline (`sw-files.js`, erzeugt mit `node tools/app/precache.cjs`). |
| **Android-App (APK)** | `tools/android/build.sh`, eine WebView mit mitgelieferter Kopie | Neue APK installieren. **Gelingt nur, wenn sie mit demselben Schlüssel signiert ist wie die installierte.** |

## Was gespeichert ist und wo

Alles liegt im `localStorage` des Geräts, nichts auf einem Server:

- **Einstellungen:** `inline-hockey:settings`
- **Erlebnisse und Trikots:** `inline-hockey:nachmittag`, ab Stand 82
- **Cesium-Token:** nur auf dem Gerät
- **Merkdaten:** Zoom, Szene, Ansicht, Werkstatt

**Webseite:** Der Speicher gehört zur Adresse `recurrentanalytics.github.io`. Updates lassen ihn unberührt. Er geht nur verloren, wenn man die Website-Daten im Browser löscht.

**App:** Die App öffnet online die Live-Seite (`MainActivity.LIVE`) und offline die mitgelieferte Kopie (`appassets.androidplatform.net`). Das sind **zwei getrennte Speicher**: Was online erlebt wurde, sieht man offline nicht und umgekehrt. Bei einem Update mit demselben Schlüssel bleiben beide erhalten. Eine Deinstallation löscht beide.

## Der Signaturschlüssel

- **Der Vereinsschlüssel** liegt beim Besitzer (Übergabe 2026-11-28, Roadmap 0.5). Er gehört **nie** ins Repository. `.gitignore` schließt `*.jks`, `*.keystore` und `*.p12` aus.
- **Bauen mit dem Vereinsschlüssel:** `BONI_KEYSTORE=/pfad/zum/schluessel.jks BONI_KEYSTORE_PASS=… ANDROID_HOME=… tools/android/build.sh`. Die Werte nur in der eigenen Shell setzen, nicht in Dateien im Repo.
- **Prüfung im Build:**
  - Mit Schlüssel vergleicht `build.sh` den SHA-256-Fingerabdruck des Zertifikats mit `android/signatur.txt` und bricht bei einem fremden Schlüssel ab.
  - Fehlt die Datei, zeigt das Skript den Fingerabdruck und den Befehl, ihn einmal einzutragen. Der Fingerabdruck ist öffentlich und kein Geheimnis.
- **Ohne Schlüssel** (zum Beispiel in einer Claude-Sitzung) signiert Gradle mit dem Debug-Schlüssel des jeweiligen Rechners:
  - Das Skript legt dann zusätzlich `app-debug-signiert.apk` ab und warnt deutlich.
  - So eine APK installiert sich **nicht** über die Vereins-App.
  - Wer sie trotzdem installiert, muss die App vorher deinstallieren und verliert Token und Spielstand der App.
- Die Testversionen 0.10 und 0.11 waren so gebaut. Wer sie installiert hat, kommt mit einer Vereins-signierten Version nur nach einer erneuten Deinstallation zurück; danach bleibt es stabil.
- **Kein neuer Schlüssel ohne Auftrag.** Ein verlorener Vereinsschlüssel bedeutet: Alle Geräte müssen einmal neu installieren.

## Ablauf für ein Update

1. Tests: `npm test`, `npm run assets:check`, `node tools/app/precache.cjs` und `npm run precache:check`.
2. **Webseite:** pushen. Fertig. Geräte holen die neue Version beim nächsten Öffnen.
3. **App** (nur wenn die mitgelieferte Kopie oder die App selbst neu sein soll):
   1. `versionCode` und `versionName` in `android/app/build.gradle` erhöhen.
   2. Mit dem Vereinsschlüssel bauen.
   3. Prüfen, dass `build.sh` „Signatur geprüft“ meldet.
   4. Die APK verteilen; sie installiert sich über die alte, mit allen Daten.

## Offen

- `android/signatur.txt` ist noch nicht angelegt. Das macht der Besitzer beim ersten Bauen mit dem Vereinsschlüssel; das Skript zeigt den Befehl dafür.
- Die getrennten Speicher der App (online und offline) zusammenzuführen, wäre eine eigene Aufgabe. Ein möglicher Weg ist, dass die App immer die mitgelieferte Adresse nutzt und nur die Kacheln online holt. Vorher prüfen.
