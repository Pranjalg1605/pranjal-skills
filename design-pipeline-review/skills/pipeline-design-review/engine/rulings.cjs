#!/usr/bin/env node
'use strict';
/*
 * rulings.cjs — records a designer's rulings for one run in the pack's logs.
 *
 *   node rulings.cjs --pack <PACK> --run <runId> apply [--file <rulings.json>]
 *   node rulings.cjs --pack <PACK> questions
 *   node rulings.cjs --pack <PACK> history [--module m[,m2]] [--json]
 *   node rulings.cjs --pack <PACK> --run <runId> answer --flag <flagId> --answer "<the developer's answer>" [--by <name>]
 *
 * history     every ruling the decision log holds, newest first, as short text, one line each:
 *               date | run | flag | ruling | module | the flag's title | the reason given
 *             An "ask a developer" line also says whether it is still waiting, or the answer. With --module only
 *             those modules' rulings. A reviewer reads this before judging, so that a gap already ruled on is
 *             recognised: "fix" still there is flagged again and says so; the others are not raised again.
 *             Lines of another kind (a note on how the review itself is run) are listed last, under "Other lines".
 * questions   lists every "ask a developer" ruling in the decision log: the ones still waiting for an answer and the
 *             ones answered. A reviewer reads this so a question is never asked twice.
 * answer      records a developer's answer to one of them as a line in the decision log:
 *               { date, kind: "answer", run, flagId, module, title, answer, by }
 *             Recording the same answer twice changes nothing. A different answer is added as a new line; the
 *             newest answer is the one that counts.
 *
 * Without --file it reads reviews/<runId>/rulings.json. With --file (the file downloaded or copied from the
 * review page) it reads that, and keeps a copy in the run folder.
 *
 * What each ruling does:
 *   fix            one line in decision-log.jsonl
 *   ask-developer  one line in decision-log.jsonl
 *   exception      the line, and an entry in exceptions.json so the same flag is not raised again
 *   new-standard   the line, and (consistency flags only):
 *                    - the new behaviour joins approved-patterns.json with status "new-standard". Its wording is
 *                      the ruling's own sentence ("behaviour") when the designer wrote one. Otherwise it is the
 *                      flag's title: the one line a flag has that says what this design does. (The detail
 *                      describes the difference, old way included, so it would read wrongly as a standard.)
 *                      Its example is the reviewed design itself, and says so in "in": the file and line are
 *                      that run's "ours", not the product as the pack recorded it.
 *                    - the pattern it replaces is marked "outdated"
 *                    - standards.json gains the ruling
 *                    - catch-up.json gains every OTHER module whose examples use the outdated pattern,
 *                      with its designer from module-register.json (null when the register does not say)
 * For every run, the new parts the reviewers found join parts-to-build.json (never twice under one name).
 *
 * Safe to run twice: a run + flag is logged once, and every list is added to only when the entry is not
 * already there. A missing log file is created in its empty shape. Nothing outside the pack is written.
 */
const fs = require('fs');
const path = require('path');
const F = require(path.join(__dirname, 'findings.cjs'));

/* the empty shape of each file this script may have to create (the same shapes as templates/pack) */
const EMPTY = {
  'standards.json': { key: 'standards' },
  'exceptions.json': { key: 'exceptions' },
  'parts-to-build.json': { key: 'parts' },
  'catch-up.json': { key: 'items' },
  'approved-patterns.json': { key: 'patterns' },
};
const LOG = 'decision-log.jsonl';

const args = F.parseArgs(process.argv.slice(2));

/* ---------- history: what was ruled before ---------- */
if (args._[0] === 'history') {
  if (!F.isText(args.pack)) F.fail('usage: node rulings.cjs --pack <pack folder> history [--module m[,m2]] [--json]');
  const packDir = path.resolve(args.pack);
  if (!fs.existsSync(packDir)) F.fail('rulings: the pack folder was not found: ' + packDir);
  const file = path.join(packDir, LOG);
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const only = F.isText(args.module) ? args.module.split(',').map((m) => m.trim()).filter(Boolean) : null;
  const rulings = [], others = [], answers = new Map();
  let unreadable = 0;
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    let e = null;
    try { e = JSON.parse(line); } catch (err) { unreadable++; return; }
    if (!F.isObject(e)) { unreadable++; return; }
    if (e.kind === 'answer') { answers.set(e.run + '\n' + e.flagId, e); return; }
    if (F.RULINGS.includes(e.ruling)) rulings.push(Object.assign({ line: i + 1 }, e));
    else others.push(Object.assign({ line: i + 1 }, e));
  });
  const wanted = rulings.filter((e) => !only || only.includes(e.module)).reverse();
  const rows = wanted.map((e) => {
    const a = e.ruling === 'ask-developer' ? answers.get(e.run + '\n' + e.flagId) : null;
    return { date: e.date || null, run: e.run || null, flagId: e.flagId || null, ruling: e.ruling, module: e.module || null, title: e.title || '', reason: e.reason || '', by: e.by || '',
      answer: e.ruling === 'ask-developer' ? (a ? (a.answer || '') : null) : undefined, answeredBy: a ? (a.by || '') : undefined };
  });
  if (args.json) {
    process.stdout.write(JSON.stringify({ ok: true, modules: only, rulings: rows, others: only ? [] : others, unreadableLines: unreadable }, null, 2) + '\n');
    process.exit(0);
  }
  const one = (v) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  const out = [];
  const count = (r) => rows.filter((x) => x.ruling === r).length;
  out.push('Rulings in the decision log' + (only ? ' for ' + only.join(', ') : '') + ': ' + rows.length
    + ' (fix ' + count('fix') + ', exception ' + count('exception') + ', new standard ' + count('new-standard') + ', ask a developer ' + count('ask-developer') + '). Newest first.');
  if (!fs.existsSync(file)) out.push('The pack has no decision log yet: nothing was ruled before.');
  else if (!rows.length) out.push(only ? 'Nothing was ruled for ' + (only.length === 1 ? 'this module' : 'these modules') + ' before.' : 'Nothing was ruled before.');
  if (rows.length) {
    out.push('date | run | flag | ruling | module | title | reason');
    rows.forEach((r) => {
      let line = [one(r.date), one(r.run), one(r.flagId), r.ruling, one(r.module) || '(no module)', one(r.title), one(r.reason)].join(' | ');
      if (r.ruling === 'ask-developer') line += r.answer === null ? ' | STILL WAITING for an answer' : ' | ANSWERED: ' + one(r.answer);
      out.push(line);
    });
    out.push('How to read a ruling: fix = the designer agreed it is a gap; if it is still there, flag it again and say it was ruled "fix" on that date.'
      + ' exception = allowed here, for the check it was raised under; do not raise it again. new-standard = this is now the standard.'
      + ' ask-developer = waiting or answered; never ask again about what that flag named.');
  }
  if (!only && others.length) {
    out.push('Other lines (' + others.length + '):');
    others.forEach((e) => out.push([one(e.date), one(e.kind) || '(no kind)', one(e.text || e.note || e.reason || e.title)].join(' | ')));
  }
  if (unreadable) out.push('Problem: ' + unreadable + (unreadable === 1 ? ' line' : ' lines') + ' of decision-log.jsonl could not be read and ' + (unreadable === 1 ? 'is' : 'are') + ' not shown.');
  process.stdout.write(out.join('\n') + '\n');
  process.exit(0);
}

/* ---------- questions for a developer, and their answers ---------- */
if (args._[0] === 'questions' || args._[0] === 'answer') {
  if (!F.isText(args.pack)) F.fail('usage: node rulings.cjs --pack <pack folder> questions   |   --run <runId> answer --flag <flagId> --answer "<text>" [--by <name>]');
  const packDir = path.resolve(args.pack);
  if (!fs.existsSync(packDir)) F.fail('rulings: the pack folder was not found: ' + packDir);
  const file = path.join(packDir, LOG);
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const asked = new Map();   // run + flag → the ruling line
  const answers = new Map(); // run + flag → the newest answer line
  text.split(/\r?\n/).forEach((line) => {
    if (!line.trim()) return;
    let e = null;
    try { e = JSON.parse(line); } catch (err) { return; }
    if (!F.isObject(e) || e.run === undefined || e.flagId === undefined) return;
    const key = e.run + '\n' + e.flagId;
    if (e.kind === 'answer') answers.set(key, e);
    else if (e.ruling === 'ask-developer') asked.set(key, e);
  });
  if (args._[0] === 'questions') {
    const waiting = [], answered = [];
    asked.forEach((q, key) => {
      const a = answers.get(key);
      const base = { run: q.run, flagId: q.flagId, module: q.module || null, title: q.title || '', question: q.reason || '', askedOn: q.date || null, askedBy: q.by || '' };
      if (a) answered.push(Object.assign(base, { answer: a.answer || '', answeredOn: a.date || null, answeredBy: a.by || '' }));
      else waiting.push(base);
    });
    process.stdout.write(JSON.stringify({ ok: true, waiting, answered }, null, 2) + '\n');
    process.exit(0);
  }
  if (!F.isText(args.run) || !F.isText(args.flag) || !F.isText(args.answer) || !args.answer.trim()) F.fail('usage: node rulings.cjs --pack <pack folder> --run <runId> answer --flag <flagId> --answer "<text>" [--by <name>]');
  const key = args.run + '\n' + args.flag;
  const q = asked.get(key);
  if (!q) F.fail('rulings: the decision log has no "ask a developer" ruling for flag ' + args.flag + ' of run ' + args.run + '. Apply the rulings first, or check the ids.');
  const answer = args.answer.trim();
  const had = answers.get(key);
  if (had && String(had.answer || '').trim() === answer) {
    process.stdout.write(JSON.stringify({ ok: true, nothingChanged: true, flagId: args.flag, answer }, null, 2) + '\n');
    process.exit(0);
  }
  const d = new Date();
  const entry = { date: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), kind: 'answer', run: args.run, flagId: args.flag, module: q.module || null, title: q.title || '', answer, by: F.isText(args.by) ? args.by.trim() : '' };
  fs.writeFileSync(file, text + (text && !text.endsWith('\n') ? '\n' : '') + JSON.stringify(entry) + '\n');
  process.stdout.write(JSON.stringify({ ok: true, nothingChanged: false, recorded: entry, replacedAnEarlierAnswer: !!had }, null, 2) + '\n');
  process.exit(0);
}

if (!F.isText(args.pack) || !F.isText(args.run) || args._[0] !== 'apply') F.fail('usage: node rulings.cjs --pack <pack folder> --run <runId> apply [--file <rulings.json>]');
if (!fs.existsSync(path.resolve(args.pack))) F.fail('rulings: the pack folder was not found: ' + path.resolve(args.pack));
const run = F.loadRun(args.pack, args.run);
if (!run.exists) F.fail('rulings: this run has no folder: ' + run.dir);

const posix = (p) => String(p).replace(/\\/g, '/');
const localDate = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = localDate(new Date());
const dateOf = (v) => (F.isText(v) && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

/* ---------- the rulings file ---------- */

const runRulingsFile = path.join(run.dir, 'rulings.json');
const givenFile = F.isText(args.file) ? path.resolve(args.file) : runRulingsFile;
const given = F.readJson(givenFile);
if (!given.exists) F.fail('rulings: no rulings file at ' + posix(givenFile));
if (given.error) F.fail('rulings: ' + posix(givenFile) + ' cannot be read: ' + given.error);
if (!F.isObject(given.json) || !Array.isArray(given.json.rulings)) F.fail('rulings: the file needs the shape { "runId", "rulings": [ ... ] }');
if (given.json.runId !== undefined && given.json.runId !== run.runId) F.fail('rulings: these rulings belong to run "' + given.json.runId + '", not "' + run.runId + '"');

/* ---------- the pack's files: read once, written only when they changed ---------- */

const store = {};
const created = [];
function open(name) {
  if (store[name]) return store[name];
  const file = path.join(run.pack, name);
  const read = F.readJson(file);
  if (read.error) F.fail('rulings: ' + name + ' cannot be read (' + read.error + '). Nothing was changed.');
  const key = EMPTY[name].key;
  let json = read.json;
  if (!read.exists) { json = { [key]: [] }; created.push(name); }
  if (!F.isObject(json)) F.fail('rulings: ' + name + ' must hold one object. Nothing was changed.');
  if (json[key] === undefined) json[key] = [];
  if (!Array.isArray(json[key])) F.fail('rulings: "' + key + '" in ' + name + ' must be a list. Nothing was changed.');
  store[name] = { file, json, list: json[key], before: read.exists ? JSON.stringify(json) : null };
  return store[name];
}
function writeWhole(file, text) {
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, file);
}
/* the next id in a list: E-001, E-002 ... one more than the highest already used */
function nextId(list, prefix) {
  let max = 0;
  list.forEach((x) => { const m = F.isObject(x) && typeof x.id === 'string' && x.id.startsWith(prefix) ? /(\d+)$/.exec(x.id) : null; if (m) max = Math.max(max, Number(m[1])); });
  return prefix + String(max + 1).padStart(3, '0');
}

/* ---------- what is already recorded ---------- */

const logFile = path.join(run.pack, LOG);
const logExists = fs.existsSync(logFile);
const logText = logExists ? fs.readFileSync(logFile, 'utf8') : '';
const logged = new Map(); // run + flag → the line already in the log
logText.split(/\r?\n/).forEach((line) => {
  if (!line.trim()) return;
  try {
    const entry = JSON.parse(line);
    if (F.isObject(entry) && entry.run !== undefined && entry.flagId !== undefined) logged.set(entry.run + '\n' + entry.flagId, entry);
  } catch (e) { /* a line someone wrote by hand: left alone */ }
});

const merged = F.merge(run);
const flagById = new Map(merged.flags.map((f) => [f.id, f]));
const input = F.isObject(run.input.json) ? run.input.json : {};
const designerOf = {};
if (run.register.json) {
  F.list(run.register.json.modules).forEach((m) => { if (F.isObject(m) && F.isText(m.id)) designerOf[m.id] = F.isText(m.designer) ? m.designer : null; });
}

/* the route of a screen, from the module's own map file, for the example a new standard carries */
function routeOf(screen) {
  if (!F.isText(screen)) return null;
  const mod = F.readJson(path.join(run.pack, 'product-map', 'modules', screen.split('/')[0] + '.json')).json;
  const node = mod && F.list(mod.nodes).find((n) => F.isObject(n) && n.id === screen);
  return node && F.isText(node.route) ? node.route : null;
}
const slug = (text) => {
  const words = String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  let out = '';
  for (const word of words) { if (out && (out + '-' + word).length > 40) break; out = out ? out + '-' + word : word.slice(0, 40); }
  return out;
};
function newPatternId(patterns, old, title) {
  const taken = new Set(patterns.map((p) => p && p.id));
  if (old) {
    const base = old.id.replace(/-v\d+$/, '');
    for (let v = 2; ; v++) if (!taken.has(base + '-v' + v)) return base + '-v' + v;
  }
  const base = 'P-' + (slug(title) || 'new-standard');
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(base + '-' + n)) return base + '-' + n;
}

/* ---------- apply ---------- */

const applied = [];   // rulings recorded now
const already = [];   // rulings recorded by an earlier run of this script
const changed = [];   // a flag whose recorded ruling differs from the one given now: left as recorded
const skipped = [];   // rulings that cannot be recorded, each with the reason
const notes = [];
const added = { logLines: 0, exceptions: 0, standards: 0, patterns: 0, outdated: [], catchUp: 0, parts: 0, partsSeenIn: 0 };
const newLogLines = [];
const seenNow = new Set();
const recordedAs = new Map(); // flag → the name, date and reason that went into the log

for (const r of given.json.rulings) {
  const flagId = F.isObject(r) && F.isText(r.flagId) ? r.flagId : null;
  if (!flagId) { skipped.push({ flagId: null, why: 'A ruling without a flag id.' }); continue; }
  if (seenNow.has(flagId)) { skipped.push({ flagId, why: 'This flag is ruled twice in the file. The first one was used.' }); continue; }
  seenNow.add(flagId);
  const flag = flagById.get(flagId);
  if (!flag) { skipped.push({ flagId, why: 'No flag with this id in the run\'s findings.' }); continue; }
  if (!F.RULINGS.includes(r.ruling)) { skipped.push({ flagId, why: 'The ruling must be one of: ' + F.RULINGS.join(', ') + '.' }); continue; }
  const reason = F.isText(r.reason) ? r.reason.trim() : '';
  if ((r.ruling === 'exception' || r.ruling === 'new-standard') && !reason) { skipped.push({ flagId, why: 'This ruling needs a reason.' }); continue; }
  if (r.ruling === 'new-standard' && flag.check !== 'consistency') { skipped.push({ flagId, why: 'Only a consistency flag can become the new standard. This one is a ' + flag.check + ' flag.' }); continue; }

  const by = F.isText(r.by) ? r.by.trim() : F.isText(input.requestedBy) ? input.requestedBy.trim() : '';
  const date = dateOf(r.date) || today;
  const fromFlag = run.runId + '/' + flag.id;
  const did = [];
  recordedAs.set(flagId, { flagId, ruling: r.ruling, reason, by, date });

  const before = logged.get(run.runId + '\n' + flag.id);
  if (before && (before.ruling !== r.ruling || String(before.reason || '') !== reason)) {
    changed.push({
      flagId, recorded: { ruling: before.ruling, reason: before.reason || '', date: before.date || null }, given: { ruling: r.ruling, reason },
      note: 'Left as first recorded. The log is never rewritten: to overturn a ruling, a person edits the pack and adds a line saying why.',
    });
    continue;
  }

  if (r.ruling === 'exception') {
    const ex = open('exceptions.json');
    const same = ex.list.find((e) => F.isObject(e) && e.module === flag.module && (e.screen || null) === (flag.screen || null) && e.check === flag.check && e.match === flag.title);
    if (!same) {
      const id = nextId(ex.list, 'E-');
      ex.list.push({ id, module: flag.module, screen: flag.screen, check: flag.check, match: flag.title, reason, ruledBy: by, date });
      added.exceptions++; did.push('exception ' + id);
    }
  }

  if (r.ruling === 'new-standard') {
    const st = open('standards.json');
    const pt = open('approved-patterns.json');
    const oldId = flag.standard && flag.standard.patternId ? flag.standard.patternId : null;
    const old = oldId ? pt.list.find((p) => F.isObject(p) && p.id === oldId) || null : null;
    if (oldId && !old) notes.push(flag.id + ': the pattern it was compared against (' + oldId + ') is not in approved-patterns.json, so nothing was marked outdated and nothing joined the catch-up list.');
    if (!oldId) notes.push(flag.id + ': the flag names no pattern, so the new standard replaces nothing and nothing joined the catch-up list.');

    let standard = st.list.find((s) => F.isObject(s) && s.fromFlag === fromFlag);
    if (!standard) {
      const sentence = F.isText(r.behaviour) && r.behaviour.trim() ? r.behaviour.trim() : flag.title;
      const patternId = newPatternId(pt.list, old, flag.title);
      pt.list.push({
        id: patternId,
        job: old && F.isText(old.job) ? old.job : flag.title,
        standard: sentence,
        numbers: {},
        keywords: old ? F.list(old.keywords).slice() : [],
        /* The example is the reviewed design itself. It is not in the product as the pack recorded it until that
           design ships, so the example says where it is: its file and line belong to that run's "ours". */
        examples: [{ module: flag.module, screen: flag.screen, route: routeOf(flag.screen), selector: null, source: flag.source,
          in: 'the design reviewed in run ' + run.runId + ' ("ours"); not in the product until that design ships' }],
        rule: ['ruling ' + date + ' (' + fromFlag + '): ' + reason],
        status: 'new-standard',
        since: date,
      });
      standard = { id: nextId(st.list, 'S-'), patternId, replaces: old ? old.id : null, behaviour: sentence, ruledBy: by, confirmedBy: null, date, fromFlag };
      st.list.push(standard);
      added.patterns++; added.standards++; did.push('standard ' + standard.id, 'pattern ' + patternId);
    }
    if (old && old.status !== 'outdated') { old.status = 'outdated'; added.outdated.push(old.id); did.push(old.id + ' marked outdated'); }
    if (old) {
      const cu = open('catch-up.json');
      const screensOf = new Map(); // other module → the screens where it still uses the old way
      F.list(old.examples).forEach((e) => {
        if (!F.isObject(e) || !F.isText(e.module) || e.module === flag.module) return;
        if (!screensOf.has(e.module)) screensOf.set(e.module, []);
        if (F.isText(e.screen) && !screensOf.get(e.module).includes(e.screen)) screensOf.get(e.module).push(e.screen);
      });
      for (const [module, screens] of screensOf) {
        if (cu.list.find((i) => F.isObject(i) && i.module === module && i.outdatedPattern === old.id && i.newStandard === standard.id)) continue;
        const id = nextId(cu.list, 'C-');
        cu.list.push({
          id, module, designer: designerOf[module] !== undefined ? designerOf[module] : null,
          outdatedPattern: old.id, newStandard: standard.id, since: standard.date,
          note: 'Still does "' + (F.isText(old.job) ? old.job : old.id) + '" the old way' + (screens.length ? ' on ' + screens.join(', ') : '') + '. Update it at the next revamp.',
        });
        added.catchUp++; did.push('catch-up ' + id + ' (' + module + ')');
      }
    }
  }

  if (before) { already.push(flagId); if (did.length) applied.push({ flagId, ruling: r.ruling, did }); continue; }
  newLogLines.push(JSON.stringify({ date, run: run.runId, flagId: flag.id, module: flag.module, title: flag.title, ruling: r.ruling, reason, by }));
  added.logLines++;
  applied.push({ flagId, ruling: r.ruling, did: ['logged'].concat(did) });
}

/* the new parts the reviewers found: on the list once, however many runs see them */
const runDate = dateOf(input.startedAt) || dateOf(merged.reviewers.design.finishedAt) || dateOf(merged.reviewers.data.finishedAt) || today;
const pb = open('parts-to-build.json');
merged.newParts.forEach((p) => {
  const had = pb.list.find((x) => F.isObject(x) && F.isText(x.name) && x.name.trim().toLowerCase() === p.name.toLowerCase());
  if (had) {
    if (!Array.isArray(had.seenIn)) had.seenIn = [];
    p.seenIn.forEach((s) => { if (!had.seenIn.includes(s)) { had.seenIn.push(s); added.partsSeenIn++; } });
    return;
  }
  pb.list.push({ id: nextId(pb.list, 'PB-'), name: p.name, seenIn: p.seenIn.slice(), what: p.what, firstSeen: runDate, run: run.runId });
  added.parts++;
});
/* every log file exists after the first apply, even the ones this run added nothing to */
['standards.json', 'exceptions.json', 'catch-up.json'].forEach(open);

/* ---------- write: the lists first, the log last, so a stop half-way is finished by running again ---------- */

const wrote = [];
for (const [name, s] of Object.entries(store)) {
  const after = JSON.stringify(s.json);
  if (after === s.before) continue;
  writeWhole(s.file, JSON.stringify(s.json, null, 2) + '\n');
  wrote.push(name);
}

/* the run keeps its own copy of the rulings; a flag already kept there stays as it was */
const keptRead = F.readJson(runRulingsFile);
const kept = F.isObject(keptRead.json) && Array.isArray(keptRead.json.rulings) ? keptRead.json : { runId: run.runId, rulings: [] };
const keptBefore = keptRead.exists && !keptRead.error ? JSON.stringify(keptRead.json) : null;
const acceptable = new Set(applied.map((a) => a.flagId).concat(already));
for (const [flagId, r] of recordedAs) {
  if (!acceptable.has(flagId) || kept.rulings.find((k) => F.isObject(k) && k.flagId === flagId)) continue;
  kept.rulings.push(r);
}
kept.runId = run.runId;
if (JSON.stringify(kept) !== keptBefore) { writeWhole(runRulingsFile, JSON.stringify(kept, null, 2) + '\n'); wrote.push('reviews/' + run.runId + '/rulings.json'); }

if (!logExists) { fs.writeFileSync(logFile, '', 'utf8'); created.push(LOG); }
if (newLogLines.length) {
  const gap = logText.length && !logText.endsWith('\n') ? '\n' : '';
  fs.appendFileSync(logFile, gap + newLogLines.join('\n') + '\n', 'utf8');
  wrote.push(LOG);
}

const ok = skipped.length === 0;
process.stdout.write(JSON.stringify({
  ok,
  run: run.runId,
  rulingsFile: posix(givenFile),
  given: given.json.rulings.length,
  applied,
  already,
  changed,
  skipped,
  added,
  created,
  wrote,
  nothingChanged: wrote.length === 0 && created.length === 0,
  notes,
}, null, 2) + '\n');
if (!ok) {
  process.stderr.write('rulings: ' + skipped.length + (skipped.length === 1 ? ' ruling was' : ' rulings were') + ' not recorded. See "skipped".\n');
  process.exitCode = 1;
}
