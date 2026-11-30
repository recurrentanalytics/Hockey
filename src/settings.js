// Persisted user settings and the option lists the menus offer.
import { load, save } from './engine/storage.js';
import { TEAMS } from './config.js';

const TEAM_OPTIONS = Object.entries(TEAMS).filter(([, t]) => !t.hidden).map(([value, t]) => ({ value, label: t.name }));

const DEFAULTS = {
  ruleset: 'worldskate',
  periodLength: 5,       // a first match is short and easy; the rulebook length is one choice away
  difficulty: 'easy',
  players: 'one',
  twoPlayerMode: 'versus',
  twoPlayerCamera: 'shared',
  touchControls: 'auto',
  buttonLabels: 'auto',
  padConfirm: 'auto',
  pixelPerfect: false,
  autoFullscreen: true,
  sound: 0.75,
  musik: true,   // the world's music (src/drei/musik3.js), under the sound setting
  venue: 'arena',
  rumble: true,
  replays: true,
  gameBall: 'ball',
  homeTeam: 'borstentiere',
  awayTeam: 'blazers',
};

export const settings = { ...DEFAULTS, ...load('settings', {}) };

export function saveSettings() {
  save('settings', settings);
}

export const OPTIONS = {
  ruleset: [
    { value: 'worldskate', label: 'WORLD SKATE' },
    { value: 'usars', label: 'USARS / NARCH' },
    { value: 'ishd', label: 'ISHD DEUTSCHLAND' },
  ],
  periodLength: [
    { value: 'rulebook', label: 'REGELBUCH' },
    { value: 3, label: '3 MIN' },
    { value: 5, label: '5 MIN' },
    { value: 10, label: '10 MIN' },
    { value: 15, label: '15 MIN' },
    { value: 20, label: '20 MIN' },
  ],
  difficulty: [
    { value: 'kids', label: 'KIDS' },
    { value: 'easy', label: 'LEICHT' },
    { value: 'normal', label: 'NORMAL' },
    { value: 'hard', label: 'SCHWER' },
  ],
  players: [
    { value: 'one', label: '1' },
    { value: 'versus', label: '2 GEGENEINANDER' },
    { value: 'coop', label: '2 ZUSAMMEN' },
  ],
  twoPlayerMode: [
    { value: 'versus', label: 'GEGENEINANDER' },
    { value: 'coop', label: 'ZUSAMMEN GEGEN KI' },
  ],
  twoPlayerCamera: [
    { value: 'shared', label: 'GEMEINSAM' },
    { value: 'split', label: 'GETEILT' },
  ],
  touchControls: [
    { value: 'auto', label: 'AUTO' },
    { value: 'on', label: 'AN' },
    { value: 'off', label: 'AUS' },
  ],
  buttonLabels: [
    { value: 'auto', label: 'AUTO' },
    { value: 'xbox', label: 'XBOX' },
    { value: 'nintendo', label: 'NINTENDO (A = PASS)' },
    { value: 'playstation', label: 'PLAYSTATION' },
  ],
  padConfirm: [
    { value: 'auto', label: 'AUTO (A BEI 8BITDO)' },
    { value: 'south', label: 'UNTERE TASTE' },
    { value: 'east', label: 'RECHTE TASTE' },
  ],
  sound: [
    { value: 0, label: 'AUS' },
    { value: 0.25, label: '25%' },
    { value: 0.5, label: '50%' },
    { value: 0.75, label: '75%' },
    { value: 1, label: '100%' },
  ],
  rumble: [
    { value: true, label: 'AN' },
    { value: false, label: 'AUS' },
  ],
  gameBall: [
    { value: 'ball', label: 'ROTER BALL' },
    { value: 'puck', label: 'ROTER PUCK' },
  ],
  replays: [
    { value: true, label: 'AN' },
    { value: false, label: 'AUS' },
  ],
  venue: [
    { value: 'arena', label: 'HALLE' },
    { value: 'boni', label: 'BONIFATIUSPLATZ' },
  ],
  homeTeam: TEAM_OPTIONS,
  awayTeam: TEAM_OPTIONS,
  autoFullscreen: [
    { value: true, label: 'AN' },
    { value: false, label: 'AUS' },
  ],
  pixelPerfect: [
    { value: false, label: 'AUS' },
    { value: true, label: 'AN' },
  ],
};

export function optionLabel(key) {
  return OPTIONS[key].find((o) => o.value === settings[key])?.label ?? String(settings[key]);
}

/**
 * The opponent after `away` in the list, `dir` steps on, never the home team: the opponent row of the game
 * menu must not change the own team behind the player's back.
 */
export function stepOpponent(options, home, away, dir = 1) {
  const n = options.length;
  let i = options.findIndex((o) => o.value === away);
  for (let k = 0; k < n; k++) {
    i = (i + dir + n) % n;
    if (options[i].value !== home) return options[i].value;
  }
  return away;
}
