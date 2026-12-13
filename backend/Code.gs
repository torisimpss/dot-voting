/**
 * Dot vote backend: Google Apps Script attached to a Google Sheet.
 * Saves each dot as a row in the "votes" tab and returns the dots for one question.
 * Setup steps are in README.md ("Connecting the Google Sheet").
 *
 * Sheet columns: time | project | question | x | y | colour | session
 * x and y run 0..1. x = 0 is the LEFT statement, y = 0 is the TOP statement.
 */
var SHEET_NAME = 'votes';
var COLOURS = ['#1c1c1e', '#6b4f8a', '#ffffff', '#f5d84a', '#c9a34a', '#f4a640',
               '#e0533a', '#f6b9bd', '#23605f', '#3f72b5'];
var SLUG = /^[a-z0-9-]{1,60}$/;
var SESSION = /^[a-z0-9-]{8,64}$/;

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['time', 'project', 'question', 'x', 'y', 'colour', 'session']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function num01_(v) { var n = Number(v); return isFinite(n) && n >= 0 && n <= 1 ? Math.round(n * 10000) / 10000 : null; }

// Save one dot
function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    var x = num01_(d.x), y = num01_(d.y);
    if (!SLUG.test(d.project || '') || !SLUG.test(d.question || '') || !SESSION.test(d.session || '') ||
        x === null || y === null || COLOURS.indexOf(d.colour) === -1) {
      return json_({ ok: false, error: 'Invalid vote' });
    }
    var lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      sheet_().appendRow([new Date(), d.project, d.question, x, y, d.colour, d.session]);
    } finally { lock.releaseLock(); }
    CacheService.getScriptCache().remove('v:' + d.project + ':' + d.question);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: 'Server error' });
  }
}

// Read dots: ?action=votes&project=...&question=...
// One dot per session per question (their latest one). The session id is a random,
// anonymous id made on the visitor's phone; it is returned so a phone can spot its own dot.
function doGet(e) {
  var p = e.parameter || {};
  if (p.action !== 'votes' || !SLUG.test(p.project || '') || !SLUG.test(p.question || '')) {
    return json_({ ok: false, error: 'Bad request' });
  }
  var cache = CacheService.getScriptCache(), key = 'v:' + p.project + ':' + p.question;
  var hit = cache.get(key);
  if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);

  var rows = sheet_().getDataRange().getValues(), latest = {};
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (r[1] === p.project && r[2] === p.question) latest[r[6]] = { x: r[3], y: r[4], c: r[5] };
  }
  var votes = Object.keys(latest).map(function (s) {
    var v = latest[s]; v.id = s; return v; // id is the visitor's random session id (anonymous)
  });
  var body = JSON.stringify({ ok: true, votes: votes });
  try { cache.put(key, body, 5); } catch (err) {} // cache for 5 seconds; skipped if too big
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}
