'use strict';
/* changes: which files differ between the two copies of a feature under review, and on which lines.
 *
 *   node changes.cjs --pack <pack> --run <runId>            print the comparison as JSON
 *   node changes.cjs --pack <pack> --run <runId> --lines    print the same as short text, one line per file
 *   node changes.cjs --pack <pack> --run <runId> --show     the short text, and under each file what its changed lines say
 *   node changes.cjs --pack <pack> --run <runId> --show --file List.jsx     the same, for that one file only
 *
 * When "ours" and "given" are two folders of the same product, comparing their files is the fastest and most exact
 * list of what a rework touched. Run it first, then read only the files and lines it names.
 * It only reads: it writes nothing, anywhere, and runs no other program.
 *
 * WHAT IT READS
 * reviews/<runId>/input.json. On each side ("ours", "given"):
 *   source   a folder or a file, or a list of them; relative to that side's root, or absolute.
 *   root     the copy of the product that side lives in (absolute). When absent: pack.json → source.root.
 *
 * WHAT IS COMPARED WITH WHAT
 *   - A source of ours is compared with the source of given at the same place under its own root
 *     (src/features/api-keys under each root).
 *   - Sources left over are compared in the order input.json lists them, when both sides have as many left and each
 *     pair is two folders or two files (ours src/features/api-keys-new, given src/features/api-keys). The pairing
 *     is printed in "compared" and said in "notes".
 *   - A source with no partner has every file listed as only on its side.
 *   - A source that is not on disk is left out and named in "notes".
 *   - Inside two folders, files are matched by their path below the folder. Folders named node_modules, .git, dist
 *     and build are skipped, at any depth.
 *
 * HOW TWO FILES ARE COMPARED
 *   - Line by line, in this script. Line endings are ignored (CRLF = LF), and so are spaces and tabs at the end of
 *     a line and a missing line ending at the end of the file: two files that differ only in those count as the
 *     same (and "notes" says how many did).
 *   - The lines the two files share at their start and at their end are set aside first; only the middle is
 *     compared, for the fewest lines that differ. A changed block is reported at the lowest place it fits, as one
 *     range, so the same change always comes out at the same lines.
 *   - When the middle is still too different to compare within reason (about 2,800 changed lines), the file is
 *     reported as changed with one range covering the middle on each side and "ranges": "coarse"; "added" and
 *     "removed" are then null.
 *   - A binary file, or a file over 2 MB, is compared by size and hash only. When it differs its row has no lines:
 *     "oursLines": [], "givenLines": [], "added": null, "removed": null, "compared": "size and hash",
 *     "because": "a binary file" or "a file over 2 MB", "oursBytes", "givenBytes".
 *
 * WHAT IT PRINTS
 *   { comparable,              false when there is nothing to compare; "why" then says so in plain words:
 *                              a side is missing, names no source, none of its sources is on disk, or both sides
 *                              point at the same folder. The lists are then empty and "same" is 0.
 *     oursRoot, givenRoot,     the two copies (absolute paths, or null)
 *     compared: [{ ours, given }],                which source was compared with which (null = no partner)
 *     onlyInOurs: [file], onlyInGiven: [file],
 *     changed: [{ file,                           the file as ours names it; "givenFile" too when given names it differently
 *                 oursLines:  [[from, to], ...],  the lines of OUR file that the given file does not have
 *                 givenLines: [[from, to], ...],  the lines of the GIVEN file that ours does not have
 *                 added, removed }],              how many lines those are: added = only in ours, removed = only in given
 *     same,                    how many files are the same on both sides
 *     summary,                 one plain sentence
 *     notes: [text] }          only when there is something to say (a source not found, an unusual pairing, ...)
 * Line numbers start at 1 and count the lines of each side's own file; a range includes both its ends.
 * A file is named by its path under its side's root, with forward slashes; a file outside the root by its full path.
 * "Not comparable" is an answer, not an error: the exit code is 0. A missing or unreadable input.json is an error.
 *
 * --lines prints one line per file:
 *   changed  src/features/api-keys/List.jsx  ours 12-18, 40  |  given 12-15
 *   only in ours   src/features/api-keys/Rotate.jsx
 * "ours -" means our file has no line of its own there: the lines exist only in the given file.
 *
 * --show prints the --lines text (--lines need not be given) and, under each changed file, what its changed lines say:
 *   changed  src/features/api-keys/List.jsx  ours 12-18, 40  |  given 12-15
 *     ours 12-18  (where given has 12-15)
 *     + each of our lines 12 to 18, as it is written
 *     given 12-15  (where ours has 12-18)
 *     - each of the given lines 12 to 15
 *     ours 40  (given has nothing here, after its line 36)
 *     + our line 40
 *   - "+ " begins a line only in ours, "- " a line only in given. A line over 200 characters is cut and ends in "…".
 *   - The blocks come in the order they stand in the file. A block of ours and a block of given that stand at the
 *     same place (the same shared lines above both) are one change: they are printed together, ours first, and each
 *     header names the other. A block with nothing at its place on the other side says after which line of the other
 *     file that place is ("at its start" when it is above the first line).
 *   - No lines are printed, and the reason is said under the file, when the file was compared by size and hash only
 *     (binary, or over 2 MB) or has "ranges": "coarse". A file only on one side is listed as in --lines, without
 *     its content: there is nothing to compare it with.
 *   - At most 400 lines are printed under the files, block headers and changed lines together. When they do not all
 *     fit, the short files are printed whole and the longest are cut, all to the same length. (Were that length
 *     under 10 lines, the shortest files get their lines first and the last ones get none.) A line beginning "CUT"
 *     under the summary then says how many changed lines were left out and in how many files, and each file that
 *     lost lines says how many. --file shows one file whole.
 *   - A header line under the summary says what the marks mean.
 * --file <path>  with --show (given alone, it turns --show on): only the changed files whose path is this or ends in
 *     this: List.jsx, api-keys/List.jsx, or the whole path. A whole file or folder name is tried first (List.jsx is
 *     not KeyList.jsx); when no path ends that way, any ending counts. The header lines and the notes stay; the rest
 *     of the list (the other changed files, the files only on one side) is left out, and the header says so.
 *     When it names exactly one changed file, that file is shown whole, whatever its length; when it names several,
 *     the 400-line cap still holds. When it names no changed file, the output says so, prints no changed lines and
 *     keeps the whole list, so the right path can be read from it (the exit code is still 0).
 * --show and --file change the text only: the JSON form is the same with or without them, and is not printed with them.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const lib = require('./lib.cjs');

const SKIP_FOLDERS = new Set(['node_modules', '.git', 'dist', 'build']);
const BIG_FILE_BYTES = 2 * 1024 * 1024;
const BINARY_SNIFF_BYTES = 8000; // a zero byte this early means "not text"
/* how many numbers the line comparison may keep while it works on one file's middle part: enough for about
 * 2,800 changed lines between two files of any length. Past that the file is reported with one coarse range. */
const MAX_TRACE = 8000000;
/* --show: the most lines printed under the changed files in one go (block headers and changed lines together), and
 * the length past which one changed line is cut */
const SHOW_MAX_LINES = 400;
const SHOW_LINE_CUT = 200;
/* when the cap has to be shared, no file is cut to fewer lines than this: a shorter piece tells too little */
const SHOW_MIN_SHARE = 10;

/* ── comparing lines ────────────────────────────────────────────────────────────────────────────────── */
/** The lines of a text, without their line endings and without spaces or tabs at their end. */
function splitLines(text) {
  let t = String(text);
  if (t.charCodeAt(0) === 0xfeff) t = t.slice(1);
  const lines = t.split(/\r\n|\n|\r/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop(); // the last line ending does not begin a new line
  return lines.map((l) => l.replace(/[ \t]+$/, ''));
}

/** [[from, to], ...] (starting at 1, both ends included) for the marked places. */
function toRanges(marks) {
  const out = [];
  for (let i = 0; i < marks.length; i++) {
    if (!marks[i]) continue;
    let j = i;
    while (j + 1 < marks.length && marks[j + 1]) j++;
    out.push([i + 1, j + 1]);
    i = j;
  }
  return out;
}

const tally = (marks) => { let c = 0; for (let i = 0; i < marks.length; i++) c += marks[i]; return c; };

/* Moves each run of marked lines as far down as it can go without changing what the comparison says, joining the
 * runs it meets on the way. A block that the comparison split around a line that merely repeats (a blank line, a
 * closing bracket) comes out as one range, and the same change is always reported at the same place. */
function settle(lines, marks) {
  const n = marks.length;
  let i = 0;
  while (i < n) {
    if (!marks[i]) { i++; continue; }
    let start = i;
    let end = i;
    while (end < n && marks[end]) end++; // the run is start .. end - 1
    /* up, while the line above the run reads the same as the run's last line */
    while (start > 0 && lines[start - 1] === lines[end - 1]) {
      marks[--start] = 1;
      marks[--end] = 0;
      while (start > 0 && marks[start - 1]) start--; // it met the run above
    }
    /* down, while the run's first line reads the same as the line under the run */
    while (end < n && lines[start] === lines[end]) {
      marks[start++] = 0;
      marks[end++] = 1;
      while (end < n && marks[end]) end++; // it met the run below
    }
    i = end;
  }
  return marks;
}

/* The shortest list of line removals and additions that turns `a` into `b` (Myers' method): which places of `a`
 * are not in `b`, and which of `b` are not in `a`. `a` and `b` are lists of numbers, one per line.
 * Returns null when the two are too different to finish within `maxTrace`. */
function shortestEdit(a, b, maxTrace) {
  const n = a.length;
  const m = b.length;
  const max = n + m;
  const off = max + 1;
  const v = new Int32Array(2 * max + 3); // v[off + k] = how far along `a` the best path on diagonal k has got
  const trace = [];
  let kept = 0;
  for (let d = 0; d <= max; d++) {
    kept += 2 * d + 3;
    if (kept > maxTrace) return null;
    trace.push(v.slice(off - d - 1, off + d + 2)); // diagonals -d-1 .. d+1 as they stand before step d
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) {
        /* walk the steps back from the end, marking the line each one removed or added */
        const onlyA = new Uint8Array(n);
        const onlyB = new Uint8Array(m);
        let cx = n;
        let cy = m;
        for (let step = d; step > 0; step--) {
          const was = trace[step];
          const o = step + 1;
          const kk = cx - cy;
          const down = kk === -step || (kk !== step && was[o + kk - 1] < was[o + kk + 1]);
          const prevK = down ? kk + 1 : kk - 1;
          const prevX = was[o + prevK];
          const prevY = prevX - prevK;
          if (down) onlyB[prevY] = 1; else onlyA[prevX] = 1;
          cx = prevX;
          cy = prevY;
        }
        return { onlyA, onlyB };
      }
    }
  }
  return null;
}

/** Compares two lists of lines (already without line endings and trailing spaces).
 *  → { same: true } or { same: false, oursLines, givenLines, added, removed } (+ ranges: 'coarse' when the middle
 *  part was too different to compare line by line; added and removed are then null). */
function diffLines(ours, given, maxTrace) {
  let start = 0;
  const shortest = Math.min(ours.length, given.length);
  while (start < shortest && ours[start] === given[start]) start++;
  let endOurs = ours.length;
  let endGiven = given.length;
  while (endOurs > start && endGiven > start && ours[endOurs - 1] === given[endGiven - 1]) { endOurs--; endGiven--; }
  const n = endOurs - start;
  const m = endGiven - start;
  if (!n && !m) return { same: true };
  /* marks over the whole of each file: 1 = a line the other file does not have */
  const oursMarks = new Uint8Array(ours.length);
  const givenMarks = new Uint8Array(given.length);
  const done = () => ({ same: false, oursLines: toRanges(settle(ours, oursMarks)), givenLines: toRanges(settle(given, givenMarks)), added: tally(oursMarks), removed: tally(givenMarks) });
  if (!n || !m) { oursMarks.fill(1, start, endOurs); givenMarks.fill(1, start, endGiven); return done(); }
  /* each different line becomes one number, so the comparison works on numbers */
  const ids = new Map();
  const idOf = (line) => { let id = ids.get(line); if (id === undefined) { id = ids.size; ids.set(line, id); } return id; };
  const a = new Int32Array(n);
  const b = new Int32Array(m);
  for (let i = 0; i < n; i++) a[i] = idOf(ours[start + i]);
  for (let i = 0; i < m; i++) b[i] = idOf(given[start + i]);
  const edit = shortestEdit(a, b, maxTrace === undefined ? MAX_TRACE : maxTrace);
  if (!edit) return { same: false, oursLines: [[start + 1, endOurs]], givenLines: [[start + 1, endGiven]], added: null, removed: null, ranges: 'coarse' };
  oursMarks.set(edit.onlyA, start);
  givenMarks.set(edit.onlyB, start);
  return done();
}

/* ── comparing files ────────────────────────────────────────────────────────────────────────────────── */
function isBinary(buffer) {
  const end = Math.min(buffer.length, BINARY_SNIFF_BYTES);
  for (let i = 0; i < end; i++) if (buffer[i] === 0) return true;
  return false;
}

function hashOfFile(file) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  try {
    const chunk = Buffer.allocUnsafe(1 << 20);
    let got;
    while ((got = fs.readSync(fd, chunk, 0, chunk.length, null)) > 0) hash.update(chunk.subarray(0, got));
  } finally { fs.closeSync(fd); }
  return hash.digest('hex');
}

/** Compares one file of ours with one of given.
 *  → { same: true } (+ spacesOnly: true when only line endings or trailing spaces differ), or
 *    { same: false, oursLines, givenLines, added, removed } as diffLines gives it, or, for a binary or very large
 *    file, { same: false, oursLines: [], givenLines: [], added: null, removed: null, compared: 'size and hash', because, oursBytes, givenBytes }. */
function compareFiles(oursFile, givenFile, maxTrace) {
  const oursSize = fs.statSync(oursFile).size;
  const givenSize = fs.statSync(givenFile).size;
  const byBytes = (because, sameBytes) => (sameBytes ? { same: true }
    : { same: false, oursLines: [], givenLines: [], added: null, removed: null, compared: 'size and hash', because, oursBytes: oursSize, givenBytes: givenSize });
  if (oursSize > BIG_FILE_BYTES || givenSize > BIG_FILE_BYTES) return byBytes('a file over 2 MB', oursSize === givenSize && hashOfFile(oursFile) === hashOfFile(givenFile));
  const ours = fs.readFileSync(oursFile);
  const given = fs.readFileSync(givenFile);
  if (isBinary(ours) || isBinary(given)) {
    const hash = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');
    return byBytes('a binary file', oursSize === givenSize && hash(ours) === hash(given));
  }
  if (ours.equals(given)) return { same: true };
  const result = diffLines(splitLines(ours.toString('utf8')), splitLines(given.toString('utf8')), maxTrace);
  return result.same ? { same: true, spacesOnly: true } : result;
}

/** Every file below a folder, as paths with forward slashes, sorted. Skipped folder names are never entered. */
function listFiles(folder, notes) {
  const out = [];
  const walk = (dir, below) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) {
      if (notes) notes.push(`Could not read the folder ${lib.toPosix(dir)} (${e.code || e.message}); its files are not in this comparison.`);
      return;
    }
    entries.sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0));
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      const rel = below ? below + '/' + entry.name : entry.name;
      if (entry.isDirectory()) { if (!SKIP_FOLDERS.has(entry.name)) walk(abs, rel); continue; }
      if (entry.isFile()) { out.push(rel); continue; }
      /* a link to a file counts as that file; a link to a folder is not followed */
      if (entry.isSymbolicLink()) { try { if (fs.statSync(abs).isFile()) out.push(rel); } catch (e) { /* a link to nothing */ } }
    }
  };
  walk(folder, '');
  return out;
}

/* ── the two sides ──────────────────────────────────────────────────────────────────────────────────── */
const kindOf = (abs) => { try { const s = fs.statSync(abs); return s.isDirectory() ? 'folder' : s.isFile() ? 'file' : 'missing'; } catch (e) { return 'missing'; } };
const sameText = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
function samePlace(a, b) {
  const real = (p) => { try { return fs.realpathSync(p); } catch (e) { return path.resolve(p); } };
  return sameText(real(a), real(b));
}

/** One side of the review, worked out: its root and where each source it names is.
 *  → { name, root, why (null, or why the side cannot be compared), sources: [{ written, abs, kind, rel, shown }], missing: [text] }
 *  packRoot is what lib.resolveRoot gave: { root, why }. */
function resolveSide(side, name, packRoot) {
  const out = { name, root: null, why: null, sources: [], missing: [] };
  if (!side || typeof side !== 'object' || Array.isArray(side)) { out.why = `the run has no "${name}" design: "${name}" is empty in input.json`; return out; }
  let rootWhy = null;
  if (side.root !== undefined && side.root !== null) {
    if (typeof side.root !== 'string' || !path.isAbsolute(side.root)) rootWhy = `"${name}.root" in input.json is not an absolute path`;
    else if (kindOf(side.root) !== 'folder') rootWhy = `the folder named by "${name}.root" does not exist: ${lib.toPosix(side.root)}`;
    else out.root = path.resolve(side.root);
  } else if (packRoot && packRoot.root) out.root = packRoot.root;
  else rootWhy = (packRoot && packRoot.why) || 'the product source folder is not known';
  const written = (typeof side.source === 'string' ? [side.source] : Array.isArray(side.source) ? side.source : []).filter((s) => typeof s === 'string' && s.trim());
  if (!written.length) { out.why = `"${name}" names no source in input.json`; return out; }
  for (const w of written) {
    const absolute = path.isAbsolute(w);
    if (!absolute && !out.root) { out.missing.push(`${w} (no folder to look under: ${rootWhy})`); continue; }
    const abs = absolute ? path.resolve(w) : path.resolve(out.root, w);
    const kind = kindOf(abs);
    if (kind === 'missing') { out.missing.push(absolute ? lib.toPosix(abs) : `${w} (not found under ${lib.toPosix(out.root)})`); continue; }
    if (out.sources.some((s) => sameText(s.abs, abs))) continue; // named twice
    const rel = out.root && lib.isInside(out.root, abs) ? lib.toPosix(path.relative(out.root, abs)) : null;
    out.sources.push({ written: w, abs, kind, rel, shown: rel === null ? lib.toPosix(abs) : rel || '.' });
  }
  if (!out.sources.length) out.why = `nothing "${name}" names is on disk: ${out.missing.join('; ')}`;
  return out;
}

/** Which source of ours is compared with which of given (see the header). → [{ ours, given, how }], either may be null. */
function pairSources(ours, given) {
  const pairs = [];
  const taken = new Set();
  const leftOurs = [];
  for (const o of ours) {
    const at = given.findIndex((g, i) => !taken.has(i) && o.rel !== null && g.rel !== null && sameText(o.rel, g.rel) && o.kind === g.kind);
    if (at < 0) { leftOurs.push(o); continue; }
    taken.add(at);
    pairs.push({ ours: o, given: given[at], how: 'same place' });
  }
  const leftGiven = given.filter((g, i) => !taken.has(i));
  if (leftOurs.length && leftOurs.length === leftGiven.length && leftOurs.every((o, i) => o.kind === leftGiven[i].kind)) {
    leftOurs.forEach((o, i) => pairs.push({ ours: o, given: leftGiven[i], how: 'in order' }));
  } else {
    for (const o of leftOurs) pairs.push({ ours: o, given: null, how: 'no partner' });
    for (const g of leftGiven) pairs.push({ ours: null, given: g, how: 'no partner' });
  }
  return pairs;
}

const count = (n, one, many) => (n === 0 ? `no ${many || one + 's'}` : `${n} ${n === 1 ? one : many || one + 's'}`);

/** The whole comparison for one input.json (already read). packRoot is what lib.resolveRoot gave: { root, why }.
 *  options.maxTrace is for tests. It only reads. */
function compare(input, packRoot, options) {
  const maxTrace = options && options.maxTrace;
  const ours = resolveSide(input && input.ours, 'ours', packRoot);
  const given = resolveSide(input && input.given, 'given', packRoot);
  const notes = [];
  const result = {
    comparable: true,
    oursRoot: ours.root ? lib.toPosix(ours.root) : null,
    givenRoot: given.root ? lib.toPosix(given.root) : null,
    compared: [], onlyInOurs: [], onlyInGiven: [], changed: [], same: 0, summary: '',
  };
  const notComparable = (why) => {
    const out = { comparable: false, why };
    for (const k of Object.keys(result)) if (k !== 'comparable') out[k] = result[k];
    out.summary = 'Not comparable: ' + why;
    if (notes.length) out.notes = notes;
    return out;
  };
  if (ours.why) return notComparable(ours.why);
  if (given.why) return notComparable(given.why);
  for (const side of [ours, given]) for (const m of side.missing) notes.push(`A source of ${side.name} is not on disk and was left out: ${m}.`);

  const pairs = pairSources(ours.sources, given.sources);
  const nameOf = (side, abs) => (side.root && lib.isInside(side.root, abs) ? lib.toPosix(path.relative(side.root, abs)) : lib.toPosix(abs));
  const done = new Set(); // a file named by two sources is compared once
  let spacesOnly = 0;
  let sameFolder = 0;
  const one = (oursFile, givenFile) => {
    const key = oursFile + '\u0000' + givenFile;
    if (done.has(key)) return;
    done.add(key);
    const r = compareFiles(oursFile, givenFile, maxTrace);
    if (r.same) { result.same++; if (r.spacesOnly) spacesOnly++; return; }
    const row = { file: nameOf(ours, oursFile) };
    const givenName = nameOf(given, givenFile);
    if (givenName !== row.file) row.givenFile = givenName;
    delete r.same;
    result.changed.push(Object.assign(row, r));
  };
  const only = (list, side, abs) => { const n = nameOf(side, abs); if (!list.includes(n)) list.push(n); };

  for (const p of pairs) {
    result.compared.push({ ours: p.ours ? p.ours.shown : null, given: p.given ? p.given.shown : null });
    if (p.ours && p.given) {
      if (samePlace(p.ours.abs, p.given.abs)) { sameFolder++; notes.push(`Ours and given both point at ${lib.toPosix(p.ours.abs)}: it was not compared with itself.`); continue; }
      if (p.how === 'in order') notes.push(`Ours "${p.ours.shown}" was compared with given "${p.given.shown}": they are not at the same place under their roots, so they were paired in the order input.json lists them.`);
      if (p.ours.kind === 'file') { one(p.ours.abs, p.given.abs); continue; }
      const oursFiles = listFiles(p.ours.abs, notes);
      const givenFiles = new Set(listFiles(p.given.abs, notes));
      for (const rel of oursFiles) {
        if (givenFiles.has(rel)) { givenFiles.delete(rel); one(path.join(p.ours.abs, ...rel.split('/')), path.join(p.given.abs, ...rel.split('/'))); }
        else only(result.onlyInOurs, ours, path.join(p.ours.abs, ...rel.split('/')));
      }
      for (const rel of givenFiles) only(result.onlyInGiven, given, path.join(p.given.abs, ...rel.split('/')));
      continue;
    }
    const side = p.ours ? ours : given;
    const source = p.ours || p.given;
    const list = p.ours ? result.onlyInOurs : result.onlyInGiven;
    notes.push(`${p.ours ? 'Ours' : 'Given'} "${source.shown}" has no partner on the other side: every file in it is listed as only in ${side.name}.`);
    if (source.kind === 'file') only(list, side, source.abs);
    else for (const rel of listFiles(source.abs, notes)) only(list, side, path.join(source.abs, ...rel.split('/')));
  }

  if (sameFolder && sameFolder === pairs.length) {
    notes.length = 0;
    return notComparable(`ours and given point at the same ${pairs.length === 1 && pairs[0].ours.kind === 'file' ? 'file' : 'folder'}, so there is nothing to compare: ${pairs.map((p) => lib.toPosix(p.ours.abs)).join(', ')}. When one side lives in another copy of the product, give that side its "root" in input.json.`);
  }
  result.onlyInOurs.sort();
  result.onlyInGiven.sort();
  result.changed.sort((x, y) => (x.file < y.file ? -1 : x.file > y.file ? 1 : 0));
  if (spacesOnly) notes.push(`${count(spacesOnly, 'file')} of the ${result.same} counted as the same ${spacesOnly === 1 ? 'differs' : 'differ'} only in line endings or in spaces at the end of lines.`);
  result.summary = `${count(result.changed.length, 'file')} changed, ${count(result.onlyInOurs.length, 'file')} only in ours, ${count(result.onlyInGiven.length, 'file')} only in given, ${result.same} the same.`;
  result.summary = result.summary.charAt(0).toUpperCase() + result.summary.slice(1);
  if (notes.length) result.notes = notes;
  return result;
}

/** The comparison for one run of a pack: reads reviews/<runId>/input.json and pack.json, nothing else of the pack. */
function changes(pack, runId, options) {
  const file = path.join(lib.runDir(pack, runId), 'input.json');
  if (!fs.existsSync(file)) throw lib.problem(`reviews/${runId}/input.json is not written yet: the run has nothing to compare.`);
  const input = lib.readJson(file);
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw lib.problem(`reviews/${runId}/input.json is not an object.`);
  return compare(input, lib.resolveRoot(pack), options);
}

/* ── the --lines form ───────────────────────────────────────────────────────────────────────────────── */
const rangeText = (ranges) => (ranges.length ? ranges.map(([from, to]) => (from === to ? String(from) : `${from}-${to}`)).join(', ') : '-');

/* ── the --show form: what the changed lines say ────────────────────────────────────────────────────── */
/** The changed blocks of one file in the order they stand in it, from its two lists of ranges.
 *  The lines both files share are the same lines in the same order, so a place in the file is known by how many
 *  shared lines stand above it. A block of ours and a block of given at the same place are one change.
 *  → [{ ours: [from, to] | null, given: [from, to] | null, oursAfter, givenAfter }]: the last two are the line of
 *  each file that the change comes after (0 = it is at the file's start). */
function pairBlocks(oursRanges, givenRanges) {
  const out = [];
  let o = 0;
  let g = 0;
  let oursOwn = 0; // lines only in ours above this place
  let givenOwn = 0;
  while (o < oursRanges.length || g < givenRanges.length) {
    const ours = o < oursRanges.length ? oursRanges[o] : null;
    const given = g < givenRanges.length ? givenRanges[g] : null;
    const oursAt = ours ? ours[0] - 1 - oursOwn : Infinity; // shared lines above the block
    const givenAt = given ? given[0] - 1 - givenOwn : Infinity;
    const at = Math.min(oursAt, givenAt);
    const change = { ours: oursAt === at ? ours : null, given: givenAt === at ? given : null, oursAfter: at + oursOwn, givenAfter: at + givenOwn };
    if (change.ours) { oursOwn += ours[1] - ours[0] + 1; o++; }
    if (change.given) { givenOwn += given[1] - given[0] + 1; g++; }
    out.push(change);
  }
  return out;
}

/** Where a file named in the result is on disk: its name is its path under its side's root, or a full path. */
const whereIs = (root, name) => (path.isAbsolute(name) ? name : root ? path.join(root, ...name.split('/')) : null);

/** The items (each { names: [the paths it is known by] }) that --file asks for: those with a path that is `asked` or
 *  ends in it from a folder or file name on; when there is none, those with a path that ends in it anywhere. */
function askedFor(items, asked) {
  const fold = (s) => (process.platform === 'win32' ? s.toLowerCase() : s);
  const want = fold(lib.toPosix(String(asked).trim()).replace(/^(\.\/)+/, ''));
  if (!want) return [];
  const named = (item) => item.names.filter(Boolean).map((n) => fold(lib.toPosix(n)));
  for (const fits of [(n) => n === want || n.endsWith('/' + want), (n) => n.endsWith(want)]) {
    const hit = items.filter((item) => named(item).some(fits));
    if (hit.length) return hit;
  }
  return [];
}

/** What --show adds to the short text. show: { file: text or null (--file), max: number (the cap; for tests) }.
 *  → { top: [line], under: Map(changed row → [line]), listed: null or the only changed rows to list (--file) }.
 *  It reads the changed files again; it writes nothing. */
function showChanged(result, show) {
  const asked = show.file === undefined || show.file === null ? null : String(show.file);
  const total = result.changed.length;
  const rows = asked === null ? result.changed : askedFor(result.changed.map((c) => ({
    c, names: [c.file, whereIs(result.oursRoot, c.file), c.givenFile, whereIs(result.givenRoot, c.givenFile || c.file)],
  })), asked).map((item) => item.c);
  const chosen = new Set(rows);
  /* one file asked for by name is shown whole; anything wider keeps to the cap */
  const cap = asked !== null && rows.length === 1 ? Infinity : show.max === undefined ? SHOW_MAX_LINES : show.max;
  /* The cap is shared out so that the short files are whole and only the longest are cut, all to the same length:
   * one long file never leaves the others with nothing. A file takes one line per block header and per changed line.
   * When an equal share would be too short to tell anything, the shortest files get their lines first instead and
   * the files that find no room say so. */
  const need = (c) => (c.compared || c.ranges === 'coarse' ? 0 : c.oursLines.length + c.givenLines.length + c.added + c.removed);
  const share = new Map();
  let left = cap;
  rows.filter((c) => need(c) > 0).sort((a, b) => need(a) - need(b)).forEach((c, i, all) => {
    const equal = Math.floor(left / (all.length - i));
    const lines = Math.min(need(c), left, Math.max(equal, SHOW_MIN_SHARE));
    share.set(c, lines);
    left -= lines;
  });
  const under = new Map();
  let cutLines = 0;
  let cutFiles = 0;
  let longLine = false;
  let anyLine = false;
  const say = (line) => {
    if (line.length <= SHOW_LINE_CUT) return line;
    longLine = true;
    let end = SHOW_LINE_CUT - 1;
    const last = line.charCodeAt(end - 1);
    if (last >= 0xd800 && last <= 0xdbff) end--; // never half of a character
    return line.slice(0, end) + '…';
  };
  const readLines = (root, name) => splitLines(fs.readFileSync(whereIs(root, name)).toString('utf8'));
  for (const c of result.changed) {
    if (!chosen.has(c)) continue;
    const lines = [];
    under.set(c, lines);
    if (c.compared) { lines.push(`  no lines shown: ${c.because}, compared by size and hash only`); continue; }
    if (c.ranges === 'coarse') { lines.push('  no lines shown: the two files are too different to compare line by line, so which lines changed is not known'); continue; }
    const changedLines = c.added + c.removed;
    let room = share.get(c) || 0;
    if (room < 2) { lines.push(`  not shown (cut): ${count(changedLines, 'changed line')}`); cutLines += changedLines; cutFiles++; continue; }
    const text = {};
    try {
      text.ours = readLines(result.oursRoot, c.file);
      text.given = readLines(result.givenRoot, c.givenFile || c.file);
    } catch (e) { lines.push(`  no lines shown: the file could not be read again (${e.code || e.message})`); continue; }
    let shown = 0; // changed lines of this file printed so far
    let stopped = false;
    for (const change of pairBlocks(c.oursLines, c.givenLines)) {
      for (const side of ['ours', 'given']) {
        const range = change[side];
        if (!range) continue;
        if (room < 2) { stopped = true; break; } // a block header is never printed without a line under it
        const other = side === 'ours' ? 'given' : 'ours';
        const after = change[other + 'After'];
        lines.push(`  ${side} ${rangeText([range])}  (` + (change[other] ? `where ${other} has ${rangeText([change[other]])}`
          : `${other} has nothing here, ${after ? 'after its line ' + after : 'at its start'}`) + ')');
        room--;
        const mark = side === 'ours' ? '  +' : '  -';
        for (let n = range[0]; n <= range[1]; n++) {
          if (room < 1) { stopped = true; break; }
          const line = text[side][n - 1];
          if (line === undefined) { lines.push(`  (the ${side} file has only ${count(text[side].length, 'line')} now: it changed after it was compared)`); shown += range[1] - n + 1; break; }
          lines.push(line ? mark + ' ' + say(line) : mark);
          anyLine = true;
          room--;
          shown++;
        }
        if (stopped) break;
      }
      if (stopped) break;
    }
    if (stopped) {
      lines.push(`  … cut here: ${count(changedLines - shown, 'more changed line')} of this file not shown`);
      cutLines += changedLines - shown;
      cutFiles++;
    }
  }

  const top = [];
  /* what the marks mean, only when a changed line is printed */
  const marks = anyLine ? ' | + = a line only in ours | - = a line only in given' + (longLine ? ` | … = a line cut at ${SHOW_LINE_CUT} characters` : '') : '';
  if (asked === null) { if (total) top.push(`--show: under each changed file, its changed blocks in the order they stand in the file${marks}`); }
  else if (rows.length) {
    const how = rows.length > 1 ? ' (a longer ending names one file, which is then shown whole)' : need(rows[0]) > 0 ? ', shown whole' : '';
    top.push(`--show --file "${asked}": ${rows.length} of ${count(total, 'changed file')}${how}; the rest of the list is left out (the same command without --file has it)${marks}`);
  } else {
    const oneSide = (list, root, side) => askedFor(list.map((f) => ({ f, names: [f, whereIs(root, f)] })), asked).map((item) => `${item.f} is only in ${side}`);
    const lone = oneSide(result.onlyInOurs, result.oursRoot, 'ours').concat(oneSide(result.onlyInGiven, result.givenRoot, 'given'));
    top.push(`--file "${asked}" names no changed file, so no changed lines are shown. ` + (lone.length ? `${lone.join('; ')}: there is no other copy to compare it with.`
      : total ? 'It takes the path of a changed file as listed below, or the end of that path. A file that is the same on both sides is not listed.' : 'No file changed.'));
  }
  if (cutLines) top.push(`CUT at ${cap} lines: ${count(cutLines, 'more changed line')} in ${count(cutFiles, 'file')} not shown (the longest files are the ones cut, and each says how many). To see one file whole: --show --file <its path, or the end of its path>.`);
  return { top, under, listed: asked !== null && rows.length ? chosen : null };
}

/** The comparison as short text. show (optional): { file } to add what the changed lines say (--show). */
function toLines(result, show) {
  const out = [];
  out.push(`ours   ${result.oursRoot || 'folder not known'}`, `given  ${result.givenRoot || 'folder not known'}`);
  if (!result.comparable) { out.push('not comparable: ' + result.why); return out.join('\n') + '\n'; }
  for (const c of result.compared) out.push(`compared  ${c.ours === null ? 'nothing' : c.ours}  with  ${c.given === null ? 'nothing' : c.given}`);
  out.push(result.summary);
  const said = show ? showChanged(result, show) : null;
  if (said) for (const line of said.top) out.push(line);
  const listed = said ? said.listed : null; // --file: only the files it names are listed
  for (const c of result.changed) {
    if (listed && !listed.has(c)) continue;
    const name = c.givenFile ? `${c.file} (given: ${c.givenFile})` : c.file;
    if (c.compared) out.push(`changed  ${name}  size or hash differs (${c.because}): ours ${c.oursBytes} bytes, given ${c.givenBytes} bytes`);
    else out.push(`changed  ${name}  ours ${rangeText(c.oursLines)}  |  given ${rangeText(c.givenLines)}${c.ranges === 'coarse' ? '  (coarse: too different to compare line by line)' : ''}`);
    if (said) for (const line of said.under.get(c) || []) out.push(line);
  }
  if (!listed) for (const f of result.onlyInOurs) out.push(`only in ours   ${f}`);
  if (!listed) for (const f of result.onlyInGiven) out.push(`only in given  ${f}`);
  for (const n of result.notes || []) out.push('note: ' + n);
  return out.join('\n') + '\n';
}

/* The JSON with one file, one pairing and one note per line: a changed file's line ranges stay on its own line
 * instead of spreading over dozens. */
function printResult(result) {
  const out = ['{'];
  const keys = Object.keys(result);
  keys.forEach((k, i) => {
    const v = result[k];
    const comma = i < keys.length - 1 ? ',' : '';
    if (Array.isArray(v) && v.length) {
      out.push(`  ${JSON.stringify(k)}: [`);
      v.forEach((row, j) => out.push('    ' + JSON.stringify(row) + (j < v.length - 1 ? ',' : '')));
      out.push('  ]' + comma);
    } else out.push(`  ${JSON.stringify(k)}: ${JSON.stringify(v)}${comma}`);
  });
  out.push('}');
  process.stdout.write(out.join('\n') + '\n');
}

if (require.main === module) {
  lib.run(() => {
    const args = lib.parseArgs();
    const pack = lib.resolvePack(args);
    if (args.file === true || (typeof args.file === 'string' && !args.file.trim())) throw lib.problem('--file needs the path of a changed file, or the end of one, for example --file List.jsx');
    const show = args.show !== undefined || args.file !== undefined;
    const result = changes(pack, args.run);
    if (show) process.stdout.write(toLines(result, { file: args.file === undefined ? null : String(args.file) }));
    else if (args.lines === true) process.stdout.write(toLines(result)); else printResult(result);
  });
}

module.exports = { changes, compare, compareFiles, diffLines, splitLines, listFiles, resolveSide, pairSources, toLines, pairBlocks };
