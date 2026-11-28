# Geräusche des Viertels

Die Welt klingt, ohne Tondateien: alles wird mit Web Audio erzeugt (`src/welt/geraeusche.js`). Was zu hören ist, folgt der Welt:

| Schicht | Wann und wie laut |
|---|---|
| Stadt | tiefes Rauschen, tags lauter als nachts; Schnee dämpft |
| Regen | helles Rauschen, solange es regnet |
| Wind | in den Bäumen, mehr mit Laub und bei Wolken oder Regen |
| Vögel | tagsüber, im Sommer viele, im Winter wenige, bei Regen und Schnee keine; nachts ab und zu eine Eule |
| Autos | jedes fahrende Auto in Hörweite brummt, voll bis 8 m, weg ab 120 m |
| Menge | ein Murmeln nach der Größe der Szene und der Nähe zum Platz (ab 120 m nichts); ein Jubel, wenn die Menge jubelt |
| Tauben | Flügelschlagen, wenn sie auffliegen |

**Wie es läuft:**
- **Hörposition:** an der Figur oder unter der Kamera (wie die Blase der Passanten).
- **Anlaufen:** Der Browser lässt den Ton erst nach einem Tippen, Klick oder Tastendruck zu.
- **Lautstärke:** Sie folgt der Einstellung des Spiels.
- **Im Spiel:** Während eines Spiels schweigt die Welt, das Spiel hat seinen eigenen Ton.

**Ausschalten:** `welt.html?ton=0`

**Nicht eingebaut:** Kirchenglocken. Die einzige kartierte Kirche in der Nähe ist ein Kloster (Cella St. Benedikt), ob und wann dort Glocken läuten, ist nicht bekannt.

**Nicht gehört:** Geprüft ist nur, dass der Ton anläuft und die Mischung stimmt (`tests/geraeusche.test.mjs`). Wie es klingt, muss ein Mensch anhören.
