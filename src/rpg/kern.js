// Der Kern des Erzähl-Rollenspiels (docs/rpg/PHASE1_ARCHITEKTUR.md): Ereignisse, sichere Bedingungen und Texte mit
// Platzhaltern. Rein, ohne Browser, unter Node getestet (tests/rpg.test.mjs). Inhalte sind Daten, nie Code: Bedingungen
// sind JSON-Objekte, Platzhalter nur Namen aus Buchstaben, Ziffern, Punkt und Unterstrich; nichts wird ausgewertet.

// ------------------------------------------------------------------ events

/** A small event bus: an(name, fn) → ab(), sende(name, daten). '*' hears everything. */
export function ereignisse() {
  const hoerer = new Map();
  return {
    an(name, fn) { (hoerer.get(name) ?? hoerer.set(name, new Set()).get(name)).add(fn); return () => hoerer.get(name)?.delete(fn); },
    sende(name, daten = {}) {
      for (const fn of [...(hoerer.get(name) ?? []), ...(hoerer.get('*') ?? [])]) {
        try { fn(daten, name); } catch (e) { console.error(`Ereignis ${name}:`, e); }
      }
    },
  };
}

// ------------------------------------------------------------------ conditions

const VERGLEICH = { '==': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b };
const ARTEN = ['flag', 'nicht', 'und', 'oder', 'wert', 'beziehung', 'auftrag', 'wetter', 'tageszeit', 'spieler', 'figur', 'fund', 'entdeckt', 'geborgen', 'bereich', 'kapitel', 'wahl', 'mission', 'hat', 'kinder', 'faehig'];

/**
 * Is condition `b` true in `k`? `k` answers: flag(n), wert(n), beziehung(n), auftrag(id) → 'offen'|'aktiv'|'erledigt',
 * wetter(), tageszeit(), spieler() (how many play), figur(platz), geborgen(id) (also as fund), entdeckt(id), bereich(id)
 * (unlocked), kapitel(), wahl('dialog.knoten') (the answer chosen there), mission(). Missing or unknown: false (never throws).
 * Forms: {flag}, {nicht}, {und:[…]}, {oder:[…]}, {wert:[n, op, x]}, {beziehung:[n, op, x]}, {auftrag:[id, zustand]},
 * {wetter}, {tageszeit:[…]}, {spieler: n}, {figur:[platz, id]}, {fund}, {geborgen}, {entdeckt}, {bereich},
 * {kapitel:[op, n]}, {wahl:['dialog.knoten', i]}, {mission: id}.
 */
export function pruefe(b, k) {
  if (b == null) return true;
  if (typeof b !== 'object' || Array.isArray(b)) return false;
  const [art] = Object.keys(b), v = b[art];
  try {
    switch (art) {
      case 'flag': return !!k.flag?.(v);
      case 'nicht': return !pruefe(v, k);
      case 'und': return Array.isArray(v) && v.every((x) => pruefe(x, k));
      case 'oder': return Array.isArray(v) && v.some((x) => pruefe(x, k));
      case 'wert': case 'beziehung': { const [n, op, x] = v; return !!VERGLEICH[op]?.(k[art]?.(n) ?? 0, x); }
      case 'auftrag': return k.auftrag?.(v[0]) === v[1];
      case 'wetter': return k.wetter?.() === v;
      case 'tageszeit': return [].concat(v).includes(k.tageszeit?.());
      case 'spieler': return k.spieler?.() === v;
      case 'figur': return k.figur?.(v[0]) === v[1];
      case 'fund': case 'geborgen': return !!k.geborgen?.(v) || (!k.geborgen && !!k.fund?.(v)); // (fund: the first name of geborgen)
      case 'entdeckt': return !!k.entdeckt?.(v);
      case 'bereich': return !!k.bereich?.(v);
      case 'kapitel': { const [op, x] = v; return !!VERGLEICH[op]?.(k.kapitel?.() ?? 0, x); }
      case 'wahl': return k.wahl?.(v[0]) === v[1];
      case 'mission': return (k.mission?.() ?? null) === v;
      // the family (familie.js): someone has the role, how many children, what a role can do
      case 'hat': return !!k.hat?.(v);
      case 'kinder': { const [op, x] = v; return !!VERGLEICH[op]?.(k.kinder?.() ?? 1, x); }
      case 'faehig': return !!k.faehig?.(v[0], v[1]);
      default: return false;
    }
  } catch { return false; }
}

/** What is wrong with a condition (for checking the data): a list of messages, empty when fine. */
export function fehlerBedingung(b, wo = '') {
  if (b == null) return [];
  if (typeof b !== 'object' || Array.isArray(b) || Object.keys(b).length !== 1) return [`${wo}: eine Bedingung ist ein Objekt mit genau einem Schlüssel`];
  const [art] = Object.keys(b), v = b[art];
  if (!ARTEN.includes(art)) return [`${wo}: unbekannte Bedingung „${art}“`];
  if (art === 'nicht') return fehlerBedingung(v, wo);
  if (art === 'und' || art === 'oder') return Array.isArray(v) ? v.flatMap((x, i) => fehlerBedingung(x, `${wo}.${art}[${i}]`)) : [`${wo}: ${art} braucht eine Liste`];
  if ((art === 'wert' || art === 'beziehung') && !(Array.isArray(v) && v.length === 3 && VERGLEICH[v[1]])) return [`${wo}: ${art} braucht [Name, Vergleich, Wert]`];
  if (art === 'auftrag' && !(Array.isArray(v) && ['offen', 'aktiv', 'erledigt', 'gescheitert'].includes(v[1]))) return [`${wo}: auftrag braucht [id, offen|aktiv|erledigt|gescheitert]`];
  if ((art === 'kapitel' || art === 'kinder') && !(Array.isArray(v) && v.length === 2 && VERGLEICH[v[0]])) return [`${wo}: ${art} braucht [Vergleich, Zahl]`];
  if (art === 'hat' && !(typeof v === 'string' && v)) return [`${wo}: hat braucht eine Rolle („elternteil.2“, „geschwister“ …)`];
  if (art === 'faehig' && !(Array.isArray(v) && v.length === 2)) return [`${wo}: faehig braucht [Rolle, Fähigkeit]`];
  if (art === 'wahl' && !(Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && Number.isInteger(v[1]))) return [`${wo}: wahl braucht ["gespräch.knoten", Antwort]`];
  return [];
}

// ------------------------------------------------------------------ text

/** The text in a language: a string, or { de, en, … } (falls back to German, then to anything there is). */
export function sprache(text, lang = 'de') {
  if (text == null) return '';
  if (typeof text === 'string') return text;
  return text[lang] ?? text.de ?? Object.values(text)[0] ?? '';
}

/**
 * Fill the placeholders: {spieler1.name}, {spieler2.name}, {figur.mama.name} … by `werte(name)`. Only names of letters,
 * digits, dots and underscores; an unknown one stays visible as „…“ so nothing breaks and nothing is evaluated.
 */
export function fuelle(text, werte) {
  return String(text).replace(/\{([a-z0-9_.]+)\}/gi, (_, n) => { const w = werte?.(n); return (typeof w === 'string' && w !== '') || typeof w === 'number' ? String(w) : '…'; });
}
