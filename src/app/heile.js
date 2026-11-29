// Heals a page whose scripts do not fit together.
//
// The server lets a browser keep each file for ten minutes. Right after an update a page can therefore run with
// some scripts from before it and some from after it. When one of the new ones asks another for something only the
// new version of that one has, the browser refuses to start anything: the world stays empty, the match does not
// load, no controller is heard (reported by the owner after Stand 67). This script notices that refusal, fetches
// every script afresh and loads the page once more. A plain script without imports, so it cannot be caught in the
// mix itself; at most once a minute, so it can never reload in a loop.
(function () {
  var MERKE = 'boni.geheilt';
  var MUSTER = /does not provide an export|Importing binding name|is not exported|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i;
  function passt(meldung) { return MUSTER.test(String(meldung || '')); }
  function heile() {
    var zuletzt = 0;
    try { zuletzt = Number(sessionStorage.getItem(MERKE) || 0); if (Date.now() - zuletzt < 60000) return false; sessionStorage.setItem(MERKE, String(Date.now())); } catch (e) { return false; }
    fetch('sw-files.js', { cache: 'reload' }).then(function (r) { return r.text(); }).then(function (t) {
      var liste = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1));
      return Promise.all(liste.filter(function (f) { return /\.(js|json|html|css)$/.test(f); }).map(function (f) { return fetch(f, { cache: 'reload' }).catch(function () { return null; }); }));
    }).catch(function () { return null; }).then(function () { location.reload(); });
    return true;
  }
  window.boniHeile = { heile: heile, passt: passt };
  addEventListener('error', function (e) { if (passt(e.message)) heile(); });
  addEventListener('unhandledrejection', function (e) { if (passt(e.reason && (e.reason.message || e.reason))) heile(); });
})();
