// Der Anflug als Video (src/welt/anflugvideo.js): welche Fassung ein Gerät bekommt, wann gespart wird, wie das Video
// in die Live-Welt übergeht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ANFLUG_VIDEO, videoFuer, sparsam, deckung, zeichnetMit } from '../src/welt/anflugvideo.js';
import { kamera } from '../src/welt/anflug.js';
import { ANKUNFT3 } from '../src/drei/erde3.js';

test('each device its one picture: upright, across, across on a big screen; none when saving data', () => {
  assert.equal(videoFuer({ breite: 413, hoehe: 792, dpr: 2.625 }), 'hoch', 'a phone held upright');
  assert.equal(videoFuer({ breite: 919, hoehe: 413, dpr: 2.625 }), 'quer', 'the same phone across: 1084 real pixels high, the 1080 picture');
  assert.equal(videoFuer({ breite: 2560, hoehe: 1400, dpr: 1 }), 'gross', 'a big screen');
  assert.equal(videoFuer({ breite: 1920, hoehe: 1000, dpr: 1.5 }), 'gross', 'a laptop with a fine screen');
  assert.equal(videoFuer({ breite: 919, hoehe: 413, dpr: 2.625, sparen: true }), null);
  assert.ok(sparsam({ saveData: true }) && sparsam({ effectiveType: '2g' }) && sparsam({ effectiveType: 'slow-2g' }));
  assert.ok(!sparsam({ effectiveType: '3g' }) && !sparsam({ effectiveType: '4g' }) && !sparsam(undefined), 'not on the browser\'s rough guess of 3g');
  for (const f of Object.values(ANFLUG_VIDEO.dateien)) assert.match(f, /^intro\/anflug-[a-z]+-\d+\.mp4$/);
});

test('the video hands over above the city, before the drawn quarter comes, and fades as it does', () => {
  assert.ok(kamera(ANFLUG_VIDEO.bis).weite > ANKUNFT3.viertelAb, 'the quarter is not in the video: it comes live, in today\'s light');
  assert.equal(deckung(0), 1); assert.equal(deckung(ANFLUG_VIDEO.bis - ANFLUG_VIDEO.blende), 1);
  assert.equal(deckung(ANFLUG_VIDEO.bis), 0); assert.ok(deckung(ANFLUG_VIDEO.bis - ANFLUG_VIDEO.blende / 2) > 0.4);
  assert.ok(!zeichnetMit(5) && zeichnetMit(ANFLUG_VIDEO.bis - ANFLUG_VIDEO.blende - 1), 'the world under it rests, and draws again shortly before the fade');
});
