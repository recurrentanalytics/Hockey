// Contract V1 (globalThis.BONI_3D, the bridge between hall and 3D world): every member the code uses is set somewhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;

// Known gaps: members used but set nowhere. Keep this empty; onGoal and zoomLock were removed in phase 5.
const AUSNAHMEN = new Set([]);

const alleDateien = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? alleDateien(join(dir, d.name)) : d.name.endsWith('.js') ? [join(dir, d.name)] : []);

const ohneKommentare = (q) => q.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\w])\/\/.*$/gm, '$1');

// Top-level keys of the object literal whose '{' sits at index `open`.
function literalSchluessel(q, open) {
  let tiefe = 0, flach = '';
  for (let i = open; i < q.length; i++) {
    const c = q[i];
    if ('{(['.includes(c)) { tiefe++; continue; }
    if ('})]'.includes(c)) { tiefe--; if (tiefe === 0) break; continue; }
    if (tiefe === 1) flach += c;
  }
  return [...flach.matchAll(/(?:^|,)\s*(?:async\s+)?(\w+)\s*(?=[:(,]|$)/g)].map((m) => m[1]);
}

/** Returns { benutzt:Set, gesetzt:Set } of BONI_3D members found in one source text. */
export function scanne(quelle) {
  const q = ohneKommentare(quelle);
  const namen = ['globalThis\\.BONI_3D'];
  for (const m of q.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*\(?\s*globalThis\.BONI_3D\b/g)) namen.push(m[1]);
  const ref = `(?:${namen.join('|')})`;
  const benutzt = new Set(), gesetzt = new Set();
  for (const m of q.matchAll(new RegExp(`(?<![\\w.])${ref}\\s*\\??\\.\\s*(\\w+)(\\s*=(?!=))?`, 'g'))) {
    benutzt.add(m[1]);
    if (m[2]) gesetzt.add(m[1]);
  }
  const literale = [
    ...q.matchAll(/globalThis\.BONI_3D\s*(?:\?\?)?=\s*(?:\(\s*)?\{/g),
    ...q.matchAll(new RegExp(`Object\\.assign\\(\\s*${ref}\\s*,\\s*\\{`, 'g')),
  ];
  for (const m of literale) for (const k of literalSchluessel(q, m.index + m[0].length - 1)) gesetzt.add(k);
  return { benutzt, gesetzt };
}

export const luecken = (benutzt, gesetzt, ausnahmen = AUSNAHMEN) =>
  [...benutzt].filter((n) => !gesetzt.has(n) && !ausnahmen.has(n)).sort();

function sammle() {
  const benutzt = new Set(), gesetzt = new Set();
  for (const f of [...alleDateien(join(ROOT, 'src')), join(ROOT, 'welt.html')]) {
    const r = scanne(readFileSync(f, 'utf8'));
    r.benutzt.forEach((n) => benutzt.add(n));
    r.gesetzt.forEach((n) => gesetzt.add(n));
  }
  return { benutzt, gesetzt };
}

test('V1: every used BONI_3D member is set somewhere (src/, welt.html, src/test/, src/welt/)', () => {
  const { benutzt, gesetzt } = sammle();
  assert.ok(benutzt.size >= 5 && gesetzt.size >= 5, 'scanner finds the known members');
  assert.deepEqual(luecken(benutzt, gesetzt), [], 'used but never set on BONI_3D');
});

test('V1: the exception list holds only members that really are still a gap', () => {
  const { benutzt, gesetzt } = sammle();
  for (const n of AUSNAHMEN) assert.ok(benutzt.has(n) && !gesetzt.has(n), `${n} is no gap any more: delete the exception`);
});

test('V1 scanner: recognises uses, aliases, assignments and literals; detects an injected gap', () => {
  const r = scanne(`const B3 = (globalThis.BONI_3D ??= { pausiert: true });
    B3.start = 1; globalThis.BONI_3D?.klang?.('x'); B3.zurWelt();
    Object.assign(globalThis.BONI_3D, { toCss, ereignis(e) { return { a: 1 }; } });
    // globalThis.BONI_3D.kommentar`);
  assert.deepEqual([...r.gesetzt].sort(), ['ereignis', 'pausiert', 'start', 'toCss']);
  assert.deepEqual([...r.benutzt].sort(), ['klang', 'start', 'zurWelt']);
  assert.deepEqual(luecken(r.benutzt, r.gesetzt, new Set()), ['klang', 'zurWelt']);
  const l = scanne('globalThis.BONI_3D?.gibtsNicht?.();');
  assert.deepEqual(luecken(l.benutzt, l.gesetzt, new Set()), ['gibtsNicht']);
});
