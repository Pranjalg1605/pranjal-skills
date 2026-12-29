#!/usr/bin/env node
'use strict';
/*
 * page.cjs — builds the review page for one run.
 *
 *   node page.cjs --pack <PACK> --run <runId>
 *       → writes reviews/<runId>/review.html and prints { ok, file, bytes, flags, pictures, ... }
 *
 * The page is one file that needs nothing else: every screenshot is carried inside it, it loads nothing from
 * the network, and it reads the same opened from a folder or published as a web page.
 *
 * The page is built even when the findings have problems or a reviewer handed in nothing: at minute 55 a
 * half-done review is still published, with every unfinished part marked. Run `findings.cjs check` first to
 * see what is wrong; this script only counts the problems and carries on.
 */
const fs = require('fs');
const path = require('path');
const F = require(path.join(__dirname, 'findings.cjs'));

const TEMPLATE = path.join(__dirname, 'page-template.html');
const PUBLISH_LIMIT = 16 * 1024 * 1024; // a published page may not be larger than this

const args = F.parseArgs(process.argv.slice(2));
if (!F.isText(args.pack) || !F.isText(args.run)) F.fail('usage: node page.cjs --pack <pack folder> --run <runId>');
if (!fs.existsSync(path.resolve(args.pack))) F.fail('page: the pack folder was not found: ' + path.resolve(args.pack));
const run = F.loadRun(args.pack, args.run);
if (!run.exists) F.fail('page: this run has no folder: ' + run.dir);
if (!fs.existsSync(TEMPLATE)) F.fail('page: page-template.html must sit beside page.cjs');

const merged = F.merge(run);
const checked = F.check(run);
const input = F.isObject(run.input.json) ? run.input.json : {};

/* ---------- names a designer reads, in place of ids ---------- */

const sentence = (id) => {
  const words = String(id || '').replace(/[-_]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
};

const moduleInfo = {};
if (run.register.json) {
  F.list(run.register.json.modules).forEach((m) => {
    if (F.isObject(m) && F.isText(m.id)) moduleInfo[m.id] = { name: F.isText(m.name) ? m.name : sentence(m.id), status: m.status || null };
  });
}
const moduleName = (id) => (id ? (moduleInfo[id] && moduleInfo[id].name) || sentence(id) : '');

/* screen names come from the map: its index when it is built, else the module's own file */
const nodeNames = {};
const index = F.readJson(path.join(run.pack, 'product-map', 'index.json'));
const indexNodes = index.json && F.isObject(index.json.nodes) ? index.json.nodes : null;
const moduleFiles = {};
function nodeName(id) {
  if (!id) return '';
  if (nodeNames[id] !== undefined) return nodeNames[id];
  let name = indexNodes && F.isObject(indexNodes[id]) && F.isText(indexNodes[id].name) ? indexNodes[id].name : null;
  if (!name) {
    const mod = String(id).split('/')[0];
    if (moduleFiles[mod] === undefined) moduleFiles[mod] = F.readJson(path.join(run.pack, 'product-map', 'modules', mod + '.json')).json || null;
    const node = moduleFiles[mod] && F.list(moduleFiles[mod].nodes).find((n) => F.isObject(n) && n.id === id);
    if (node && F.isText(node.name)) name = node.name;
  }
  if (!name) {
    const parts = String(id).split('/');
    name = parts.length >= 3 ? moduleName(parts[0]) + ' \u203A ' + sentence(parts.slice(2).join(' ')) : sentence(id);
  }
  nodeNames[id] = name;
  return name;
}

const personaLabels = {};
if (run.open.json && F.isObject(run.open.json.personas)) {
  for (const [key, p] of Object.entries(run.open.json.personas)) if (F.isObject(p) && F.isText(p.label)) personaLabels[key] = p.label;
}
const personaLabel = (key) => (key ? personaLabels[key] || sentence(key) : '');

/* ---------- screenshots: each one is carried once, however many flags point at it ---------- */

const pictures = {}; // shot id → data: address
const shots = {};    // shot id → what the page needs to place a box on it
let pictureBytes = 0;

function pngSize(buf) {
  const isPng = buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  return isPng ? { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) } : null;
}
function mimeOf(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (buf.slice(0, 3).toString('latin1') === 'GIF') return 'image/gif';
  return null;
}

function carryShot(id) {
  if (!id || shots[id]) return;
  const ref = F.lookUpShot(run, id, null);
  const entry = ref.entry || {};
  const out = { ok: false, why: null, stepFailed: null, w: 0, h: 0, persona: personaLabel(entry.persona), theme: entry.theme || null, url: F.isText(entry.url) ? entry.url : null, boxes: {} };
  F.list(entry.boxes).forEach((b) => {
    if (!F.isObject(b) || b.label === undefined || b.label === null) return;
    const found = b.found !== false && [b.x, b.y, b.w, b.h].every(Number.isFinite) && b.w > 0 && b.h > 0;
    out.boxes[String(b.label)] = found ? { found: true, x: b.x, y: b.y, w: b.w, h: b.h } : { found: false };
  });
  shots[id] = out;
  if (ref.shot === 'unknown') { out.why = 'This screenshot was not recorded for the run.'; return; }
  if (ref.shot === 'failed') { out.why = 'The screenshot could not be taken: ' + ref.error; return; }
  if (ref.shot === 'no-file') { out.why = 'The picture for this screenshot is not in the run folder.'; return; }
  const file = path.resolve(run.dir, entry.file);
  if (!(file + path.sep).startsWith(run.dir + path.sep)) { out.why = 'The picture for this screenshot sits outside the run folder.'; return; }
  const buf = fs.readFileSync(file);
  const mime = mimeOf(buf);
  if (!mime) { out.why = 'The picture is not a PNG, JPEG, WebP or GIF file.'; return; }
  const real = pngSize(buf);
  /* boxes are measured in the sizes shots.json gives; the picture itself may be saved sharper than that */
  out.w = Number.isFinite(entry.width) && entry.width > 0 ? entry.width : real ? real.w : 0;
  out.h = Number.isFinite(entry.height) && entry.height > 0 ? entry.height : real ? real.h : 0;
  if (!out.w || !out.h) { out.why = 'The size of this screenshot is not recorded.'; return; }
  out.ok = true;
  /* a step failed and the picture was still taken: it is shown, with a note that it may not be the right moment */
  if (ref.error) out.stepFailed = ref.error;
  pictures[id] = 'data:' + mime + ';base64,' + buf.toString('base64');
  pictureBytes += buf.length;
}

/* ---------- minutes taken ---------- */

function minutesTaken() {
  const ms = (v) => { const t = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(t) ? t : null; };
  const clock = run.clock.json;
  if (F.isObject(clock)) {
    /* clock.json as clock.cjs keeps it: { startedAt, totalMinutes, marks: [{ step, at, minute }] }.
       A page built during the hour took "now minus the start". A page built again later (the next day, say)
       must not claim a day of work, so it falls back to the last step the clock recorded. */
    /* Once the clock holds the "page" mark the review is over: that minute is the time taken, however often the
       page is built again afterwards (a rebuild after a correction must not add minutes). */
    const done = F.list(clock.marks).filter((m) => F.isObject(m) && m.step === 'page' && Number.isFinite(m.minute)).map((m) => m.minute);
    if (done.length) return { minutes: Math.max(0, Math.round(Math.max(...done))), from: 'clock' };
    const began = ms(clock.startedAt);
    const hour = Number.isFinite(clock.totalMinutes) && clock.totalMinutes > 0 ? clock.totalMinutes : 60;
    const live = began === null ? null : (Date.now() - began) / 60000;
    if (live !== null && live >= 0 && live <= hour * 2) return { minutes: Math.round(live), from: 'clock' };
    const marked = F.list(clock.marks).filter((m) => F.isObject(m) && Number.isFinite(m.minute)).map((m) => m.minute);
    if (marked.length) return { minutes: Math.max(0, Math.round(Math.max(...marked))), from: 'clock' };
    /* any other shape: take its start and the latest time written anywhere in it */
    const times = [];
    (function walk(v) {
      if (typeof v === 'string') { if (/^\d{4}-\d{2}-\d{2}T/.test(v) && ms(v) !== null) times.push(ms(v)); }
      else if (Array.isArray(v)) v.forEach(walk);
      else if (F.isObject(v)) Object.values(v).forEach(walk);
    })(clock);
    const start = ms(clock.startedAt) ?? ms(clock.start) ?? ms(clock.started) ?? (times.length ? Math.min(...times) : null);
    const end = times.length ? Math.max(...times) : null;
    if (start !== null && end !== null && end > start) return { minutes: Math.round((end - start) / 60000), from: 'clock' };
  }
  const start = ms(input.startedAt);
  const ends = F.REVIEWERS.map((r) => ms(merged.reviewers[r].finishedAt)).filter((t) => t !== null);
  if (start !== null && ends.length && Math.max(...ends) >= start) return { minutes: Math.round((Math.max(...ends) - start) / 60000), from: 'reviewers' };
  return null;
}

/* ---------- the data the page reads ---------- */

const flags = merged.flags.map((f) => {
  carryShot(f.shot);
  if (f.standard) carryShot(f.standard.shot);
  f.connected.forEach((c) => carryShot(c.shot));
  /* a folded flag's own picture and standard stay reachable from the card that holds it */
  f.also.forEach((a) => { carryShot(a.shot); if (a.standard) carryShot(a.standard.shot); });
  if (f.shotOwn) carryShot(f.shotOwn);
  return Object.assign({}, f, {
    moduleName: moduleName(f.module),
    screenName: nodeName(f.screen),
    personaLabel: personaLabel(f.persona),
    standard: f.standard && Object.assign({}, f.standard, { moduleName: moduleName(f.standard.module), screenName: nodeName(f.standard.screen) }),
    connected: f.connected.map((c) => Object.assign({}, c, { moduleName: moduleName(c.module), screenName: nodeName(c.screen) })),
    also: f.also.map((a) => Object.assign({}, a, {
      moduleName: moduleName(a.module), screenName: nodeName(a.screen),
      standard: a.standard && Object.assign({}, a.standard, { moduleName: moduleName(a.standard.module), screenName: nodeName(a.standard.screen) }),
    })),
  });
});
const newParts = merged.newParts.map((p) => {
  carryShot(p.shot);
  return Object.assign({}, p, { seenInNames: p.seenIn.map(nodeName) });
});

const startedAt = F.isText(input.startedAt) && Number.isFinite(Date.parse(input.startedAt)) ? input.startedAt : null;
const finishedAt = F.REVIEWERS.map((r) => merged.reviewers[r].finishedAt).filter(Boolean).sort().pop() || null;

const data = {
  runId: run.runId,
  feature: F.isText(input.feature) ? input.feature.trim() : sentence(run.runId),
  context: F.isText(input.context) ? input.context.trim() : '',
  requestedBy: F.isText(input.requestedBy) ? input.requestedBy.trim() : '',
  date: startedAt || finishedAt,
  modules: F.list(input.modules).filter(F.isText).map(moduleName),
  minutes: minutesTaken(),
  reviewers: merged.reviewers,
  unfinished: merged.unfinished,
  notes: merged.notes,
  flags,
  newParts,
  mapUpdates: merged.mapUpdates,
  counts: merged.counts,
  shots,
  built: new Date().toISOString(),
  openProblems: checked.problems.length,
};

/* JSON that sits inside a <script>: a "<" is written as \u003c so no text in it can end the script early */
const inScript = (value) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const inHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let html = fs.readFileSync(TEMPLATE, 'utf8');
const slots = [
  [/__TITLE__/, () => inHtml(data.feature + ' design review')],
  [/\/\*__REVIEW_DATA__\*\/[\s\S]*?\/\*__END_REVIEW_DATA__\*\//, () => inScript(data)],
  [/\/\*__REVIEW_PICTURES__\*\/[\s\S]*?\/\*__END_REVIEW_PICTURES__\*\//, () => inScript(pictures)],
];
for (const [slot, fill] of slots) {
  if (!slot.test(html)) F.fail('page: page-template.html has lost one of its slots: ' + slot);
  html = html.replace(slot, fill);
}

const outFile = path.join(run.dir, 'review.html');
const tmp = outFile + '.' + process.pid + '.tmp';
fs.writeFileSync(tmp, html, 'utf8');
fs.renameSync(tmp, outFile);

const bytes = Buffer.byteLength(html, 'utf8');
const notes = [];
if (bytes > PUBLISH_LIMIT) notes.push('The page is ' + (bytes / 1048576).toFixed(1) + ' MB. A published page may be 16 MB at most: take fewer or smaller screenshots before publishing.');
if (checked.problems.length) notes.push('The findings have ' + checked.problems.length + ' open ' + (checked.problems.length === 1 ? 'problem' : 'problems') + '. Run findings.cjs check to see them.');
Object.entries(shots).forEach(([id, s]) => {
  if (!s.ok) notes.push('Screenshot ' + id + ' is not shown: ' + s.why);
  else if (s.stepFailed) notes.push('Screenshot ' + id + ' is shown with a note that it may not be the right moment: a step failed before it was taken (' + s.stepFailed + ').');
});

process.stdout.write(JSON.stringify({
  ok: true,
  run: run.runId,
  file: outFile.replace(/\\/g, '/'),
  bytes,
  flags: data.counts.flags,
  softFlags: data.counts.softFlags,
  unfinished: data.unfinished.length,
  newParts: data.newParts.length,
  pictures: Object.keys(pictures).length,
  pictureBytes,
  minutes: data.minutes,
  openProblems: checked.problems.length,
  notes,
}, null, 2) + '\n');
