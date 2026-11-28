// Load a picture and wait for it with the load event. (Image.decode() can stay pending for as long as
// the page is in the background or not painted, which left the world view hanging at "Lade Geodaten".)
export function ladeBild(url, fremd = false) {
  return new Promise((fertig, fehler) => {
    const img = new Image();
    if (fremd) img.crossOrigin = 'anonymous';
    img.onload = () => fertig(img);
    img.onerror = () => fehler(new Error('Bild nicht geladen: ' + String(url).split('?')[0]));
    img.src = url;
  });
}

/**
 * The size of a sprite standing in the world, for a CesiumJS billboard: `breite` by `hoehe` metres.
 * CesiumJS keeps a billboard's height as a whole number (it is meant for pixels), also when it counts in metres: a
 * bench 0.9 m high got the height 0 and was not drawn at all, a figure of 1.44 m stood 1 m high. So the size is given
 * in whole centimetres, and the billboard's scale turns them into metres.
 */
export const tafelmass = (breite, hoehe) => ({ sizeInMeters: true, width: Math.max(1, Math.round(breite * 100)), height: Math.max(1, Math.round(hoehe * 100)), scale: 0.01 });
