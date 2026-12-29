#!/usr/bin/env node
'use strict';
/*
 * findings.cjs — reads, checks and merges the two reviewers' findings for one run.
 *
 *   node findings.cjs --pack <PACK> --run <runId> check [--only design|data]
 *       → { ok, run, problems[], warnings[], counts }          exit code 1 when ok is false
 *       --only checks one reviewer's file by itself: the other reviewer's file may be missing or unfinished,
 *       and a missing finishedAt is not mentioned. This is how a reviewer checks its own draft.
 *   node findings.cjs --pack <PACK> --run <runId> finish --reviewer design|data
 *       → checks that reviewer's file by itself and, when it has no problem, writes the time into its finishedAt.
 *         A file with problems is left as it was (exit code 1). The other reviewer, and the page, treat a findings
 *         file as handed in only once it carries finishedAt, so a reviewer writes its file without it, checks it,
 *         and finishes it with this command. Finishing a finished file changes nothing.
 *   node findings.cjs --pack <PACK> --run <runId> merge
 *       → both findings files as one list, in the order the review page shows them
 *
 * A problem is something the findings files get wrong against the contract (a bad check name, an unknown
 * screenshot, a missing title). A warning is something the page can still show but a person should know about
 * (a screenshot that failed to save, a designer the pack does not list).
 *
 * One gap, one card. When both reviewers flag the same gap, one flag is the card and the other is folded into it
 * (under "also"), so the page shows one card and loses nothing either reviewer wrote. Two marks say which:
 *   "sameAs": "<id>"        on a flag: fold THIS flag into that flag of the other reviewer
 *   "covers": ["<id>", ...] on a flag: fold THOSE flags of the other reviewer into this one
 * A reviewer only ever writes its own file, so the one who compares the two files (the design reviewer) uses
 * sameAs when the other reviewer's flag is the card, and covers when its own is.
 *
 * check and merge only read. finish writes one thing: finishedAt in that reviewer's own findings file.
 * page.cjs and rulings.cjs load this file as a module.
 */
const fs = require('fs');
const path = require('path');

const REVIEWERS = ['design', 'data'];
const FILES = { design: 'findings-design.json', data: 'findings-data.json' };
const ID_PREFIX = { design: 'D-', data: 'T-' };
const CHECKS = {
  design: ['consistency', 'states', 'flow', 'persona-fit', 'coverage', 'design-system'],
  data: ['same-data', 'persona-data', 'input-point', 'system-data', 'scale-expiry'],
};
const SEVERITIES = ['flag', 'soft-flag'];
const TAGS = ['No input point', 'Ask developer', 'Missing here', 'Removed there too?', 'Could appear elsewhere', 'Does not match', 'Separate copy',
  'Wrong persona', 'At scale', 'After expiry', 'Outdated behaviour', 'Not fixed yet', 'Already there'];
/* one of these says which kind of same-data flag it is */
const SAME_DATA_TAGS = ['Missing here', 'Removed there too?', 'Could appear elsewhere', 'Does not match', 'Separate copy'];
const SCALE_EXPIRY_TAGS = ['At scale', 'After expiry'];
const STATES = ['first-time', 'power-user', 'empty', 'loading', 'error', 'at-scale', 'expired', 'restricted'];
const STANDARD_KINDS = ['new-standard', 'approved', 'design-ready'];
const RULINGS = ['fix', 'exception', 'new-standard', 'ask-developer'];
const TITLE_LIMIT = 90;

/* ---------- small helpers (kept here so this file needs nothing else) ---------- */

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const eq = a.indexOf('=');
    if (eq > 2) out[a.slice(2, eq)] = a.slice(eq + 1);
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) out[a.slice(2)] = argv[++i];
    else out[a.slice(2)] = true;
  }
  return out;
}

function fail(message) {
  process.stderr.write(String(message) + '\n');
  process.exit(1);
}

/** Reads a JSON file without throwing: { exists, json, error }. */
function readJson(file) {
  if (!fs.existsSync(file)) return { exists: false, json: null, error: null };
  try {
    return { exists: true, json: JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')), error: null };
  } catch (e) {
    return { exists: true, json: null, error: e.message };
  }
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const list = (v) => (Array.isArray(v) ? v : []);

/* ---------- reading a run ---------- */

const RUN_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function loadRun(packPath, runId) {
  /* the id is checked so it can never name a folder outside the pack's reviews */
  if (!RUN_ID.test(String(runId)) || String(runId).includes('..')) {
    fail('A run id uses letters, digits, dot, dash and underscore only; got "' + runId + '"');
  }
  const pack = path.resolve(String(packPath));
  const dir = path.join(pack, 'reviews', String(runId));
  const inRun = (name) => readJson(path.join(dir, name));
  const inPack = (name) => readJson(path.join(pack, name));
  return {
    pack,
    runId: String(runId),
    dir,
    exists: fs.existsSync(dir),
    input: inRun('input.json'),
    clock: inRun('clock.json'),
    shots: inRun('shots.json'),
    findings: { design: inRun(FILES.design), data: inRun(FILES.data) },
    packJson: inPack('pack.json'),
    open: inPack('open.json'),
    register: inPack('module-register.json'),
    patterns: inPack('approved-patterns.json'),
    mapIndex: inPack(path.join('product-map', 'index.json')),
  };
}

/**
 * Looks one screenshot + box up in shots.json.
 * shot:  'none' (no id given) | 'unknown' (id not in shots.json) | 'failed' (an error was recorded and no picture
 *        was saved) | 'no-file' (the picture is not on disk) | 'ok' (there is a picture to show)
 * error: the error text recorded for the shot. It can come with 'ok': a step failed, and the picture was still taken
 *        of the state the screen stopped in, so it may not show the right moment.
 * box:   'none' (no label given) | 'unknown' (label not on that shot) | 'not-found' (found:false) | 'ok'
 */
function lookUpShot(run, shotId, boxLabel) {
  const out = { shot: 'none', box: 'none', entry: null, boxEntry: null, error: null };
  if (shotId === null || shotId === undefined || shotId === '') return out;
  const shots = run.shots.json && isObject(run.shots.json.shots) ? run.shots.json.shots : {};
  const entry = shots[shotId];
  if (!isObject(entry)) { out.shot = 'unknown'; return out; }
  out.entry = entry;
  const onDisk = isText(entry.file) && fs.existsSync(path.join(run.dir, entry.file));
  if (entry.error) out.error = String(entry.error);
  if (onDisk) out.shot = 'ok';
  else if (entry.error) out.shot = 'failed';
  else out.shot = 'no-file';
  if (boxLabel === null || boxLabel === undefined || boxLabel === '') return out;
  const box = list(entry.boxes).find((b) => isObject(b) && String(b.label) === String(boxLabel));
  if (!box) { out.box = 'unknown'; return out; }
  out.boxEntry = box;
  out.box = box.found === false ? 'not-found' : 'ok';
  return out;
}

/* ---------- check ---------- */

function check(run, only) {
  const problems = [];
  const warnings = [];
  const problem = (file, flag, field, text) => problems.push({ file, flag: flag || null, field: field || null, problem: text });
  const warning = (file, flag, field, text) => warnings.push({ file, flag: flag || null, field: field || null, warning: text });

  const packJson = run.packJson.json || {};
  const designers = list(packJson.designers);
  const themes = list(packJson.themes).length ? packJson.themes : ['light', 'dark'];
  const personas = run.open.json && isObject(run.open.json.personas) ? Object.keys(run.open.json.personas) : null;
  const modules = run.register.json ? list(run.register.json.modules).map((m) => m && m.id).filter(Boolean) : null;
  const patternIds = run.patterns.json ? list(run.patterns.json.patterns).map((p) => p && p.id).filter(Boolean) : null;
  /* a screen named on a flag is looked up in the map's index, when the pack has one: a mistyped id still shows on
   * the page, but as raw text where a screen's name should be, so it is a warning and never a problem */
  const mapNodes = run.mapIndex && run.mapIndex.json && isObject(run.mapIndex.json.nodes) ? run.mapIndex.json.nodes : null;
  const screenKnown = (file, flag, field, id) => {
    if (!mapNodes || !isText(id) || Object.prototype.hasOwnProperty.call(mapNodes, id)) return;
    warning(file, flag, field, 'Screen "' + id + '" is not an id in the product map. Write the full id as the map prints it (module/screen/name), or null.');
  };

  if (!run.exists) problem('reviews/' + run.runId, null, null, 'This run has no folder.');
  if (run.shots.error) problem('shots.json', null, null, 'shots.json cannot be read: ' + run.shots.error);
  else if (run.shots.exists && !(run.shots.json && isObject(run.shots.json.shots))) problem('shots.json', null, null, 'shots.json needs a "shots" object, keyed by shot id.');
  if (run.input.error) problem('input.json', null, null, 'input.json cannot be read: ' + run.input.error);
  else if (!run.input.exists) warning('input.json', null, null, 'input.json is missing: the page will not know the feature name or who asked.');

  const seenIds = new Map();
  let shotsNeeded = false;

  const checkShotRef = (file, flagId, field, shotId, boxLabel) => {
    if (shotId === null || shotId === undefined) {
      if (boxLabel !== null && boxLabel !== undefined) problem(file, flagId, field + '.box', 'A box is named but no screenshot is. Give both, or neither.');
      return;
    }
    if (typeof shotId !== 'string') { problem(file, flagId, field + '.shot', 'The screenshot id must be text or null.'); return; }
    shotsNeeded = true;
    const ref = lookUpShot(run, shotId, boxLabel);
    if (ref.shot === 'unknown') { problem(file, flagId, field + '.shot', 'Screenshot "' + shotId + '" is not in shots.json.'); return; }
    if (ref.shot === 'failed') warning(file, flagId, field + '.shot', 'Screenshot "' + shotId + '" failed when it was taken (' + ref.error + '). The page shows a note in its place.');
    if (ref.shot === 'ok' && ref.error) warning(file, flagId, field + '.shot', 'Screenshot "' + shotId + '" was taken after a step failed (' + ref.error + '), so it may not show the right moment. The page shows it with a note.');
    if (ref.shot === 'no-file') warning(file, flagId, field + '.shot', 'The picture for screenshot "' + shotId + '" is not in the run folder. The page shows a note in its place.');
    if (ref.box === 'unknown') problem(file, flagId, field + '.box', 'Box "' + boxLabel + '" is not on screenshot "' + shotId + '".');
    if (ref.box === 'not-found') warning(file, flagId, field + '.box', 'Box "' + boxLabel + '" was not found on screenshot "' + shotId + '". The page shows the whole screenshot with a note.');
  };

  const checkSource = (file, flagId, source) => {
    if (source === undefined || source === null) return;
    if (!Array.isArray(source)) { problem(file, flagId, 'source', 'Source must be a list of { file, line }.'); return; }
    source.forEach((s, i) => {
      if (!isObject(s) || !isText(s.file)) problem(file, flagId, 'source[' + i + ']', 'Each source entry needs a file.');
      else if (s.line !== undefined && s.line !== null && !(Number.isInteger(s.line) && s.line > 0)) problem(file, flagId, 'source[' + i + '].line', 'A source line must be a whole number above zero, or left out.');
      else if (s.side !== undefined && s.side !== null && s.side !== 'ours' && s.side !== 'given') problem(file, flagId, 'source[' + i + '].side', 'A source entry\'s side is "ours" or "given", or left out (which means ours).');
      else if (path.isAbsolute(s.file) || /^[A-Za-z]:[\\/]/.test(s.file)) warning(file, flagId, 'source[' + i + '].file', 'This source path names a place on one computer. Paths are written from the product root.');
    });
  };

  for (const reviewer of REVIEWERS) {
    if (only && reviewer !== only) continue;
    const file = FILES[reviewer];
    const read = run.findings[reviewer];
    if (!read.exists) { problem(file, null, null, 'The ' + reviewer + ' reviewer has handed in nothing: ' + file + ' is missing.'); continue; }
    if (read.error) { problem(file, null, null, file + ' cannot be read: ' + read.error); continue; }
    const doc = read.json;
    if (!isObject(doc)) { problem(file, null, null, file + ' must hold one object.'); continue; }

    if (doc.runId !== run.runId) problem(file, null, 'runId', 'runId is "' + doc.runId + '" but this run is "' + run.runId + '".');
    if (doc.reviewer !== reviewer) problem(file, null, 'reviewer', 'reviewer must be "' + reviewer + '" in ' + file + '.');
    if (!isText(doc.finishedAt)) { if (!only) warning(file, null, 'finishedAt', 'finishedAt is empty: this reviewer has not finished (findings.cjs finish --reviewer ' + reviewer + ' writes it).'); }
    else if (!Number.isFinite(Date.parse(doc.finishedAt))) problem(file, null, 'finishedAt', 'finishedAt is not a date and time.');
    if (doc.notes !== undefined && doc.notes !== null) {
      if (!Array.isArray(doc.notes)) problem(file, null, 'notes', 'notes must be a list of plain sentences, or left out.');
      else doc.notes.forEach((u, i) => { if (!isText(u)) problem(file, null, 'notes[' + i + ']', 'Each note is a plain sentence.'); });
    }
    if (!Array.isArray(doc.unfinished)) problem(file, null, 'unfinished', 'unfinished must be a list (empty when everything was reached).');
    else doc.unfinished.forEach((u, i) => { if (!isText(u)) problem(file, null, 'unfinished[' + i + ']', 'Each unfinished entry is a plain sentence.'); });
    if (!Array.isArray(doc.flags)) { problem(file, null, 'flags', 'flags must be a list.'); }

    list(doc.flags).forEach((f, index) => {
      if (!isObject(f)) { problem(file, null, 'flags[' + index + ']', 'A flag must be an object.'); return; }
      const id = isText(f.id) ? f.id : null;
      const at = id || 'flag ' + (index + 1);

      if (!id) problem(file, at, 'id', 'This flag has no id.');
      else {
        if (!f.id.startsWith(ID_PREFIX[reviewer])) problem(file, at, 'id', 'Ids from the ' + reviewer + ' reviewer start with "' + ID_PREFIX[reviewer] + '".');
        if (seenIds.has(id)) problem(file, at, 'id', 'Id "' + id + '" is used twice (also in ' + seenIds.get(id) + ').');
        else seenIds.set(id, file);
      }

      if (!CHECKS[reviewer].includes(f.check)) {
        const other = reviewer === 'design' ? 'data' : 'design';
        problem(file, at, 'check', CHECKS[other].includes(f.check)
          ? 'Check "' + f.check + '" belongs to the ' + other + ' reviewer.'
          : 'Check "' + f.check + '" is not one of: ' + CHECKS[reviewer].join(', ') + '.');
      }
      if (!SEVERITIES.includes(f.severity)) problem(file, at, 'severity', 'Severity must be "flag" or "soft-flag".');

      if (!isText(f.title)) problem(file, at, 'title', 'The title is missing.');
      else if (f.title.trim().length >= TITLE_LIMIT) problem(file, at, 'title', 'The title is ' + f.title.trim().length + ' characters. Keep it under ' + TITLE_LIMIT + '.');
      if (!isText(f.detail)) problem(file, at, 'detail', 'The detail is missing.');

      if (!isText(f.module)) problem(file, at, 'module', 'The module is missing.');
      else if (modules && !modules.includes(f.module)) warning(file, at, 'module', 'Module "' + f.module + '" is not in the module register.');
      if (f.screen !== null && f.screen !== undefined && !isText(f.screen)) problem(file, at, 'screen', 'The screen must be a screen id or null.');
      else screenKnown(file, at, 'screen', f.screen);
      if (f.designer !== null && f.designer !== undefined) {
        if (!isText(f.designer)) problem(file, at, 'designer', 'The designer must be a name or null.');
        else if (designers.length && !designers.includes(f.designer)) warning(file, at, 'designer', 'Designer "' + f.designer + '" is not listed in pack.json.');
      }

      if (f.tags !== undefined && !Array.isArray(f.tags)) problem(file, at, 'tags', 'Tags must be a list.');
      list(f.tags).forEach((t) => { if (!TAGS.includes(t)) problem(file, at, 'tags', 'Tag "' + t + '" is not one of: ' + TAGS.join(', ') + '.'); });
      const tags = list(f.tags);
      if (f.check === 'input-point' && !tags.includes('No input point')) warning(file, at, 'tags', 'An input-point flag usually carries the tag "No input point".');
      if (f.check === 'system-data' && !tags.includes('Ask developer')) warning(file, at, 'tags', 'A system-data flag usually carries the tag "Ask developer".');
      if (f.check === 'same-data' && tags.filter((t) => SAME_DATA_TAGS.includes(t)).length !== 1) warning(file, at, 'tags', 'A same-data flag carries exactly one of: ' + SAME_DATA_TAGS.join(', ') + '.');
      if (f.check === 'persona-data' && !tags.includes('Wrong persona')) warning(file, at, 'tags', 'A persona-data flag usually carries the tag "Wrong persona".');
      if (f.check === 'scale-expiry' && tags.filter((t) => SCALE_EXPIRY_TAGS.includes(t)).length !== 1) warning(file, at, 'tags', 'A scale-expiry flag carries exactly one of: ' + SCALE_EXPIRY_TAGS.join(', ') + '.');

      if (f.persona !== null && f.persona !== undefined) {
        if (!isText(f.persona)) problem(file, at, 'persona', 'The persona must be a persona key or null.');
        else if (personas && !personas.includes(f.persona)) warning(file, at, 'persona', 'Persona "' + f.persona + '" is not in open.json.');
      }
      if (f.state !== null && f.state !== undefined && !STATES.includes(f.state)) problem(file, at, 'state', 'State "' + f.state + '" is not one of: ' + STATES.join(', ') + '.');
      if (f.theme !== null && f.theme !== undefined && !themes.includes(f.theme)) problem(file, at, 'theme', 'Theme "' + f.theme + '" is not one of: ' + themes.join(', ') + '.');

      checkShotRef(file, at, 'flag', f.shot, f.box);
      checkSource(file, at, f.source);

      if (f.sameAs !== undefined && f.sameAs !== null) {
        const other = reviewer === 'design' ? 'data' : 'design';
        const otherDoc = isObject(run.findings[other].json) ? run.findings[other].json : null;
        if (!isText(f.sameAs)) problem(file, at, 'sameAs', 'sameAs is the id of a flag of the ' + other + ' reviewer, or left out.');
        else if (!f.sameAs.startsWith(ID_PREFIX[other])) problem(file, at, 'sameAs', 'sameAs names a flag of the OTHER reviewer (an id starting with "' + ID_PREFIX[other] + '"); got "' + f.sameAs + '".');
        else if (otherDoc) {
          const target = list(otherDoc.flags).find((x) => isObject(x) && x.id === f.sameAs);
          if (!target) problem(file, at, 'sameAs', 'sameAs names "' + f.sameAs + '", which is not a flag in ' + FILES[other] + '.');
          else if (isText(target.sameAs)) problem(file, at, 'sameAs', '"' + f.sameAs + '" is itself marked the same as "' + target.sameAs + '". Only one of two flags points at the other.');
        } else if (!only) problem(file, at, 'sameAs', 'sameAs names "' + f.sameAs + '", but ' + FILES[other] + ' is not there to hold it.');
      }
      if (f.covers !== undefined && f.covers !== null) {
        const other = reviewer === 'design' ? 'data' : 'design';
        const otherDoc = isObject(run.findings[other].json) ? run.findings[other].json : null;
        if (!Array.isArray(f.covers) || !f.covers.every(isText)) problem(file, at, 'covers', 'covers is a list of ids of flags of the ' + other + ' reviewer, or left out.');
        else {
          if (isText(f.sameAs) && f.covers.length) problem(file, at, 'covers', 'A flag is either folded into another (sameAs) or holds others (covers), never both.');
          f.covers.forEach((cid) => {
            if (!cid.startsWith(ID_PREFIX[other])) { problem(file, at, 'covers', 'covers names flags of the OTHER reviewer (ids starting with "' + ID_PREFIX[other] + '"); got "' + cid + '".'); return; }
            if (!otherDoc) { if (!only) problem(file, at, 'covers', 'covers names "' + cid + '", but ' + FILES[other] + ' is not there.'); return; }
            const target = list(otherDoc.flags).find((x) => isObject(x) && x.id === cid);
            if (!target) problem(file, at, 'covers', 'covers names "' + cid + '", which is not a flag in ' + FILES[other] + '.');
            else if (isText(target.sameAs) || list(target.covers).length) problem(file, at, 'covers', '"' + cid + '" is itself folded into or holding another flag. Only one of two flags points at the other.');
            const twice = list(doc.flags).filter((x) => isObject(x) && Array.isArray(x.covers) && x.covers.includes(cid)).length;
            if (twice > 1 && list(doc.flags).find((x) => isObject(x) && Array.isArray(x.covers) && x.covers.includes(cid)) === f) problem(file, at, 'covers', '"' + cid + '" is covered by ' + twice + ' flags. One gap, one card.');
          });
        }
      }

      if (f.standard !== null && f.standard !== undefined) {
        const s = f.standard;
        if (!isObject(s)) problem(file, at, 'standard', 'The standard must be an object or null.');
        else {
          screenKnown(file, at, 'standard.screen', s.screen);
          if (!STANDARD_KINDS.includes(s.kind)) problem(file, at, 'standard.kind', 'The standard\'s kind must be one of: ' + STANDARD_KINDS.join(', ') + '.');
          if (s.kind === 'design-ready' && f.severity !== 'soft-flag') problem(file, at, 'severity', 'The standard is a design-ready module, so this must be a soft flag.');
          if (!isText(s.text)) problem(file, at, 'standard.text', 'Say in a sentence what the standard does.');
          if (s.patternId !== null && s.patternId !== undefined) {
            if (!isText(s.patternId)) problem(file, at, 'standard.patternId', 'The pattern id must be text or null.');
            else if (patternIds && !patternIds.includes(s.patternId)) warning(file, at, 'standard.patternId', 'Pattern "' + s.patternId + '" is not in approved-patterns.json.');
          }
          checkShotRef(file, at, 'standard', s.shot, s.box);
        }
      } else if (f.check === 'consistency') {
        problem(file, at, 'standard', 'A consistency flag must name the standard it is compared against.');
      }
      if (f.severity === 'soft-flag' && isObject(f.standard) && f.standard.kind !== 'design-ready') {
        warning(file, at, 'severity', 'A soft flag means two unapproved ways of doing one job, but the standard here is "' + f.standard.kind + '".');
      }

      if (f.connected !== undefined && f.connected !== null && !Array.isArray(f.connected)) problem(file, at, 'connected', 'Connected must be a list.');
      list(f.connected).forEach((c, i) => {
        if (!isObject(c) || !isText(c.module)) { problem(file, at, 'connected[' + i + ']', 'Each connected entry needs a module.'); return; }
        checkShotRef(file, at, 'connected[' + i + ']', c.shot, c.box);
        screenKnown(file, at, 'connected[' + i + '].screen', c.screen);
      });
    });

    if (doc.newParts !== undefined && !Array.isArray(doc.newParts)) problem(file, null, 'newParts', 'newParts must be a list.');
    const partNames = new Set();
    list(doc.newParts).forEach((p, i) => {
      const at = 'newParts[' + i + ']';
      if (!isObject(p)) { problem(file, null, at, 'A new part must be an object.'); return; }
      if (!isText(p.name)) problem(file, null, at + '.name', 'A new part needs a name.');
      else if (partNames.has(p.name.trim().toLowerCase())) warning(file, null, at + '.name', 'New part "' + p.name + '" is listed twice.');
      else partNames.add(p.name.trim().toLowerCase());
      if (!isText(p.what)) problem(file, null, at + '.what', 'Say in a sentence what the part is.');
      if (p.seenIn !== undefined && !Array.isArray(p.seenIn)) problem(file, null, at + '.seenIn', 'seenIn must be a list of screen ids.');
      checkShotRef(file, null, at, p.shot, null);
    });

    if (doc.mapUpdates !== undefined && !Array.isArray(doc.mapUpdates)) problem(file, null, 'mapUpdates', 'mapUpdates must be a list.');
    list(doc.mapUpdates).forEach((m, i) => { if (!isText(m)) problem(file, null, 'mapUpdates[' + i + ']', 'Each map update is a plain sentence.'); });
  }

  if (shotsNeeded && !run.shots.exists) problem('shots.json', null, null, 'Flags name screenshots but shots.json is missing.');

  const out = { ok: problems.length === 0, run: run.runId, problems, warnings, counts: merge(run).counts };
  if (only) out.only = only;
  out.say = REVIEWERS.filter((r) => !only || r === only).map((r) => {
    const n = out.counts.written[r];
    const gone = out.counts.folded[r];
    return 'The ' + r + ' reviewer wrote ' + n + (n === 1 ? ' flag' : ' flags') + (gone.length
      ? '; ' + gone.length + (gone.length === 1 ? ' is' : ' are') + ' shown inside the other reviewer\'s card (' + gone.join(', ') + '), so ' + (n - gone.length) + ' are cards of their own'
      : '; none is folded into another card') + '.';
  });
  return out;
}

/* ---------- finish ---------- */

/** Stamps finishedAt into one reviewer's findings file, once that file has no problem. The only write in this file. */
function finish(run, reviewer) {
  const result = check(run, reviewer);
  if (!result.ok) return { finished: false, reviewer, file: FILES[reviewer], problems: result.problems, warnings: result.warnings };
  const doc = run.findings[reviewer].json;
  if (isText(doc.finishedAt)) return { finished: true, nothingChanged: true, reviewer, file: FILES[reviewer], finishedAt: doc.finishedAt, warnings: result.warnings };
  doc.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(run.dir, FILES[reviewer]), JSON.stringify(doc, null, 2) + '\n');
  return { finished: true, reviewer, file: FILES[reviewer], finishedAt: doc.finishedAt, flags: list(doc.flags).length, warnings: result.warnings };
}

/* ---------- merge ---------- */

/** Both findings files as one list in page order. Forgiving on purpose: the page is built even from a half-done run. */
function merge(run) {
  const reviewers = {};
  const flags = [];
  const unfinished = [];
  const notes = [];
  const mapUpdates = [];
  const parts = new Map();
  const seen = new Set();

  for (const reviewer of REVIEWERS) {
    const read = run.findings[reviewer];
    const doc = isObject(read.json) ? read.json : null;
    reviewers[reviewer] = {
      file: FILES[reviewer],
      handedIn: !!doc,
      unreadable: read.exists && !doc ? (read.error || 'not an object') : null,
      finishedAt: doc && isText(doc.finishedAt) ? doc.finishedAt : null,
      unfinished: doc ? list(doc.unfinished).filter(isText) : [],
      flags: 0,
    };
    if (!doc) continue;
    reviewers[reviewer].unfinished.forEach((section) => unfinished.push({ reviewer, section }));
    list(doc.notes).filter(isText).forEach((text) => notes.push({ reviewer, text: text.trim() }));

    list(doc.flags).forEach((f, order) => {
      if (!isObject(f) || !isText(f.id) || seen.has(f.id)) return;
      seen.add(f.id);
      const standard = isObject(f.standard) ? {
        kind: STANDARD_KINDS.includes(f.standard.kind) ? f.standard.kind : null,
        patternId: isText(f.standard.patternId) ? f.standard.patternId : null,
        module: isText(f.standard.module) ? f.standard.module : null,
        screen: isText(f.standard.screen) ? f.standard.screen : null,
        shot: isText(f.standard.shot) ? f.standard.shot : null,
        box: f.standard.box === null || f.standard.box === undefined ? null : String(f.standard.box),
        text: isText(f.standard.text) ? f.standard.text : '',
      } : null;
      flags.push({
        id: f.id,
        reviewer,
        order,
        check: typeof f.check === 'string' ? f.check : '',
        severity: f.severity === 'soft-flag' ? 'soft-flag' : 'flag',
        title: isText(f.title) ? f.title.trim() : '',
        detail: isText(f.detail) ? f.detail.trim() : '',
        module: isText(f.module) ? f.module : null,
        screen: isText(f.screen) ? f.screen : null,
        designer: isText(f.designer) ? f.designer : null,
        tags: list(f.tags).filter(isText),
        persona: isText(f.persona) ? f.persona : null,
        state: isText(f.state) ? f.state : null,
        theme: isText(f.theme) ? f.theme : null,
        shot: isText(f.shot) ? f.shot : null,
        box: f.box === null || f.box === undefined ? null : String(f.box),
        source: list(f.source).filter((s) => isObject(s) && isText(s.file)).map((s) => ({ file: s.file, line: Number.isInteger(s.line) ? s.line : null, side: s.side === 'given' ? 'given' : 'ours' })),
        standard,
        sameAs: isText(f.sameAs) ? f.sameAs : null,
        covers: list(f.covers).filter(isText),
        also: [],
        connected: list(f.connected).filter((c) => isObject(c) && isText(c.module)).map((c) => ({
          module: c.module, screen: isText(c.screen) ? c.screen : null, note: isText(c.note) ? c.note : '',
          shot: isText(c.shot) ? c.shot : null, box: c.box === null || c.box === undefined ? null : String(c.box),
        })),
      });
    });

    list(doc.newParts).forEach((p) => {
      if (!isObject(p) || !isText(p.name)) return;
      const key = p.name.trim().toLowerCase();
      const had = parts.get(key);
      const seenIn = list(p.seenIn).filter(isText);
      if (had) {
        seenIn.forEach((s) => { if (!had.seenIn.includes(s)) had.seenIn.push(s); });
        if (!had.reviewers.includes(reviewer)) had.reviewers.push(reviewer);
        if (!had.shot && isText(p.shot)) had.shot = p.shot;
        return;
      }
      parts.set(key, { name: p.name.trim(), what: isText(p.what) ? p.what.trim() : '', seenIn, shot: isText(p.shot) ? p.shot : null, reviewers: [reviewer] });
    });

    list(doc.mapUpdates).filter(isText).forEach((text) => mapUpdates.push({ reviewer, text: text.trim() }));
  }

  /* One gap, one card: a flag marked the same as a flag of the other reviewer is folded into that flag. A mark that
     points at nothing, or at a flag that is itself folded, is ignored and the flag stays a card of its own. */
  const byId = new Map(flags.map((f) => [f.id, f]));
  const folded = [];
  const foldedBy = { design: [], data: [] };
  const written = { design: flags.filter((f) => f.reviewer === 'design').length, data: flags.filter((f) => f.reviewer === 'data').length };
  const fold = (from, into) => {
    if (!from || !into || from === into || from.reviewer === into.reviewer || folded.includes(from.id) || folded.includes(into.id) || from.also.length) return;
    into.also.push({
      id: from.id, reviewer: from.reviewer, check: from.check, title: from.title, detail: from.detail, tags: from.tags, source: from.source,
      module: from.module, screen: from.screen, shot: from.shot, box: from.box, standard: from.standard, order: from.order,
    });
    /* Nothing a folded flag showed is lost. Its picture stands in when the card has none, or has one with nothing
       marked on it; its standard stands in when the card has none; its connected places join the card's own. */
    if (from.shot && from.box !== null && (!into.shot || into.box === null)) {
      if (into.shot && into.shot !== from.shot) into.shotOwn = into.shot; /* the card's own picture stays reachable */
      into.shot = from.shot; into.box = from.box; into.shotFrom = from.id;
      if (from.screen) { into.screen = from.screen; if (from.module) into.module = from.module; }
    }
    if (from.standard && !into.standard) { into.standard = from.standard; into.standardFrom = from.id; }
    from.connected.forEach((c) => {
      if (!into.connected.some((x) => x.module === c.module && x.screen === c.screen)) into.connected.push(Object.assign({}, c, { from: from.id }));
    });
    folded.push(from.id);
    foldedBy[from.reviewer].push(from.id);
  };
  for (const f of flags) if (f.sameAs && !f.covers.length) fold(f, byId.get(f.sameAs));
  for (const f of flags) if (!f.sameAs) f.covers.forEach((id) => fold(byId.get(id), f));
  for (const id of folded) flags.splice(flags.findIndex((f) => f.id === id), 1);
  /* A card that holds a folded flag stands where the earlier of the two would have stood, in that reviewer's part
     of the page: a reviewer's worst flag stays first even when the card it became belongs to the other reviewer. */
  const place = (f) => [f].concat(f.also).map((x) => [REVIEWERS.indexOf(x.reviewer), x.order]).sort((p, q) => p[0] - q[0] || p[1] - q[1])[0];
  flags.forEach((f) => { delete f.sameAs; delete f.covers; f.place = place(f); f.section = REVIEWERS[f.place[0]]; reviewers[f.section].flags++; });

  /* Page order: what the change caused comes before what was already there; then the design reviewer's flags, then
     the data reviewer's; and inside each, the order the reviewer wrote them in, which is by harm. Nothing is regrouped
     by check: a reviewer's worst flag stays first. `section` says under which reviewer a card is listed, and
     counts.byReviewer counts the cards listed there (counts.written says what each reviewer wrote). */
  const already = (f) => (f.tags.includes('Already there') ? 1 : 0);
  flags.sort((a, b) =>
    already(a) - already(b)
    || a.place[0] - b.place[0]
    || a.place[1] - b.place[1]
    || REVIEWERS.indexOf(a.reviewer) - REVIEWERS.indexOf(b.reviewer)
    || a.order - b.order);
  flags.forEach((f, i) => { f.n = i + 1; f.alreadyThere = already(f) === 1; delete f.order; delete f.place; f.also.forEach((a) => { delete a.order; }); });

  const newParts = [...parts.values()];
  const tally = (key) => flags.reduce((acc, f) => { const k = key(f); acc[k] = (acc[k] || 0) + 1; return acc; }, {});
  const byTag = {};
  flags.forEach((f) => f.tags.forEach((t) => { byTag[t] = (byTag[t] || 0) + 1; }));
  const counts = {
    flags: flags.length,
    softFlags: flags.filter((f) => f.severity === 'soft-flag').length,
    byReviewer: { design: reviewers.design.flags, data: reviewers.data.flags },
    /* who saw each card: one reviewer alone, or both (a card that holds the other reviewer's flag) */
    seenBy: { design: flags.filter((f) => f.reviewer === 'design' && !f.also.length).length, data: flags.filter((f) => f.reviewer === 'data' && !f.also.length).length, both: flags.filter((f) => f.also.length).length },
    byCheck: tally((f) => f.check || '(none)'),
    byTag,
    byDesigner: tally((f) => f.designer || '(not assigned)'),
    withShot: flags.filter((f) => f.shot).length,
    withoutShot: flags.filter((f) => !f.shot).length,
    alreadyThere: flags.filter((f) => f.alreadyThere).length,
    fromThisChange: flags.filter((f) => !f.alreadyThere).length,
    seenByBoth: folded.length,
    written,
    folded: foldedBy,
    unfinished: unfinished.length,
    notes: notes.length,
    newParts: newParts.length,
    mapUpdates: mapUpdates.length,
  };

  return { runId: run.runId, reviewers, flags, unfinished, notes, newParts, mapUpdates, counts };
}

module.exports = {
  REVIEWERS, FILES, ID_PREFIX, CHECKS, SEVERITIES, TAGS, STATES, STANDARD_KINDS, RULINGS,
  parseArgs, fail, readJson, isObject, isText, list, loadRun, lookUpShot, check, merge, finish,
};

/* ---------- command line ---------- */

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  const command = args._[0];
  const usage = 'usage: node findings.cjs --pack <pack folder> --run <runId> check [--only design|data] | finish --reviewer design|data | merge';
  if (!isText(args.pack) || !isText(args.run) || !['check', 'merge', 'finish'].includes(command)) fail(usage);
  if (args.only !== undefined && !REVIEWERS.includes(args.only)) fail('findings: --only takes "design" or "data".');
  if (command === 'finish' && !REVIEWERS.includes(args.reviewer)) fail('findings: finish needs --reviewer design or --reviewer data.');
  if (!fs.existsSync(path.resolve(args.pack))) fail('findings: the pack folder was not found: ' + path.resolve(args.pack));
  const run = loadRun(args.pack, args.run);
  if (!run.exists) fail('findings: this run has no folder: ' + run.dir);

  if (command === 'merge') {
    process.stdout.write(JSON.stringify(merge(run), null, 2) + '\n');
  } else if (command === 'finish') {
    const result = finish(run, args.reviewer);
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (!result.finished) {
      process.stderr.write('findings: not finished. ' + result.problems.length + (result.problems.length === 1 ? ' problem' : ' problems') + ' to fix first.\n');
      process.exitCode = 1;
    }
  } else {
    const result = check(run, args.only);
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (!result.ok) {
      process.stderr.write('findings: ' + result.problems.length + (result.problems.length === 1 ? ' problem' : ' problems') + ' to fix before the page is built.\n');
      process.exitCode = 1;
    }
  }
}
