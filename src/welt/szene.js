// Scenes: who is in the quarter, and how the quarter answers the match. A scene is a small data file
// (locations/<ort>/szenen/<name>.json); where figures can stand at a place is written down once, in
// szenen/orte.json. This module turns a scene into a cast list and knows nothing about drawing: the
// world view (welt.js, bibliothek.js) draws what it returns. To tell another story, write another
// scene file and list it in szenen/index.json; no code changes. See docs/SZENEN.md.
import { spots } from './bibliothek.js';
import { streuung } from '../bau/streuung.js';

/** What a scene file may say. Anything else is a typing mistake (tests/szenen.test.mjs). */
export const SCHLUESSEL = ['titel', 'beschreibung', 'erbt', 'besetzung', 'reaktionen', 'schmuck', 'fahrzeuge', 'passanten'];
/** What a spot group may say (szenen/orte.json). */
export const ORT_SCHLUESSEL = ['wozu', 'court', 'reihe', 'layer', 'match', 'jede', 'versatz', 'ersetzt'];

/**
 * How the crowd can answer, by name. `dauer`: milliseconds. A scene picks one per match event
 * (`reaktionen: { tor: 'jubel' }`); the drawing side reads `stimmung.jubelBis` (bibliothek.js).
 */
export const REAKTIONEN = { jubel: { dauer: 3200 }, kurzerJubel: { dauer: 1200 } };

/** Match events a scene can answer, by the scene's word for them: does the game's event `e` count? */
export const EREIGNISSE = {
  tor: (e) => e.type === 'goal' && e.side === 'home',
  gegentor: (e) => e.type === 'goal' && e.side !== 'home',
  gehalten: (e) => e.type === 'save',
  schlusspfiff: (e) => e.type === 'final',
};

/**
 * A scene with everything it inherits (`erbt`) folded in. A group the child names replaces the parent's
 * (so a child can fill it fuller, or with other figures); `null` empties it. Reactions are merged by event,
 * decorations (`schmuck`, src/welt/schmuck.js) by name: a child adds, replaces, or with `null` takes one away;
 * the parked cars (`fahrzeuge`: `fuelle`, src/welt/autos.js) and the passers-by (`passanten`: `anzahl`) key by key.
 */
export function aufgeloest(name, szenen, kette = []) {
  const s = szenen[name];
  if (!s) throw new Error(`scene "${name}" does not exist (${Object.keys(szenen).join(', ')})`);
  if (kette.includes(name)) throw new Error(`scenes inherit in a circle: ${[...kette, name].join(' → ')}`);
  const basis = s.erbt ? aufgeloest(s.erbt, szenen, [...kette, name]) : { besetzung: {}, reaktionen: {}, schmuck: {}, fahrzeuge: {}, passanten: {} };
  const besetzung = { ...basis.besetzung, ...(s.besetzung ?? {}) }, reaktionen = { ...basis.reaktionen, ...(s.reaktionen ?? {}) }, schmuck = { ...basis.schmuck, ...(s.schmuck ?? {}) }, fahrzeuge = { ...basis.fahrzeuge, ...(s.fahrzeuge ?? {}) }, passanten = { ...basis.passanten, ...(s.passanten ?? {}) };
  for (const [g, b] of Object.entries(besetzung)) if (b === null) delete besetzung[g];
  for (const [e, r] of Object.entries(reaktionen)) if (r === null) delete reaktionen[e];
  for (const [k, v] of Object.entries(schmuck)) if (v === null) delete schmuck[k];
  return { titel: s.titel ?? name, beschreibung: s.beschreibung ?? '', name, besetzung, reaktionen, schmuck, fahrzeuge, passanten };
}

/**
 * The spots of a group in grid metres, in the group's own order.
 * - `court`: a list of court metres [a, b].
 * - `reihe`: a row of spots from `von` to `bis` (court metres) every `abstand` metres, each nudged a little by its
 *   number (`wackeln`, metres; default 0.15) so a crowd does not stand in a ruled line. The row is centred.
 * - `layer` + `match` (+ `jede`, `versatz`): mapped points of a geodata layer, as in the art library.
 */
export function stellen(gruppe, ort, geo, frame) {
  if (!ort.reihe) return spots({ place: ort }, geo, frame);
  const { von, bis, abstand, wackeln = 0.15 } = ort.reihe, lang = Math.hypot(bis[0] - von[0], bis[1] - von[1]);
  const n = Math.floor(lang / abstand + 1e-9) + 1, rest = (lang - (n - 1) * abstand) / 2, u = [(bis[0] - von[0]) / (lang || 1), (bis[1] - von[1]) / (lang || 1)];
  const liste = Array.from({ length: n }, (_, i) => {
    const t = rest + i * abstand + (streuung(`${i}|${gruppe}|laengs`) - 0.5) * 2 * wackeln, q = (streuung(`${i}|${gruppe}|quer`) - 0.5) * wackeln;
    return [von[0] + u[0] * t - u[1] * q, von[1] + u[1] * t + u[0] * q];
  });
  return spots({ place: { court: liste } }, geo, frame);
}

/**
 * Who stands where in a scene. For every group the scene fills: the group's spots in a fixed shuffled order (the same
 * in every scene), the first `fuelle` share of them, dealt out in turn to the figures of the cast that are in use.
 * So a fuller scene keeps everyone of a sparser one where they stood, and a figure that waits for approval
 * leaves no hole: its spots go to the others.
 * `imSpiel`: ids of the assets in use (approved, or all with ?preview=art).
 * Returns [{ id, en, gruppe, kennung, kartiert, ersetzt }]: `kennung` names the spot for good (the figure's colours
 * hang on it), `kartiert` marks a mapped point (may be moved off a carriageway), `ersetzt` one that takes the
 * place of the plain asset on that point (the grandmother's bench instead of an empty one).
 */
export function besetzung(szene, orte, imSpiel, geo, frame) {
  const aus = [];
  for (const [gruppe, b] of Object.entries(szene.besetzung)) {
    const ort = orte[gruppe];
    if (!ort) throw new Error(`scene "${szene.name}": there is no spot group "${gruppe}" (${Object.keys(orte).join(', ')})`);
    const alle = stellen(gruppe, ort, geo, frame);
    const rang = alle.map((en, i) => ({ en, i, r: streuung(`${i}|${gruppe}|rang`) })).sort((x, y) => x.r - y.r || x.i - y.i);
    const n = Math.ceil(alle.length * Math.min(1, Math.max(0, b.fuelle ?? 1)) - 1e-9);
    const runde = (b.figuren ?? []).filter((id) => imSpiel.has(id));
    if (!runde.length) continue;
    rang.slice(0, n).forEach(({ en, i }, r) => aus.push({ id: runde[r % runde.length], en, gruppe, kennung: `${i}|${gruppe}`, kartiert: !!ort.layer, ersetzt: !!ort.ersetzt }));
  }
  return aus;
}

/** The reaction a scene gives to a match event of the game (rink.js), or null: { name, dauer }. */
export function reaktion(szene, e) {
  for (const [wort, name] of Object.entries(szene.reaktionen ?? {})) if (EREIGNISSE[wort]?.(e) && REAKTIONEN[name]) return { name, ...REAKTIONEN[name] };
  return null;
}

/** Load a place's scenes: { standard, orte, szenen: { name: file } }. `basis`: URL of locations/<ort>/szenen/. */
/** Day of the year (1 … 365) of a date written "MM-DD". */
export function tagImJahr(mmtt) {
  const [m, t] = mmtt.split('-').map(Number), vor = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  return vor[m - 1] + t;
}

/**
 * What the calendar hangs up on a day: the decorations of every time of the year the day falls into, by name.
 * `kalender.zeiten` is a list of { name, von, bis ("MM-DD", both included; a time may run over New Year), schmuck }.
 * A scene's own decoration of the same name wins (welt.js merges the scene over this).
 */
export function kalenderSchmuck(kalender, tag) {
  const d = ((Math.floor(tag) - 1) % 365 + 365) % 365 + 1, aus = {};
  for (const z of kalender?.zeiten ?? []) {
    const von = tagImJahr(z.von), bis = tagImJahr(z.bis);
    if (von <= bis ? d >= von && d <= bis : d >= von || d <= bis) Object.assign(aus, z.schmuck);
  }
  return aus;
}

export async function ladeSzenen(basis, hole = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); })) {
  const index = await hole(new URL('index.json', basis)), orte = await hole(new URL('orte.json', basis));
  const szenen = Object.fromEntries(await Promise.all(index.szenen.map(async (n) => [n, await hole(new URL(`${n}.json`, basis))])));
  // the calendar is optional: a place without one has no decorations by date
  const kalender = await hole(new URL('kalender.json', basis)).catch(() => ({ zeiten: [] }));
  return { standard: index.standard, orte, szenen, kalender };
}
