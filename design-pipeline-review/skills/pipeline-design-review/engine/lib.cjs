'use strict';
/* Shared helpers for every engine script.
 *
 * Nothing in this file knows a product. A product's knowledge lives in its pack (the folder given as --pack);
 * the only place the product's source folder is named is pack.json → source.root.
 *
 * Conventions every script follows:
 *   - `--pack <folder>` is required; results are printed as JSON on stdout; errors go to stderr with exit code 1.
 *   - a script never writes outside the pack (writeJson and friends refuse to).
 *   - sibling scripts are found with __dirname, so the engine folder can be copied anywhere.
 */
const fs = require('fs');
const path = require('path');

/* ── fixed vocabularies (from the contract) ─────────────────────────────────────────────────────────── */
const LINK_TYPES = ['shown-in', 'entered-in', 'exists-for', 'hidden-for', 'expires-after', 'same-as', 'opens', 'uses-part'];
const STATE_IDS = ['first-time', 'power-user', 'empty', 'loading', 'error', 'at-scale', 'expired', 'restricted'];
const NODE_TYPES = ['screen', 'data', 'part'];
const SCREEN_KINDS = ['page', 'drawer', 'dialog', 'tab', 'section', 'menu', 'wizard-step'];
const ORIGINS = ['entered', 'system', 'derived', 'sample-only', 'unknown'];
const MODULE_STATUSES = ['approved', 'design-ready', 'in-process', 'not-stated'];
const PATTERN_STATUSES = ['approved', 'new-standard', 'outdated'];
const RULINGS = ['fix', 'exception', 'new-standard', 'ask-developer'];
const ACTION_KINDS = ['goto', 'click', 'fill', 'press', 'hover', 'wait', 'eval', 'reload', 'scrollTo'];
/* the fixed hour of a review: step name and its minutes, in order */
const CLOCK_STEPS = [['collect', 5], ['reviewers', 30], ['shots', 15], ['page', 5], ['spare', 5]];
const PUBLISH_AT_MINUTE = 55;

/* ── command line ───────────────────────────────────────────────────────────────────────────────────── */
/** `--key value`, `--key=value`, a bare `--flag` (true), and everything else in order as positionals. */
function parseArgs(argv) {
  const out = { _: [] };
  const list = argv || process.argv.slice(2);
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (typeof a !== 'string' || !a.startsWith('--') || a === '--') { out._.push(a); continue; }
    const eq = a.indexOf('=');
    if (eq > 2) { out[a.slice(2, eq)] = a.slice(eq + 1); continue; }
    const key = a.slice(2);
    const next = list[i + 1];
    if (next === undefined || (typeof next === 'string' && next.startsWith('--'))) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

function print(value) { process.stdout.write(JSON.stringify(value, null, 2) + '\n'); }

/** Stop with a plain message on stderr and exit code 1. */
function die(message) {
  process.stderr.write(String(message).replace(/\s+$/, '') + '\n');
  process.exit(1);
}

/** Run a script's main function; anything it throws becomes one line on stderr and exit code 1. */
function run(main) {
  Promise.resolve()
    .then(main)
    .catch((e) => die(e && e.expected ? e.message : (e && e.stack) || String(e)));
}

/** An error that is the user's to fix (bad argument, missing file): shown without a stack. */
function problem(message) { const e = new Error(message); e.expected = true; return e; }

function intArg(value, fallback, name, min) {
  if (value === undefined || value === true) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || Math.floor(n) !== n || n < (min === undefined ? 0 : min)) throw problem(`--${name} must be a whole number of at least ${min === undefined ? 0 : min}; got "${value}"`);
  return n;
}

/* ── paths ──────────────────────────────────────────────────────────────────────────────────────────── */
const toPosix = (p) => String(p).replace(/\\/g, '/');

/** True for a path that stays inside whatever folder it is joined to: relative, forward slashes, no "..". */
function isSafeRelative(p) {
  if (typeof p !== 'string' || !p.trim()) return false;
  if (p.includes('\\')) return false;
  if (p.startsWith('/') || /^[A-Za-z]:/.test(p)) return false;
  return !p.split('/').some((seg) => seg === '..');
}

/** Why a path is not a good relative path, or null when it is. */
function relativePathProblem(p) {
  if (typeof p !== 'string' || !p.trim()) return 'is not a path';
  if (p.includes('\\')) return 'uses backslashes; write it with forward slashes';
  if (p.startsWith('/') || /^[A-Za-z]:/.test(p)) return 'is an absolute path; it must be relative to the product source';
  if (p.split('/').some((seg) => seg === '..')) return 'climbs out of its folder with ".."';
  return null;
}

function isInside(base, target) {
  const rel = path.relative(path.resolve(base), path.resolve(target));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function assertInside(base, target, what) {
  if (!isInside(base, target)) throw problem(`Refusing to ${what || 'write'} outside the pack: ${toPosix(target)}`);
  return target;
}

/** The pack folder from --pack, absolute. The folder must exist. */
function resolvePack(args) {
  const given = args && args.pack;
  if (!given || given === true) throw problem('Missing --pack <the product pack folder>');
  const pack = path.resolve(String(given));
  let stat = null;
  try { stat = fs.statSync(pack); } catch (e) { /* reported below */ }
  if (!stat || !stat.isDirectory()) throw problem(`The pack folder does not exist: ${toPosix(pack)}`);
  return pack;
}

const packFile = (pack, ...parts) => path.join(pack, ...parts);

/** The product's source folder, from pack.json. Returns { root, why }: root is null when it cannot be worked out. */
function resolveRoot(pack) {
  const read = tryReadJson(packFile(pack, 'pack.json'));
  if (!read.exists) return { root: null, why: 'pack.json is not written yet' };
  if (!read.ok) return { root: null, why: 'pack.json does not parse: ' + read.error };
  const root = read.value && read.value.source && read.value.source.root;
  if (typeof root !== 'string' || !root.trim()) return { root: null, why: 'pack.json has no source.root' };
  if (!path.isAbsolute(root)) return { root: null, why: 'pack.json source.root is not an absolute path' };
  if (!fs.existsSync(root)) return { root: null, why: 'the folder named by pack.json source.root does not exist' };
  return { root: path.resolve(root), why: null };
}

const RUN_ID = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;
/** reviews/<runId> inside the pack. The id is checked so it can never name another folder. */
function runDir(pack, runId) {
  if (!runId || runId === true) throw problem('Missing --run <runId>');
  if (!RUN_ID.test(String(runId)) || String(runId).includes('..')) throw problem(`A run id uses letters, digits, dot, dash and underscore only, and starts with a letter, a digit or an underscore; got "${runId}"`);
  return packFile(pack, 'reviews', String(runId));
}

/* ── JSON files ─────────────────────────────────────────────────────────────────────────────────────── */
function readJson(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { throw problem(`Cannot read ${toPosix(file)}: ${e.code || e.message}`); }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  try { return JSON.parse(text); } catch (e) { throw problem(`${toPosix(file)} is not valid JSON: ${e.message}`); }
}

/** { exists, ok, value, error } without throwing. */
function tryReadJson(file) {
  if (!fs.existsSync(file)) return { exists: false, ok: false, value: null, error: null };
  try { return { exists: true, ok: true, value: readJson(file), error: null }; } catch (e) { return { exists: true, ok: false, value: null, error: e.message }; }
}

function sleepSync(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function replaceFile(tmp, file) {
  /* On Windows a rename onto a file that another program holds open fails for a moment; try a few times. */
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return; } catch (e) {
      if (i >= 20 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { try { fs.unlinkSync(tmp); } catch (e2) { /* nothing to clean */ } throw e; }
      sleepSync(25);
    }
  }
}

/** Write a JSON file inside the pack: the folder is made, and the file appears whole or not at all. */
function writeJson(pack, file, value) {
  assertInside(pack, file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8');
  replaceFile(tmp, file);
  return file;
}

function writeBytes(pack, file, bytes) {
  assertInside(pack, file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, bytes);
  replaceFile(tmp, file);
  return file;
}

/** One writer at a time on a file that several scripts may update together (read, change, write under the lock). */
async function withLock(pack, file, work) {
  assertInside(pack, file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const lock = file + '.lock';
  const started = Date.now();
  for (;;) {
    try { fs.closeSync(fs.openSync(lock, 'wx')); break; } catch (e) {
      /* On Windows, a lock file that another run is deleting at this very instant answers EPERM (or EACCES, EBUSY), not EEXIST. */
      const held = e.code === 'EEXIST' || (process.platform === 'win32' && ['EPERM', 'EACCES', 'EBUSY'].includes(e.code));
      if (!held) throw e;
      if (Date.now() - started > 20000) throw problem(`Could not get a turn to write ${toPosix(file)} (another run is holding it)`);
      let age = 0;
      try { age = Date.now() - fs.statSync(lock).mtimeMs; } catch (e2) { await new Promise((r) => setTimeout(r, 5)); continue; }
      if (age > 30000) { try { fs.unlinkSync(lock); } catch (e3) { /* another writer cleared it */ } continue; } // left behind by a run that died
      await new Promise((r) => setTimeout(r, 40));
    }
  }
  try { return await work(); } finally { try { fs.unlinkSync(lock); } catch (e) { /* already gone */ } }
}

const nowIso = () => new Date().toISOString();

/* ── words: how the map is indexed and searched ─────────────────────────────────────────────────────── */
const STOP_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'with']);

/** Lower-cased words of a text, in order. Punctuation and symbols separate words; nothing else is dropped. */
function wordsOf(text) {
  if (text === null || text === undefined) return [];
  const found = String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu);
  return found || [];
}

/** Light plural stemming only: accounts → account, policies → policy, addresses → address. status and access stay. */
function stem(word) {
  const w = String(word);
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (/(sses|xes|ches|shes|zes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('ss') || w.endsWith('us') || w.endsWith('is')) return w;
  if (w.endsWith('s')) return w.slice(0, -1);
  return w;
}

/** The words a node is found by: its name and its keywords (the id's slug is added by the callers that want it). */
function nodeWords(node) {
  const out = [];
  for (const w of wordsOf(node && node.name)) out.push(w);
  for (const k of Array.isArray(node && node.keywords) ? node.keywords : []) for (const w of wordsOf(k)) out.push(w);
  return out;
}

/* ── the map's files ────────────────────────────────────────────────────────────────────────────────── */
/** Every module file of the map: [{ id, file (relative to the pack, forward slashes), abs }], sorted by id. */
function listModuleFiles(pack) {
  const dir = packFile(pack, 'product-map', 'modules');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((n) => n.toLowerCase().endsWith('.json'))
    .sort()
    .map((n) => ({ id: n.slice(0, -5), file: 'product-map/modules/' + n, abs: path.join(dir, n) }));
}

const isPersonaNode = (id) => typeof id === 'string' && /^persona\/[a-z0-9][a-z0-9-]*$/.test(id);
const isStateNode = (id) => typeof id === 'string' && id.startsWith('state/') && STATE_IDS.includes(id.slice(6));
const isGlobalNode = (id) => isPersonaNode(id) || isStateNode(id);
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/* ── actions: the one small language for driving a page ─────────────────────────────────────────────── */
const isText = (v) => typeof v === 'string' && v.length > 0;

/** How an action points at something on the page: 'selector', 'text', 'role', or null when it does not. */
function targetKind(a) {
  if (!a || typeof a !== 'object') return null;
  if (isText(a.selector)) return 'selector';
  if (isText(a.text)) return 'text';
  if (isText(a.role)) return 'role';
  return null;
}

/** What is wrong with one action, or null when it is well formed. */
function actionProblem(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return 'is not an action object';
  if (!ACTION_KINDS.includes(a.do)) return `has an unknown "do": ${JSON.stringify(a.do)} (use one of ${ACTION_KINDS.join(', ')})`;
  const ways = ['selector', 'text', 'role'].filter((k) => a[k] !== undefined);
  const badTarget = () => {
    if (ways.length === 0) return 'needs a "selector", a "text", or a "role" with a "name"';
    if (ways.length > 1) return `names its target ${ways.length} ways (${ways.join(', ')}); use one`;
    if (!isText(a[ways[0]])) return `"${ways[0]}" must be a non-empty text`;
    if (ways[0] === 'role' && a.name !== undefined && !isText(a.name)) return '"name" must be a non-empty text';
    return null;
  };
  switch (a.do) {
    case 'goto': return isText(a.url) ? null : 'goto needs a "url"';
    case 'click': case 'hover': case 'scrollTo': return badTarget();
    case 'fill': return badTarget() || (typeof a.value === 'string' ? null : 'fill needs a "value" (text)');
    case 'press': return isText(a.key) ? null : 'press needs a "key"';
    case 'wait':
      if (a.ms !== undefined) return typeof a.ms === 'number' && a.ms >= 0 ? (ways.length ? 'wait takes "ms" or a target, not both' : null) : 'wait "ms" must be a number';
      return badTarget();
    case 'eval': return isText(a.js) ? null : 'eval needs "js"';
    case 'reload': return null;
    default: return null;
  }
}

/** Problems of a whole action list, each prefixed with its place: "signIn[1]: ...". */
function actionListProblems(list, where) {
  if (!Array.isArray(list)) return [`${where}: must be a list of actions`];
  const out = [];
  list.forEach((a, i) => { const p = actionProblem(a); if (p) out.push(`${where}[${i}]: ${p}`); });
  return out;
}

/** A short plain label for an action, for error texts. */
function describeAction(a) {
  if (!a || typeof a !== 'object') return 'action';
  const t = a.selector !== undefined ? a.selector : a.text !== undefined ? `text "${a.text}"` : a.role !== undefined ? `${a.role}${a.name ? ` "${a.name}"` : ''}` : '';
  switch (a.do) {
    case 'goto': return `goto ${a.url}`;
    case 'press': return `press ${a.key}`;
    case 'wait': return a.ms !== undefined ? `wait ${a.ms} ms` : `wait for ${t}`;
    case 'eval': return 'eval ' + String(a.js).replace(/\s+/g, ' ').slice(0, 60);
    case 'reload': return 'reload';
    default: return `${a.do} ${t}`.trim();
  }
}

module.exports = {
  LINK_TYPES, STATE_IDS, NODE_TYPES, SCREEN_KINDS, ORIGINS, MODULE_STATUSES, PATTERN_STATUSES, RULINGS, ACTION_KINDS,
  CLOCK_STEPS, PUBLISH_AT_MINUTE, STOP_WORDS, KEBAB,
  parseArgs, print, die, run, problem, intArg,
  toPosix, isSafeRelative, relativePathProblem, isInside, assertInside, resolvePack, packFile, resolveRoot, runDir,
  readJson, tryReadJson, writeJson, writeBytes, withLock, sleepSync, nowIso,
  wordsOf, stem, nodeWords, listModuleFiles, isPersonaNode, isStateNode, isGlobalNode,
  targetKind, actionProblem, actionListProblems, describeAction,
};
