// Der Fingerabdruck der Eingaben eines Gebackenen (src/welt/gebacken.js, EINGABEN): SHA-256 über Namen und Inhalt
// jeder Eingabedatei, in fester Reihenfolge. Für das Bauwerkzeug und den Test.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** The files of an entry: a file itself, or every file of a folder (ending in /), recursively, sorted. */
const alle = (d, wurzel) => (d.endsWith('/') ? readdirSync(join(wurzel, d), { withFileTypes: true }).flatMap((e) => alle(d + e.name + (e.isDirectory() ? '/' : ''), wurzel)) : [d]);

export function fingerabdruck(dateien, wurzel) {
  const h = createHash('sha256');
  for (const d of dateien.flatMap((x) => alle(x, wurzel)).sort()) { h.update(d); h.update('\0'); h.update(readFileSync(join(wurzel, d))); h.update('\0'); }
  return h.digest('hex').slice(0, 16);
}
