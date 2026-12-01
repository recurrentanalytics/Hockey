#!/usr/bin/env node
// Der Verlauf der Hockey-Überarbeitung in Zahlen (docs/hockey/PLAN.md), für die Entwicklungsseite: Für jeden Stand
// (einen Commit) wird sein Code mit `git archive` entpackt und mit DERSELBEN heutigen Messung vermessen, damit die
// Zahlen vergleichbar sind:
//   gefuehl   Antritt, Ausrollen, Stopp, Wenderadius und Tempoverlust je Tempo (tools/test/gefuehl.mjs --root)
//   balance   KI gegen KI mit festen Seeds: Tore, Schüsse, Paraden, Pässe, Treffer nach Entfernung (balance.mjs --root)
//   werte     die Einstellungen SKATE und SHOT des Stands
//   wetter    die Wetter-Sonde des Stands (seine tests/referenz/wetter.json)
// je für die Halle und den echten Boni-Platz. Ausgabe: JSON (docs/hockey/verlauf.json, Schema dort und in
// docs/hockey/ENTWICKLUNGSSEITE.md).
//
//   node tools/test/hockey-verlauf.mjs                          alle Stufen, Ausgabe auf stdout
//   node tools/test/hockey-verlauf.mjs --aus docs/hockey/verlauf.json
//   node tools/test/hockey-verlauf.mjs --stufen "vorher:d66595a,B:6e7b6c6" --spiele 36 --boniSpiele 12
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HIER, '../..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]]] : a), []));

/** The stages of the overhaul: what changed, and the commit it lives in (the branches task/hockey-*). */
export const STUFEN = [
  { stufe: 'vorher', ref: '5c331ea', titel: 'Stand vor der Überarbeitung (Stufe A misst nur, ändert nichts)', notiz: 'Beschleunigung in Stickrichtung, Seitenhaftung wie Reifen, Bremsen nur durch Loslassen, Puck klebt, ein Schusstyp.' },
  { stufe: 'B', ref: '6e7b6c6', titel: 'Skaten mit Kanten', notiz: 'Kurven nach Tempo (langsam eng, schnell weit), Hockey-Stopp und Bremstaste, Übersetzen, längeres Ausrollen, runde Totzone.' },
  { stufe: 'C', ref: '40a595f', titel: 'Die Welt skatet', notiz: 'Die Figur in der Welt fährt mit demselben Modell; Tempo-Kamera. Am Spiel nichts geändert.' },
  { stufe: 'D', ref: '6accdc8', titel: 'Puck und Schuss', notiz: 'Handgelenk- und Schlagschuss, Lupfpass, Täuschung, Puckverlust in harten Wenden nach Stufe, Zielhilfe nach Stufe, Torwart im Maß des Tores. Die neuen Möglichkeiten gelten für Menschen; die KI-Balance misst sie kaum.' },
  { stufe: 'E', ref: 'a6388e5', titel: 'Übungen und Skill-Challenges', notiz: 'Sechs Übungen mit Sternen und Bestzeiten (MEHR → ÜBUNGEN). Am Fahren und Schießen nichts geändert; die Zahlen bleiben wie D.' },
  { stufe: 'G', ref: '8c852d4', titel: 'KI über Entscheidungen', notiz: 'Die KI schießt nah Handgelenkschüsse und zielt im Maß des Tores, die Stufe entscheidet über die Schussauswahl; der eigene Torwart bleibt mindestens normal; Herausforderung richtig gerechnet.' },
  { stufe: 'H', ref: '48fef49', titel: 'Der Körper', notiz: 'Blick getrennt von der Fahrt: Bremse halten nach dem Stopp, dann rückwärts und seitlich mit Blick nach vorn; die KI hält den Abstand rückwärts. Schräglage in der Kurve, Stockseite und Rückhand, Standfestigkeit beim Körperkontakt.' },
  { stufe: 'I', ref: '1d178b3', titel: 'Die KI nutzt die Züge', notiz: 'Der Schläger biegt sich und bricht selten (Ende von H). Die KI täuscht gegen einen Stockcheck, lupft über einen Schläger in der Passbahn, spielt quer vors Tor und schießt direkt, zieht selten von der Spitze ab; wie oft, entscheidet die Stufe.' },
];

const git = (...a) => execFileSync('git', a, { cwd: REPO, encoding: 'utf8' }).trim();
const node = (...a) => execFileSync(process.execPath, a, { cwd: REPO, encoding: 'utf8', maxBuffer: 64 << 20 });
const runde = (x, n = 3) => (Number.isFinite(x) ? Math.round(x * 10 ** n) / 10 ** n : x ?? null);

/** Unpack a commit into a fresh temporary folder. */
function entpacke(ref) {
  const dir = mkdtempSync(path.join(tmpdir(), 'hockey-verlauf-'));
  execFileSync('sh', ['-c', `git archive ${ref} | tar -x -C "${dir}"`], { cwd: REPO });
  return dir;
}

/** The settings SKATE and SHOT of a stand, for the hall and the Boni court. */
function werteVon(dir) {
  const lies = (boni) => JSON.parse(node('--input-type=module', '-e', `${boni ? 'globalThis.BONI_3D = {};' : ''} const c = await import(${JSON.stringify(pathToFileURL(path.join(dir, 'src/config.js')).href)}); console.log(JSON.stringify({ SKATE: c.SKATE, SHOT: c.SHOT }));`));
  return { halle: lies(false), boni: lies(true) };
}

/** The balance of a stand (the subset the page needs, rounded). */
function balanceVon(dir, boni, spiele) {
  const r = JSON.parse(node(path.join(HIER, 'balance.mjs'), '--root', dir, '--games', String(spiele), '--json', ...(boni ? ['--boni'] : [])));
  const o = r.overall;
  return {
    spiele: r.games, spieler: r.skaters, reihen: r.lines,
    toreJeSpiel: runde(o.goalsPerGame, 2), toreSE: runde(o.goalsSe, 2), toreJe10min: runde(o.goalsPer10Play, 2),
    torschuesseJeSpiel: runde(o.shotsOnGoalPerGame, 1), versucheJeSpiel: runde(o.attemptsPerGame, 1),
    trefferquote: runde(o.conversion), paraden: runde(o.savePct), passquote: runde(o.passCompletion), paesseJeSpiel: runde(o.passesPerGame, 1),
    pfostenJeSpiel: runde(o.postsPerGame, 1), strafenJeSpiel: runde(o.penaltiesPerGame, 1), unbeendet: o.unfinished,
    nachEntfernung: r.shotDistance.map((d) => ({ bereich: d.range, schuesse: d.shots, tore: d.goals, quote: runde(d.goalsPerShot) })),
    jeStufe: Object.fromEntries(Object.entries(r.byLevel ?? {}).map(([k, v]) => [k, { toreJeSpiel: runde(v.goalsPerGame, 2), paraden: runde(v.savePct) }])),
  };
}

export function vermesse({ stufe, ref, titel, notiz }, { spiele = 36, boniSpiele = 12 } = {}) {
  const [hash, datum, betreff] = git('log', '-1', '--format=%h%x09%cI%x09%s', ref).split('\t');
  const dir = entpacke(ref);
  try {
    const gefuehl = { halle: JSON.parse(node(path.join(HIER, 'gefuehl.mjs'), '--root', dir)), boni: JSON.parse(node(path.join(HIER, 'gefuehl.mjs'), '--root', dir, '--boni')) };
    for (const g of Object.values(gefuehl)) delete g.ort;
    const wetterDatei = path.join(dir, 'tests/referenz/wetter.json');
    return {
      stufe, titel, notiz, commit: hash, datum, betreff,
      werte: werteVon(dir), gefuehl,
      balance: { halle: balanceVon(dir, false, spiele), boni: balanceVon(dir, true, boniSpiele) },
      wetter: existsSync(wetterDatei) ? JSON.parse(readFileSync(wetterDatei, 'utf8')).wetter : null,
    };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stufen = args.stufen ? String(args.stufen).split(',').map((x) => { const [stufe, ref] = x.split(':'); return STUFEN.find((s) => s.stufe === stufe && s.ref === ref) ?? { stufe, ref, titel: stufe, notiz: '' }; }) : STUFEN;
  const eintraege = [];
  for (const s of stufen) { process.stderr.write(`messe ${s.stufe} (${s.ref}) …\n`); eintraege.push(vermesse(s, { spiele: Number(args.spiele ?? 36), boniSpiele: Number(args.boniSpiele ?? 12) })); }
  const aus = {
    version: 1, erzeugt: new Date().toISOString(), werkzeug: 'tools/test/hockey-verlauf.mjs',
    hinweis: 'Jeder Stand mit derselben heutigen Messung vermessen (KI gegen KI, feste Seeds; Fahrgefühl am echten Skater-Code des Stands). Keine Bildraten: die Software-Grafik sagt nichts über Geräte.',
    stufen: eintraege,
  };
  const text = JSON.stringify(aus, null, 1) + '\n';
  if (args.aus) writeFileSync(path.resolve(REPO, String(args.aus)), text); else process.stdout.write(text);
}
