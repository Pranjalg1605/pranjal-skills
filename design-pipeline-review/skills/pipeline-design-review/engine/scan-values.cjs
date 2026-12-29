#!/usr/bin/env node
/* scan-values.cjs — the "design system use" scan.
 *
 * Reads a feature's source files and lists every place a value was typed in by hand instead of being taken from the
 * design system: a raw colour, a raw length on a spacing or type property, a private dark rule, a retired part, and
 * parts built inside the feature (candidates for "home-made copy of a library part"; a reviewer decides).
 *
 * What counts is decided by the pack's design-system.json, never by this file.
 *
 *   node scan-values.cjs --pack <PACK> --run <runId> [--side ours|given] [--limit 400] [--lines]
 *   node scan-values.cjs --pack <PACK> --source <folder or file> [--source ...] [--limit 400] [--lines]
 *
 * Which copy is read:
 *   --run   the run's input.json decides. The side ("ours" unless --side given says otherwise) gives the folders to scan
 *           (its "source") and the copy they live in (its "root"; when the side has no root, the product root from
 *           pack.json). This is the form a review uses, so the scan can never read the wrong copy by accident.
 *   --source without --run   folders relative to the product root from pack.json, or absolute.
 *   --source with --run      those folders instead of the side's own, still inside the side's root.
 *
 * Prints JSON: { root, side, files, counts, hits: [{ kind, file, line, text, value }], localParts: [{ name, file, line }], libraryImports: {name: count} }
 * "root" is the copy that was read: check it is the one you meant.
 *
 * With --run on "ours", when the run also has a given design on disk, every hit and every local part carries
 * "fromThisChange": true when its line is one the given design does not have (changes.cjs decides), false when the
 * line is the same on both sides. "countsFromThisChange" gives the totals. So one scan tells what this change added
 * apart from what was already there. When the two sides cannot be compared, the mark is left out and "compared" says why.
 *
 * --limit N keeps the first N hits (400 unless given), and "truncated": true says the limit was reached. "counts" still
 * counts every hit; "countsFromThisChange" counts every hit too, the dropped ones included.
 *
 * --lines prints the same result as short text, made to be read in one go, in place of the JSON (about a fifth of its
 * size). Nothing else changes: the same scan, the same numbers. In this order:
 *   the head     root (the copy that was read) · scanned (the folders, and how many files) · side · compared (with what,
 *                or why not) · then one row a kind:  kind | total | new
 *                ("new" is how many are from this change; the column is left out when nothing was compared)
 *   the hits     under each file's path, one row a hit:  line | kind | value | new
 *                The row ends after the value when the hit was already there, and when nothing was compared. A hit
 *                with no value of its own (a private dark rule) shows the start of its line instead.
 *   local parts  under each file's path, one row a part:  line | name | new
 *   library imports   each library part and how many import lines name it, the most named first
 *   note         only when --limit dropped hits: how many are listed out of how many, and that "new" was counted
 *                among the listed ones
 * Example rows:
 *   src/features/api-keys/KeysTable.jsx
 *      42 | raw-colour | #d0d7e2 | new
 *     153 | raw-length | borderRadius: 8
 */
const fs = require('fs');
const path = require('path');

function args() {
  const out = { source: [] };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--source') out.source.push(a[++i]);
    else if (a[i].startsWith('--')) out[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
  }
  return out;
}
function fail(msg) { process.stderr.write(msg + '\n'); process.exit(1); }
function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function walk(p, exts, out) {
  const st = fs.statSync(p);
  if (st.isFile()) { if (exts.has(path.extname(p))) out.push(p); return; }
  for (const name of fs.readdirSync(p)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    walk(path.join(p, name), exts, out);
  }
}
/* blank out comments, keeping every line break so line numbers stay true */
function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, lead) => lead + ' '.repeat(m.length - lead.length));
}

const opt = args();
if (!opt.pack) fail('scan-values: --pack <folder> is required');
const PACK = path.resolve(opt.pack);
const pack = readJson(path.join(PACK, 'pack.json'));
const ds = readJson(path.join(PACK, 'design-system.json'));
let ROOT = pack.source && pack.source.root ? path.resolve(pack.source.root) : process.cwd();
let SIDE = null;
if (opt.run && opt.run !== true) {
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(String(opt.run)) || String(opt.run).includes('..')) fail('scan-values: --run is not a run id: ' + opt.run);
  SIDE = opt.side === undefined ? 'ours' : opt.side;
  if (SIDE !== 'ours' && SIDE !== 'given') fail('scan-values: --side is "ours" or "given"');
  const inputFile = path.join(PACK, 'reviews', String(opt.run), 'input.json');
  if (!fs.existsSync(inputFile)) fail('scan-values: this run has no input.json: ' + inputFile.replace(/\\/g, '/'));
  const side = readJson(inputFile)[SIDE];
  if (!side || typeof side !== 'object') fail('scan-values: input.json has no "' + SIDE + '" side');
  if (typeof side.root === 'string' && side.root.trim()) ROOT = path.resolve(side.root);
  if (!opt.source.length) opt.source = (Array.isArray(side.source) ? side.source : [side.source]).filter((s) => typeof s === 'string' && s.trim());
  if (!opt.source.length) fail('scan-values: input.json "' + SIDE + '" names no source folder; give --source');
} else if (opt.side !== undefined) {
  fail('scan-values: --side needs --run, because the two sides are described in the run\'s input.json');
}
if (!opt.source.length) fail('scan-values: give --run <runId>, or at least one --source');
if (!fs.existsSync(ROOT)) fail('scan-values: the copy to read does not exist: ' + ROOT.replace(/\\/g, '/'));
const scan = ds.scan || {};
const exts = new Set(scan.extensions || ['.css', '.js', '.jsx', '.ts', '.tsx']);
const neverCount = new Set((scan.neverCount || []).map((f) => f.replace(/\\/g, '/')));
const contentFiles = new Set(scan.contentFiles || []);
const limit = Number(opt.limit || 400);

const files = [];
for (const s of opt.source) {
  const abs = path.isAbsolute(s) ? s : path.join(ROOT, s);
  if (!fs.existsSync(abs)) fail('scan-values: not found: ' + abs);
  walk(abs, exts, files);
}

const rawLen = scan.rawLength || null;
const lenProps = rawLen ? rawLen.properties.map((p) => p.replace(/-([a-z])/g, (_, c) => c.toUpperCase())) : [];
const lenAllowed = new Set(rawLen ? rawLen.allowed : []);
const colourRe = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|\b(?:rgba?|hsla?)\(\s*\d/g;
const darkRes = (scan.privateDarkRules || []).map((r) => new RegExp(r));
const retired = scan.retiredParts || [];
const libraryPackage = ds.library && ds.library.package;

const hits = [];
const localParts = [];
const libraryImports = {};
const counts = { 'raw-colour': 0, 'raw-length': 0, 'private-dark-rule': 0, 'retired-part': 0 };
const seen = new Set();
const every = [];
const add = (kind, file, line, text, value) => {
  const key = [kind, file, line, value].join('|');
  if (seen.has(key)) return;
  seen.add(key);
  counts[kind]++;
  every.push([kind, file, line]); // every hit's place, kept even past the limit, so the counts never run low
  if (hits.length < limit) hits.push({ kind, file, line, text: text.trim().slice(0, 160), value });
};

for (const abs of files) {
  const rel = (abs.startsWith(ROOT) ? path.relative(ROOT, abs) : abs).replace(/\\/g, '/');
  if (neverCount.has(rel)) continue;
  const isContent = contentFiles.has(path.basename(abs));
  const isCss = abs.endsWith('.css');
  const lines = stripComments(fs.readFileSync(abs, 'utf8')).split('\n');
  lines.forEach((text, i) => {
    const line = i + 1;
    if (scan.rawColour && !isContent) {
      let m;
      colourRe.lastIndex = 0;
      while ((m = colourRe.exec(text))) {
        /* an id such as href="#top" or a css id selector is not a colour */
        if (m[0].startsWith('#') && isCss && /^\s*#[\w-]+[\s,{.:>]/.test(text) && !/:/.test(text.slice(0, m.index))) continue;
        add('raw-colour', rel, line, text, m[0].startsWith('#') ? m[0] : m[0].replace(/\(.*/, '()'));
      }
    }
    if (rawLen && !isContent) {
      /* css:  padding: 12px 16px;     jsx style:  padding: "12px 16px"  /  padding: 12 */
      const propList = isCss ? rawLen.properties : lenProps.concat(rawLen.properties);
      for (const prop of propList) {
        const re = isCss
          ? new RegExp('(?:^|[\\s;{])' + prop + '\\s*:\\s*([^;}]+)')
          : new RegExp('\\b' + prop + '\\s*:\\s*(?:"([^"]+)"|\'([^\']+)\'|`([^`]+)`|(\\d+(?:\\.\\d+)?)\\b)');
        const m = re.exec(text);
        if (!m) continue;
        const value = (m[1] || m[2] || m[3] || m[4] || '').trim();
        if (!value || /var\(|calc\(|\$\{/.test(value)) {
          /* a var() beside a raw number still hides a raw number: check the leftovers */
          const left = value.replace(/var\([^)]*\)/g, '').replace(/calc\([^)]*\)/g, '');
          if (!/\d/.test(left)) continue;
        }
        const parts = value.replace(/var\([^)]*\)/g, ' ').split(/[\s,]+/).filter(Boolean);
        const raw = parts.filter((p) => /^-?\d+(?:\.\d+)?(px|rem|em)?$/.test(p) && !lenAllowed.has(p) && !lenAllowed.has(p.replace(/^-/, '')));
        if (raw.length) add('raw-length', rel, line, text, prop + ': ' + raw.join(' '));
      }
    }
    for (const re of darkRes) if (re.test(text)) add('private-dark-rule', rel, line, text, null);
    for (const name of retired) {
      if (new RegExp('<' + name + '\\b|\\b' + name + '\\s*[,}]').test(text) && /import|</.test(text)) add('retired-part', rel, line, text, name);
    }
    if (libraryPackage && text.includes(libraryPackage)) {
      const m = /import\s*\{([^}]+)\}/.exec(text);
      if (m) m[1].split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean).forEach((n) => { libraryImports[n] = (libraryImports[n] || 0) + 1; });
    }
    if (!isCss) {
      const m = /^(?:export\s+(?:default\s+)?)?function\s+([A-Z]\w+)\s*\(|^(?:export\s+)?const\s+([A-Z]\w+)\s*=\s*(?:\(|forwardRef|memo|function)/.exec(text);
      if (m) localParts.push({ name: m[1] || m[2], file: rel, line });
    }
  });
}

/* which of these lines did this change add? (only when reading ours for a run that also has a given design) */
let compared = null;
let countsFromThisChange = null;
if (SIDE === 'ours') {
  try {
    const res = require('./changes.cjs').changes(PACK, String(opt.run));
    if (!res.comparable) compared = 'not compared: ' + (res.why || 'the two sides cannot be compared');
    else {
      const added = new Map(); // file → [[from, to]]
      (res.changed || []).forEach((c) => added.set(String(c.file).replace(/\\/g, '/'), c.oursLines || []));
      const wholeNew = new Set((res.onlyInOurs || []).map((f) => String(f).replace(/\\/g, '/')));
      const isNew = (f, line) => wholeNew.has(f) || (added.get(f) || []).some(([a, b]) => line >= a && line <= b);
      countsFromThisChange = {};
      Object.keys(counts).forEach((k) => { countsFromThisChange[k] = 0; });
      hits.forEach((h) => { h.fromThisChange = isNew(h.file, h.line); });
      every.forEach(([kind, file, line]) => { if (isNew(file, line)) countsFromThisChange[kind]++; });
      localParts.forEach((p) => { p.fromThisChange = isNew(p.file, p.line); });
      compared = 'compared with the given design: ' + res.summary;
    }
  } catch (e) { compared = 'not compared: ' + String((e && e.message) || e).split('\n')[0]; }
}

const result = {
  root: ROOT.replace(/\\/g, '/'),
  side: SIDE,
  compared,
  countsFromThisChange,
  files: files.length,
  counts,
  truncated: hits.length >= limit,
  hits,
  libraryImports,
  localParts,
};

/* --lines: the result as short text (the header comment gives the layout) */
function asLines(r) {
  const out = [];
  const marked = !!r.countsFromThisChange;
  const kinds = Object.keys(r.counts);
  const allHits = kinds.reduce((n, k) => n + r.counts[k], 0);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const mark = (x) => (x.fromThisChange === true ? ' | new' : '');
  /* rows under their file's path, files in the order the scan met them, line numbers right-aligned */
  const byFile = (list, row) => {
    const width = list.reduce((w, x) => Math.max(w, String(x.line).length), 1);
    const groups = new Map();
    list.forEach((x) => { if (!groups.has(x.file)) groups.set(x.file, []); groups.get(x.file).push(x); });
    groups.forEach((rows, file) => {
      out.push(file);
      rows.forEach((x) => out.push('  ' + String(x.line).padStart(width) + ' | ' + row(x) + mark(x)));
    });
  };

  out.push('root: ' + r.root);
  out.push('scanned: ' + opt.source.map((s) => String(s).replace(/\\/g, '/')).join(', ') + ' (' + plural(r.files, 'file', 'files') + ')');
  out.push('side: ' + (r.side || 'none (no --run)'));
  out.push(r.compared || 'not compared: only a scan of "ours" with --run is compared with the given design');
  out.push(marked ? 'kind | total | new (from this change)' : 'kind | total');
  kinds.forEach((k) => out.push('  ' + k + ' | ' + r.counts[k] + (marked ? ' | ' + r.countsFromThisChange[k] : '')));

  out.push('');
  if (!r.hits.length) out.push(allHits ? 'hits: none listed' : 'hits: none');
  else {
    out.push('hits: ' + r.hits.length + (r.hits.length < allHits ? ' of ' + allHits : '') + ', each: line | kind | value' + (marked ? ' | new' : ''));
    byFile(r.hits, (h) => h.kind + ' | ' + (h.value === null || h.value === undefined || h.value === '' ? h.text.slice(0, 80) : h.value));
  }
  if (r.hits.length < allHits) {
    out.push('note: only the first ' + r.hits.length + ' of ' + plural(allHits, 'hit is', 'hits are') + ' listed (--limit ' + limit + ').'
     );
  }

  out.push('');
  if (!r.localParts.length) out.push('local parts: none');
  else {
    out.push('local parts: ' + r.localParts.length + ', each: line | name' + (marked ? ' | new' : ''));
    byFile(r.localParts, (p) => p.name);
  }

  out.push('');
  const imports = Object.entries(r.libraryImports).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  out.push(imports.length
    ? 'library imports: ' + plural(imports.length, 'part', 'parts') + ' (name, then how many import lines name it): ' + imports.map(([name, n]) => name + ' ' + n).join(', ')
    : 'library imports: none');
  return out.join('\n') + '\n';
}

process.stdout.write(opt.lines ? asLines(result) : JSON.stringify(result, null, 2) + '\n');
