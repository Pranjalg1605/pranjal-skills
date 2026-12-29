'use strict';
/* patterns: look up the approved patterns without opening the whole file.
 *
 * The approved patterns are the standard a design is compared against: one entry per job ("open one item from a
 * table"), each saying what the approved behaviour is and where a live example of it stands. The file grows with the
 * product, so a reviewer asks this tool for the few patterns a feature needs instead of reading all of it.
 *
 *   node patterns.cjs --pack <pack>                             every pattern, one line each
 *   node patterns.cjs --pack <pack> --q "table, drawer, create flow"    the patterns that have any of these words, best first
 *   node patterns.cjs --pack <pack> --module members            only patterns with an example in that module
 *   node patterns.cjs --pack <pack> --id P-row-click-preview    that pattern in full (several: --id P-a,P-b)
 *   node patterns.cjs --pack <pack> --module members --only exceptions,standards    only that module's rulings
 *
 * --q       the words to look for: the jobs a feature does, all in one go ("table, drawer, create flow", or the same
 *           without commas). A pattern is listed when ANY of the words is found in its id, job, keywords or
 *           standard. Case, plurals and the endings -ing and -ed are ignored (clicking = clicked = clicks = click);
 *           small joining words (a, the, of, with ...) are not looked for.
 *           Best first. A phrase is the words between two commas. A pattern that has every word of more phrases
 *           comes first; then the one whose words count for more: every word it has counts, more in its keywords,
 *           id or job than in the sentence of its standard, and two words standing together there as they were
 *           typed count more.
 *           The header says how many listed patterns have each word, which words no pattern has ("No pattern for:",
 *           so that job has no standard here), how many have each phrase of several words whole ("Whole phrase:")
 *           and which of those phrases no single pattern has whole. When more than one word was asked for, each
 *           pattern line ends with the words it has. A word typed twice, or with its plural, is one word.
 * --all-words  with --q: list only the patterns that have EVERY word of a phrase (of any one of the phrases). The
 *           header and the pattern lines then count phrases, not words.
 * --module  one module id, or several separated by commas. May be used together with --q.
 * --id      prints everything the file holds for those patterns, and the ruling that replaced each or that each
 *           replaced. An outdated pattern is shown too. --q, --all-words, --module, --status, --limit and --only
 *           are not used with --id.
 * --status  which statuses to list: new-standard, approved, design-ready, outdated (commas for several).
 *           Default: all but outdated. An outdated pattern is not the standard; it is listed only when asked for.
 * --limit   the most pattern lines printed (default 40). When it cuts, the output says how many were left out and
 *           how to see them. With --q the best matches are the ones kept. It counts pattern lines only: the
 *           standards and the exceptions are never cut.
 * --only    which sections to print: patterns, standards, exceptions, catch-up (commas for several). Left out:
 *           patterns, standards and exceptions. The header lines are always printed. --only exceptions and
 *           --only catch-up need --module to list a module's entries; without --module they print how many the
 *           pack records.
 * --json    the same result as JSON (the standard is not shortened there). With --only, a list that was not asked
 *           for is null ("patterns", "standards", "exceptions", "catchUp") and "filter.only" names the ones that
 *           were; the counts still describe the whole look-up. "catchUp" comes with the standards too.
 *           With --q it also holds "words" (each word and how many listed patterns have it), "noPatternFor",
 *           "wholePhrases", "partPhrases" and, on each pattern, "match.words"; "terms" and "notFound" count whole
 *           phrases. With --all-words those four are left out and "filter.allWords" is true.
 *
 * Text output, in this order:
 *   the header      first line: how many patterns the pack has by status, and how many are shown (when --only
 *                   leaves the patterns out: how many match). Then what was asked for, one line each.
 *   With --q or --module the rulings come next, before the patterns: they are few and they bind the review.
 *   the exceptions  with --module, the differences already ruled as allowed for that module, from exceptions.json:
 *                   id | screen | check | match | reason
 *                   (without --module: one line saying how many the pack records)
 *   the standards   the rulings in standards.json that touch a matching pattern:
 *                   id | pattern | replaces | behaviour | date | confirmed by
 *                   With --module, under each standard, what catch-up.json lists for that module, one indented line
 *                   per entry:  catch-up id | module | still on <the outdated pattern> | since | designer | note
 *                   or "none listed". A module listed there is known to be still on the old form of that standard:
 *                   it is not a new flag. An entry of the module under a standard that is not printed follows the
 *                   standards, with its standard named, so no entry of the module is ever left out; when no
 *                   standard is printed and the module has no entry, one line says "none listed".
 *   the catch-up    as a list of its own with --only catch-up, unless it already stands under the standards:
 *                   id | module | still on | new standard | since | designer | note
 *                   (without --module: one line saying how many the pack records)
 *   the patterns    grouped by status in the order a reviewer compares in: new-standard, approved, design-ready.
 *                   One line each:  id | job | standard (cut to about 160 characters) | example modules | numbers
 *                   A new-standard pattern also says which pattern it replaces.
 *                   When --limit cut the list, a last line says how many were left out and how to see them.
 *   Without --q and without --module nothing binds one review more than another, and every standard of the pack is
 *   listed, so the order is the header, the patterns, the standards, the exceptions line.
 *   A "Problem:" line, when there is one, is always last.
 *
 * standards.json, exceptions.json and catch-up.json are absent in a new pack. That means "none recorded" and is not
 * an error. One of them present but damaged is different: the patterns are still printed, what it records reads
 * "NOT KNOWN", and a line beginning "Problem:" says which file could not be read (in --json: "problems").
 * approved-patterns.json must be there and must parse; if not, the tool says so in one plain line and exits with 1.
 * An id given to --id that no pattern has: the closest ids are named. When none of the ids exists the tool exits with 1.
 * This tool only reads. It changes no file.
 */
const lib = require('./lib.cjs');

/* the order a reviewer compares in; any other status a pack uses comes after these, and outdated is always last */
const COMPARE_ORDER = ['new-standard', 'approved', 'design-ready'];
const OUTDATED = 'outdated';
const KNOWN_STATUSES = COMPARE_ORDER.concat(OUTDATED);
const NO_STATUS = 'no status';
const STANDARD_CUT = 160;
const DEFAULT_LIMIT = 40;
const FLAGS = ['pack', 'q', 'all-words', 'module', 'id', 'status', 'limit', 'only', 'json'];
/* the sections of the list, as --only names them, and the key each has in the result. Without --only the first
 * three are printed; the catch-up entries of a module then stand under its standards. */
const SECTIONS = ['patterns', 'standards', 'exceptions', 'catch-up'];
const DEFAULT_SECTIONS = ['patterns', 'standards', 'exceptions'];
const SECTION_KEY = { patterns: 'patterns', standards: 'standards', exceptions: 'exceptions', 'catch-up': 'catchUp' };
/* where a word was found decides how much it counts */
const WEIGHT = { keyword: 4, id: 3, job: 3, standard: 1 };

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v : []);
const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const oneLine = (v) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim());
const commaList = (v) => String(v).split(',').map((s) => s.trim()).filter(Boolean);
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

/** A text on one line, cut at a word to about `max` characters, with "..." when something was left out. */
function cut(text, max) {
  const t = oneLine(text);
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  const space = head.lastIndexOf(' ');
  return (space > max / 2 ? head.slice(0, space) : head).replace(/[\s,;:.(-]+$/, '') + '...';
}

const statusOf = (p) => (isText(p.status) ? p.status.trim() : NO_STATUS);
function statusRank(status) {
  const i = COMPARE_ORDER.indexOf(status);
  if (i >= 0) return i;
  return status === OUTDATED ? COMPARE_ORDER.length + 1 : COMPARE_ORDER.length;
}
const byStatus = (a, b) => statusRank(a) - statusRank(b) || (a < b ? -1 : a > b ? 1 : 0);

/* ── the files ──────────────────────────────────────────────────────────────────────────────────────── */
/** approved-patterns.json, which must be there. Returns { patterns, problems }. */
function loadPatterns(pack) {
  const file = lib.packFile(pack, 'approved-patterns.json');
  const read = lib.tryReadJson(file);
  if (!read.exists) throw lib.problem('This pack has no approved-patterns.json, so there are no patterns to look up. Expected it at: ' + lib.toPosix(file));
  if (!read.ok) throw lib.problem(read.error);
  if (!isObject(read.value) || !Array.isArray(read.value.patterns)) throw lib.problem('approved-patterns.json has no "patterns" list, so there are no patterns to look up: ' + lib.toPosix(file));
  const patterns = read.value.patterns.filter((p) => isObject(p) && isText(p.id));
  const skipped = read.value.patterns.length - patterns.length;
  const problems = skipped ? [count(skipped, 'entry', 'entries') + ' in approved-patterns.json ' + (skipped === 1 ? 'has' : 'have') + ' no id and ' + (skipped === 1 ? 'is' : 'are') + ' not listed.'] : [];
  return { patterns, problems };
}

/** standards.json or exceptions.json. Absent = none recorded. Present but unreadable = said aloud, never hidden. */
function loadRecorded(pack, name, key) {
  const read = lib.tryReadJson(lib.packFile(pack, name));
  if (!read.exists) return { list: [], readable: true, problem: null };
  if (!read.ok) return { list: [], readable: false, problem: 'What ' + name + ' records is NOT shown: ' + read.error };
  if (!isObject(read.value) || !Array.isArray(read.value[key])) return { list: [], readable: false, problem: 'What ' + name + ' records is NOT shown: the file has no "' + key + '" list.' };
  return { list: read.value[key].filter(isObject), readable: true, problem: null };
}

/* ── words ──────────────────────────────────────────────────────────────────────────────────────────── */
/** The forms one word is known by. lib.stem folds plurals only (rows = row); a reviewer also types "clicking" or
 *  "sorted" and means "click" and "sort", so the endings -ing and -ed are folded here, with the doubled letter
 *  (dragging → drag) and the dropped e (closing → close). Two words are the same when they share a form. */
function formsOf(stemmed) {
  const s = String(stemmed);
  const out = new Set([s]);
  let base = null;
  if (s.length > 5 && s.endsWith('ing')) base = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith('ed')) base = s.slice(0, -2);
  if (base === null || base.length < 3 || !/[aeiouy]/.test(base)) return out; // "string" is not "str" + ing
  out.add(base);
  out.add(base + 'e');
  if (base.length > 3 && /([^aeiou])\1$/.test(base)) out.add(base.slice(0, -1));
  return out;
}
const sharesForm = (a, b) => { for (const f of a) if (b.has(f)) return true; return false; };

/** Do the words of a phrase stand together, in order, inside one field? */
function hasRun(fieldForms, phraseForms) {
  if (!phraseForms.length || phraseForms.length > fieldForms.length) return false;
  for (let i = 0; i + phraseForms.length <= fieldForms.length; i++) {
    let ok = true;
    for (let j = 0; j < phraseForms.length; j++) if (!sharesForm(fieldForms[i + j], phraseForms[j])) { ok = false; break; }
    if (ok) return true;
  }
  return false;
}

/** What a pattern is found by: its id, job, each keyword and its standard, each as its words in order. */
function fieldsOf(p) {
  const out = [];
  const add = (text, weight) => {
    if (typeof text !== 'string') return;
    const stems = lib.wordsOf(text).map(lib.stem);
    if (stems.length) out.push({ weight, stems, forms: stems.map(formsOf) });
  };
  add(String(p.id).replace(/^p-/i, ''), WEIGHT.id);
  add(p.job, WEIGHT.job);
  for (const k of list(p.keywords)) add(k, WEIGHT.keyword);
  add(p.standard, WEIGHT.standard);
  return out;
}

/** --q as phrases: [{ term, words, stems, forms, labels }]. Small joining words are dropped unless a phrase is
 *  nothing else. labels: what each word is called in the output, the phrase as typed when it is one word. */
function parsePhrases(q) {
  return commaList(q).map((raw) => {
    let words = lib.wordsOf(raw);
    const meaningful = words.filter((w) => !lib.STOP_WORDS.has(w));
    if (meaningful.length) words = meaningful;
    const stems = words.map(lib.stem);
    return { term: raw, words, stems, forms: stems.map(formsOf), labels: words.length === 1 ? [raw] : words.slice() };
  }).filter((t) => t.stems.length);
}

/** How well word `i` of a phrase is found in one pattern: the weight of the best field that has it, 0 when none has. */
function wordScore(fields, phrase, i) {
  let best = 0;
  for (const f of fields) {
    let here = 0;
    if (f.stems.includes(phrase.stems[i])) here = f.weight;
    else if (f.forms.some((forms) => sharesForm(forms, phrase.forms[i]))) here = f.weight - 0.5;
    if (here > best) best = here;
  }
  return best;
}

/** How well one phrase fits one pattern. 0 when any word of the phrase is missing from the pattern. */
function phraseScore(fields, phrase) {
  let score = 0;
  for (let i = 0; i < phrase.stems.length; i++) {
    const best = wordScore(fields, phrase, i);
    if (!best) return 0;
    score += best;
  }
  if (phrase.stems.length > 1) {
    let together = 0;
    for (const f of fields) if (f.weight > together && hasRun(f.forms, phrase.forms)) together = f.weight;
    score += together * 2;
  }
  return score;
}

/** The ids nearest to one that was not found, best first, five at most. */
function closestIds(asked, ids) {
  const bare = (id) => String(id).toLowerCase().replace(/^p-/, '');
  const a = bare(asked);
  const aWords = new Set(lib.wordsOf(a).map(lib.stem));
  const scored = [];
  for (const id of ids) {
    const b = bare(id);
    let score = 0;
    for (const w of new Set(lib.wordsOf(b).map(lib.stem))) if (aWords.has(w)) score += 3;
    if (a && (b.includes(a) || a.includes(b))) score += 4;
    let same = 0;
    while (same < a.length && same < b.length && a[same] === b[same]) same++;
    if (same >= 3) score += same;
    if (score >= 3) scored.push({ id, score });
  }
  return scored.sort((x, y) => y.score - x.score || x.id.length - y.id.length || (x.id < y.id ? -1 : 1)).slice(0, 5).map((s) => s.id);
}

/* ── the look-up ────────────────────────────────────────────────────────────────────────────────────── */
function modulesOf(p) {
  const out = [];
  for (const e of list(p.examples)) if (isObject(e) && isText(e.module) && !out.includes(e.module)) out.push(e.module);
  return out;
}
const numbersOf = (p) => (isObject(p.numbers) && Object.keys(p.numbers).length ? p.numbers : null);
const standardRow = (s) => ({
  id: s.id === undefined ? null : s.id, patternId: s.patternId === undefined ? null : s.patternId, replaces: s.replaces || null,
  behaviour: s.behaviour === undefined ? null : s.behaviour, date: s.date || null, confirmedBy: s.confirmedBy || null,
});
const exceptionRow = (e) => ({
  id: e.id === undefined ? null : e.id, module: e.module === undefined ? null : e.module, screen: e.screen || null,
  check: e.check || null, match: e.match === undefined ? null : e.match, reason: e.reason === undefined ? null : e.reason,
});
const catchUpRow = (c) => ({
  id: c.id === undefined ? null : c.id, module: c.module === undefined ? null : c.module, outdatedPattern: c.outdatedPattern || null,
  newStandard: c.newStandard || null, since: c.since || null, designer: c.designer || null, note: c.note === undefined ? null : c.note,
});

/** opts: { phrases[], allWords, modules[], statuses[] | null, ids[] | null, limit, only[] | null }. Returns the
 *  result both printers use. allWords: a pattern must have every word of a phrase (see --all-words).
 *  only: the sections to carry (see SECTIONS); a list that is not asked for comes back as null. */
function lookup(pack, opts) {
  const loaded = loadPatterns(pack);
  const patterns = loaded.patterns;
  const st = loadRecorded(pack, 'standards.json', 'standards');
  const ex = loadRecorded(pack, 'exceptions.json', 'exceptions');
  const problems = loaded.problems.concat([st.problem, ex.problem].filter(Boolean));

  const tally = {};
  for (const p of patterns) tally[statusOf(p)] = (tally[statusOf(p)] || 0) + 1;
  const inPack = {};
  for (const s of Object.keys(tally).sort(byStatus)) inPack[s] = tally[s];

  const replacesOf = (id) => { const s = st.list.find((x) => x.patternId === id && isText(x.replaces)); return s ? s.replaces : null; };
  const replacedByOf = (id) => [...new Set(st.list.filter((x) => x.replaces === id && isText(x.patternId)).map((x) => x.patternId))];

  /* --id: those patterns whole */
  if (opts.ids) {
    const found = [];
    const notFound = [];
    for (const id of opts.ids) {
      let hit = patterns.filter((p) => p.id === id);
      if (!hit.length) hit = patterns.filter((p) => p.id.toLowerCase() === id.toLowerCase());
      if (!hit.length) { notFound.push({ id, closest: closestIds(id, patterns.map((p) => p.id)) }); continue; }
      for (const p of hit) if (!found.includes(p)) found.push(p);
    }
    if (!found.length) {
      const lines = notFound.map((n) => 'No pattern has the id "' + n.id + '".' + (n.closest.length ? ' Closest: ' + n.closest.join(', ') + '.' : ''));
      throw lib.problem(lines.join('\n') + '\nList every pattern by leaving --id out, or search with --q "<words>".');
    }
    const ids = new Set(found.map((p) => p.id));
    return {
      mode: 'full',
      counts: { inPack: patterns.length, byStatus: inPack, shown: found.length },
      patterns: found,
      notFound,
      standards: st.list.filter((s) => ids.has(s.patternId) || ids.has(s.replaces)),
      problems,
    };
  }

  /* the list */
  const phrases = opts.phrases || [];
  const modules = opts.modules || [];
  const present = new Set(Object.keys(inPack));
  let statuses = null;
  if (opts.statuses) {
    for (const s of opts.statuses) if (!KNOWN_STATUSES.includes(s) && !present.has(s)) throw lib.problem('--status takes ' + KNOWN_STATUSES.join(', ') + ' (commas for several); got "' + s + '"');
    statuses = new Set(opts.statuses);
  }
  const listed = (p) => (statuses ? statuses.has(statusOf(p)) : statusOf(p) !== OUTDATED);

  /* the words asked for, each once (a word and its plural are one word) under the name it was first typed with, in
   * the order they were typed (not used with --all-words, which counts phrases) */
  const byWord = phrases.length > 0 && !opts.allWords;
  const wordList = []; // [{ key, label }]
  if (byWord) for (const t of phrases) t.stems.forEach((key, i) => { if (!wordList.some((w) => w.key === key)) wordList.push({ key, label: t.labels[i] }); });

  /* every pattern the question is about, whatever its status: the rulings shown are the ones touching these */
  const about = [];
  patterns.forEach((p, order) => {
    if (modules.length && !modulesOf(p).some((m) => modules.includes(m))) return;
    let match = null;
    const has = new Set(); // every word it has
    if (phrases.length) {
      const fields = fieldsOf(p);
      const terms = []; // the phrases it has every word of
      let score = 0;
      for (const t of phrases) {
        const whole = phraseScore(fields, t);
        if (whole) { terms.push(t.term); score += whole; t.stems.forEach((key) => has.add(key)); continue; }
        if (!byWord) continue;
        /* not the whole phrase: each word it does have still counts, by where it was found, and two of them that
         * stand together count as they do in a whole phrase */
        const found = t.stems.map((key, i) => wordScore(fields, t, i));
        found.forEach((s, i) => { if (s) { score += s; has.add(t.stems[i]); } });
        for (let i = 0; i + 1 < found.length; i++) {
          if (!found[i] || !found[i + 1]) continue;
          let together = 0;
          for (const f of fields) if (f.weight > together && hasRun(f.forms, [t.forms[i], t.forms[i + 1]])) together = f.weight;
          score += together * 2;
        }
      }
      if (byWord ? !has.size : !terms.length) return;
      match = { phrases: terms.length, of: phrases.length, terms, score };
      if (byWord) { match.words = wordList.filter((w) => has.has(w.key)).map((w) => w.label); match.ofWords = wordList.length; }
    }
    about.push({ p, order, status: statusOf(p), match, has });
  });
  const chosen = about.filter((c) => listed(c.p));
  const terms = phrases.map((t) => ({ term: t.term, matches: chosen.filter((c) => c.match.terms.includes(t.term)).length }));
  /* by word: how many listed patterns have each word and which words none has; of the phrases of several words, how
   * many patterns have each whole, and which no one pattern has whole although some of its words were found */
  const wordReport = {};
  if (byWord) {
    const haveIt = wordList.map((w) => chosen.filter((c) => c.has.has(w.key)).length);
    const foundKeys = new Set(wordList.filter((w, i) => haveIt[i]).map((w) => w.key));
    wordReport.words = wordList.map((w, i) => ({ word: w.label, matches: haveIt[i] }));
    wordReport.noPatternFor = wordList.filter((w, i) => !haveIt[i]).map((w) => w.label);
    wordReport.wholePhrases = terms.filter((t, i) => phrases[i].stems.length > 1 && t.matches);
    wordReport.partPhrases = phrases.filter((t, i) => t.stems.length > 1 && !terms[i].matches && t.stems.some((key) => foundKeys.has(key))).map((t) => t.term);
  }

  /* the best `limit` are kept, then shown grouped by status */
  const best = (a, b) => (a.match ? b.match.phrases - a.match.phrases || b.match.score - a.match.score : 0) || byStatus(a.status, b.status) || a.order - b.order;
  const kept = chosen.slice().sort(best).slice(0, opts.limit);
  kept.sort((a, b) => byStatus(a.status, b.status) || best(a, b));

  const groups = [];
  for (const c of chosen) {
    let g = groups.find((x) => x.status === c.status);
    if (!g) { g = { status: c.status, matched: 0, shown: 0 }; groups.push(g); }
    g.matched++;
  }
  for (const c of kept) groups.find((x) => x.status === c.status).shown++;
  groups.sort((a, b) => byStatus(a.status, b.status));

  const rows = kept.map((c) => {
    const row = {
      id: c.p.id, status: c.status,
      job: isText(c.p.job) ? oneLine(c.p.job) : null,
      standard: isText(c.p.standard) ? oneLine(c.p.standard) : null,
      modules: modulesOf(c.p), numbers: numbersOf(c.p),
    };
    if (c.status === 'new-standard') row.replaces = replacesOf(c.p.id);
    const by = replacedByOf(c.p.id);
    if (by.length) row.replacedBy = by;
    if (c.match) row.match = c.match;
    return row;
  });

  const narrowed = phrases.length > 0 || modules.length > 0;
  const aboutIds = new Set(about.map((c) => c.p.id));
  /* the catch-up list: which modules are known to be still on the old form of a new standard */
  const cu = loadRecorded(pack, 'catch-up.json', 'items');
  if (cu.problem) problems.push(cu.problem);
  const result = {
    mode: 'list',
    filter: Object.assign({ q: phrases.map((t) => t.term), module: modules, status: statuses ? [...statuses] : 'all but outdated', limit: opts.limit }, phrases.length && opts.allWords ? { allWords: true } : {}),
    counts: {
      inPack: patterns.length, byStatus: inPack, matched: chosen.length, shown: rows.length,
      outdatedLeftOut: statuses ? 0 : about.filter((c) => c.status === OUTDATED).length,
    },
    truncated: rows.length < chosen.length,
    leftOut: chosen.length - rows.length,
    terms,
    notFound: terms.filter((t) => !t.matches).map((t) => t.term),
    ...wordReport,
    groups,
    patterns: rows,
    standards: (narrowed ? st.list.filter((s) => aboutIds.has(s.patternId) || aboutIds.has(s.replaces)) : st.list).map(standardRow),
    standardsInPack: st.readable ? st.list.length : null,
    exceptions: modules.length && ex.readable ? ex.list.filter((e) => modules.includes(e.module)).map(exceptionRow) : null,
    exceptionsInPack: ex.readable ? ex.list.length : null,
    catchUp: modules.length && cu.readable ? cu.list.filter((c) => modules.includes(c.module)).map(catchUpRow) : null,
    catchUpInPack: cu.readable ? cu.list.length : null,
    problems,
  };
  if (modules.length && !about.length && !phrases.length) {
    const known = [];
    for (const p of patterns) for (const m of modulesOf(p)) if (!known.includes(m)) known.push(m);
    result.modulesWithExamples = known.sort();
  }
  if (opts.only) {
    result.filter.only = SECTIONS.filter((s) => opts.only.includes(s));
    /* the catch-up entries are printed under the standards too, so they come with either */
    const carried = (s) => opts.only.includes(s) || (s === 'catch-up' && opts.only.includes('standards'));
    for (const s of SECTIONS) if (!carried(s)) result[SECTION_KEY[s]] = null;
  }
  return result;
}

/* ── text ───────────────────────────────────────────────────────────────────────────────────────────── */
function show(v) {
  if (v === null || v === undefined || v === '') return 'none';
  if (Array.isArray(v)) {
    if (!v.length) return 'none';
    return v.every((x) => x === null || typeof x !== 'object') ? v.map(oneLine).join('; ') : JSON.stringify(v);
  }
  if (isObject(v)) {
    const keys = Object.keys(v);
    if (!keys.length) return 'none';
    return keys.map((k) => k + '=' + (v[k] !== null && typeof v[k] === 'object' ? JSON.stringify(v[k]) : oneLine(v[k]))).join(', ');
  }
  return oneLine(v);
}

function patternLine(row) {
  const cells = [row.id, row.job || 'no job written', row.standard ? cut(row.standard, STANDARD_CUT) : 'no standard written', row.modules.length ? row.modules.join(', ') : 'no example'];
  if (row.numbers) cells.push(show(row.numbers));
  if (row.status === 'new-standard') cells.push(row.replaces ? 'replaces ' + row.replaces : 'replaces: not recorded');
  if (row.replacedBy) cells.push('replaced by ' + row.replacedBy.join(', '));
  /* which of the words asked for it has; with --all-words, which of the phrases */
  if (row.match && row.match.words) { if (row.match.ofWords > 1) cells.push('matched ' + row.match.words.length + ' of ' + row.match.ofWords + ': ' + row.match.words.join(', ')); }
  else if (row.match && row.match.of > 1) cells.push('matched ' + row.match.phrases + ' of ' + row.match.of + ': ' + row.match.terms.join(', '));
  return cells.join(' | ');
}

const confirmedText = (s) => (isText(s.confirmedBy) ? 'confirmed by ' + oneLine(s.confirmedBy) : 'not confirmed yet');
const standardLine = (s) => [s.id || 'no id', s.patternId || 'no pattern', s.replaces ? 'replaces ' + s.replaces : 'replaces nothing', cut(s.behaviour, STANDARD_CUT) || 'no behaviour written', s.date || 'no date', confirmedText(s)].join(' | ');
const exceptionLine = (e) => [e.id || 'no id', e.screen || (e.module || 'no module') + ' (no screen)', e.check || 'no check', oneLine(e.match) || 'no match text', oneLine(e.reason) || 'no reason written'].join(' | ');
/** One catch-up entry. Its note is never cut: it names the screens. withStandard: also name the standard it is under. */
const catchUpLine = (c, withStandard) => [c.id || 'no id', c.module || 'no module', 'still on ' + (c.outdatedPattern || 'a pattern that is not named')]
  .concat(withStandard ? ['new standard ' + (c.newStandard || 'not named')] : [], [c.since ? 'since ' + c.since : 'no date', isText(c.designer) ? 'designer ' + oneLine(c.designer) : 'no designer', oneLine(c.note) || 'no note']).join(' | ');
const inPackText = (counts) => count(counts.inPack, 'pattern') + ' in the pack' + (counts.inPack ? ': ' + Object.keys(counts.byStatus).map((s) => s + ' ' + counts.byStatus[s]).join(', ') : '') + '.';

function renderList(r) {
  const narrowed = r.filter.q.length > 0 || r.filter.module.length > 0;
  const only = r.filter.only || DEFAULT_SECTIONS; // --only: the sections to print
  const forModules = r.filter.module.join(', ');
  /* a module's catch-up entries stand under its standards; they are a list of their own only when asked for by
   * name and the standards are not printed with them */
  const mine = Array.isArray(r.catchUp) ? r.catchUp : null;
  const wants = (section) => only.includes(section);
  const lines = [];

  /* the header: always printed */
  if (wants('patterns')) lines.push(inPackText(r.counts) + ' Showing ' + r.counts.shown + (r.truncated ? ' of ' + r.counts.matched : '') + (narrowed ? (r.counts.shown === 1 && !r.truncated ? ' that matches' : ' that match') : '') + '.');
  else lines.push(inPackText(r.counts) + (narrowed ? ' ' + r.counts.matched + (r.counts.matched === 1 ? ' matches' : ' match') + ', not listed' : ' Not listed') + ' (--only ' + only.join(',') + ').');
  if (r.filter.module.length) lines.push('Only patterns with an example in: ' + r.filter.module.join(', ') + '.');
  if (r.terms.length) {
    /* counted by word; with --all-words, by phrase */
    const asked = r.words ? r.words.map((w) => ({ name: w.word, matches: w.matches })) : r.terms.map((t) => ({ name: t.term, matches: t.matches }));
    const hit = asked.filter((a) => a.matches);
    const none = asked.filter((a) => !a.matches);
    lines.push((hit.length ? 'Matched: ' + hit.map((a) => '"' + a.name + '" ' + a.matches).join(', ') + '.' : '')
      + (none.length ? (hit.length ? ' ' : '') + 'No pattern for: ' + none.map((a) => '"' + a.name + '"').join(', ') + '.' : ''));
    if (r.wholePhrases && r.wholePhrases.length) lines.push('Whole phrase: ' + r.wholePhrases.map((t) => '"' + t.term + '" ' + t.matches).join(', ') + '.');
    if (r.partPhrases && r.partPhrases.length) lines.push('No one pattern has every word of: ' + r.partPhrases.map((p) => '"' + p + '"').join(', ') + ' (' + (r.partPhrases.length === 1 ? 'its' : 'their') + ' words were matched one by one).');
  }
  if (wants('patterns') && r.counts.outdatedLeftOut) {
    lines.push(count(r.counts.outdatedLeftOut, 'outdated pattern') + (narrowed ? (r.counts.outdatedLeftOut === 1 ? ' also matches and is' : ' also match and are') : (r.counts.outdatedLeftOut === 1 ? ' is' : ' are'))
      + ' left out (outdated is not the standard). See ' + (r.counts.outdatedLeftOut === 1 ? 'it' : 'them') + ' with --status outdated.');
  }
  const noExample = r.modulesWithExamples
    ? 'No pattern has an example in ' + r.filter.module.join(', ') + '. Modules that have examples: ' + (r.modulesWithExamples.length ? r.modulesWithExamples.join(', ') : 'none') + '.' : null;
  /* a module id that no pattern knows is said even when the patterns are not listed: it may be mistyped */
  if (!wants('patterns') && noExample) lines.push(noExample);

  /* the three sections, each as its own lines */
  const patternLines = () => {
    const out = [];
    let at = 0;
    for (const g of r.groups) {
      if (!g.shown) continue;
      out.push('', g.status + ' (' + g.shown + (g.shown < g.matched ? ' of ' + g.matched : '') + ')');
      for (const row of r.patterns.slice(at, at + g.shown)) out.push(patternLine(row));
      at += g.shown;
    }
    if (!r.counts.shown) {
      out.push('', 'No pattern ' + (narrowed ? 'matches.' : 'to list.'));
      if (noExample) out.push(noExample);
    }
    if (r.truncated) {
      out.push('', 'Cut at ' + count(r.filter.limit, 'line') + ': ' + r.leftOut + ' more ' + (narrowed ? 'matched' : 'not shown') + '. See them with --limit ' + r.counts.matched
        + (r.filter.q.length ? (r.filter.module.length ? ', or narrow the words.' : ', or narrow the words or add --module <id>.')
          : r.filter.module.length ? ', or narrow with --q "<words>".' : ', or narrow with --q "<words>" or --module <id>.')
        /* a phrase of several words was matched word by word: say how to ask for whole phrases only */
        + (r.words && (r.wholePhrases.length || r.partPhrases.length) ? ' With --all-words only the patterns that have every word of a phrase are listed.' : ''));
    }
    return out;
  };
  const standardLines = () => {
    const out = [];
    const printed = new Set(); // the standards whose line is printed
    if (r.standardsInPack === null) out.push('Standards ruled: NOT KNOWN, standards.json could not be read (see the problem below).');
    else if (!r.standardsInPack) out.push('Standards ruled: none recorded.');
    else if (!r.standards.length) out.push('Standards ruled: none touch these patterns (' + r.standardsInPack + ' in the pack; leave out --q and --module to see them).');
    else {
      out.push('Standards ruled' + (narrowed ? ' that touch these patterns (' + r.standards.length + ' of ' + r.standardsInPack + ' in the pack)' : ' (' + r.standards.length + ')')
        + (mine ? ', each with what the catch-up list holds for ' + forModules + ' (listed there = known to be still on the old form, not a new flag)' : '') + ':');
      for (const s of r.standards) {
        out.push(standardLine(s));
        if (s.id) printed.add(s.id);
        if (!mine) continue;
        const under = s.id ? mine.filter((c) => c.newStandard === s.id) : [];
        if (!under.length) out.push('  catch-up for ' + forModules + ': none listed');
        for (const c of under) out.push('  catch-up ' + catchUpLine(c, false));
      }
    }
    /* nothing the list holds for the module is left out: an entry under a standard that is not printed above */
    const rest = mine ? mine.filter((c) => !printed.has(c.newStandard)) : [];
    if (rest.length) {
      out.push('Also on the catch-up list for ' + forModules + ', under a standard that is not listed above (' + rest.length + '):');
      for (const c of rest) out.push('  catch-up ' + catchUpLine(c, true));
    } else if (mine && !(r.standardsInPack && r.standards.length)) out.push('Catch-up list for ' + forModules + ': none listed.'); // no standard line above to say it under
    if (!mine && r.filter.module.length && r.catchUpInPack === null && !wants('catch-up')) out.push('Catch-up list for ' + forModules + ': NOT KNOWN, catch-up.json could not be read (see the problem below).');
    return out;
  };
  const exceptionLines = () => {
    if (r.exceptionsInPack === null) return ['Exceptions recorded: NOT KNOWN, exceptions.json could not be read (see the problem below).'];
    if (r.exceptions === null) return ['Exceptions recorded: ' + (r.exceptionsInPack ? r.exceptionsInPack + ' in the pack (add --module <id> to see a module\'s).' : 'none.')];
    if (!r.exceptions.length) return ['Exceptions recorded for ' + r.filter.module.join(', ') + ': none.'];
    return ['Exceptions recorded for ' + r.filter.module.join(', ') + ' (' + r.exceptions.length + '), each allowed for the check it names (id | screen | check | what | why); never raise that check on it again:'].concat(r.exceptions.map(exceptionLine));
  };

  const catchUpLines = () => {
    if (r.catchUpInPack === null || r.catchUpInPack === undefined) return ['Catch-up listed: NOT KNOWN, catch-up.json could not be read (see the problem below).'];
    if (!mine) return ['Catch-up listed: ' + (r.catchUpInPack ? r.catchUpInPack + ' in the pack (add --module <id> to see a module\'s).' : 'none.')];
    if (!mine.length) return ['Catch-up listed for ' + forModules + ': none.'];
    return ['Catch-up listed for ' + forModules + ' (' + mine.length + '), each known to be still on the old form of a new standard, not a new flag (id | module | still on | new standard | since | designer | note):'].concat(mine.map((c) => catchUpLine(c, true)));
  };

  /* With --q or --module the rulings are few and they bind the review, so they come before the pattern lines, the
   * exceptions first. Without either, every standard of the pack is listed: the patterns stay first. */
  const underStandards = wants('standards') && mine !== null;
  const ownCatchUp = wants('catch-up') && !underStandards ? catchUpLines() : [];
  const rulings = (narrowed
    ? (wants('exceptions') ? exceptionLines() : []).concat(wants('standards') ? standardLines() : [])
    : (wants('standards') ? standardLines() : []).concat(wants('exceptions') ? exceptionLines() : [])).concat(ownCatchUp);
  if (narrowed && rulings.length) lines.push('', ...rulings);
  if (wants('patterns')) lines.push(...patternLines());
  if (!narrowed && rulings.length) lines.push('', ...rulings);
  for (const p of r.problems) lines.push('Problem: ' + p);
  return lines.join('\n') + '\n';
}

function exampleLine(e) {
  if (!isObject(e)) return JSON.stringify(e);
  const source = list(e.source).map((s) => (isObject(s) ? oneLine(s.file) + (s.line === undefined || s.line === null ? '' : ':' + s.line) : oneLine(s))).filter(Boolean);
  const cells = [e.module || 'no module', e.screen || 'no screen', e.route || 'no route', e.selector ? 'selector ' + oneLine(e.selector) : 'no selector', source.length ? source.join(', ') : 'no source'];
  for (const k of Object.keys(e)) if (!['module', 'screen', 'route', 'selector', 'source'].includes(k)) cells.push(k + '=' + (e[k] !== null && typeof e[k] === 'object' ? JSON.stringify(e[k]) : oneLine(e[k])));
  return cells.join(' | ');
}

function renderFull(r) {
  const lines = [];
  for (const p of r.patterns) {
    const status = statusOf(p);
    if (lines.length) lines.push('');
    lines.push(p.id + ' | ' + status + ' | ' + (isText(p.since) ? 'since ' + p.since : 'no date'));
    lines.push('  job: ' + show(p.job));
    lines.push('  standard: ' + show(p.standard));
    lines.push('  numbers: ' + show(p.numbers));
    lines.push('  keywords: ' + show(p.keywords));
    lines.push('  rule: ' + show(p.rule));
    if (p.note !== undefined) lines.push('  note: ' + show(p.note));
    const mine = r.standards.filter((s) => s.patternId === p.id);
    for (const s of mine) lines.push('  replaces: ' + (s.replaces || 'nothing') + ' (' + [s.id || 'no id', s.date || 'no date', confirmedText(s)].join(', ') + ')');
    if (status === 'new-standard' && !mine.length) lines.push('  replaces: not recorded in standards.json');
    for (const s of r.standards.filter((x) => x.replaces === p.id)) {
      lines.push('  replaced by: ' + (s.patternId || 'no pattern') + ' (' + [s.id || 'no id', s.date || 'no date', confirmedText(s)].join(', ') + ')' + (isText(s.behaviour) ? ': ' + oneLine(s.behaviour) : ''));
    }
    for (const k of Object.keys(p)) {
      if (['id', 'status', 'since', 'job', 'standard', 'numbers', 'keywords', 'rule', 'note', 'examples'].includes(k)) continue;
      lines.push('  ' + k + ': ' + show(p[k]));
    }
    const examples = list(p.examples);
    lines.push('  examples (' + examples.length + '), each: module | screen | route | selector | source' + (examples.length ? '' : ': none'));
    for (const e of examples) lines.push('    ' + exampleLine(e));
  }
  if (r.notFound.length) {
    lines.push('');
    for (const n of r.notFound) lines.push('No pattern has the id "' + n.id + '".' + (n.closest.length ? ' Closest: ' + n.closest.join(', ') + '.' : ''));
  }
  if (r.notUsed && r.notUsed.length) lines.push('', '--id shows whole patterns, so ' + r.notUsed.join(', ') + (r.notUsed.length === 1 ? ' was' : ' were') + ' not used.');
  for (const p of r.problems) lines.push('Problem: ' + p);
  return lines.join('\n') + '\n';
}

/* ── command line ───────────────────────────────────────────────────────────────────────────────────── */
function checkArgs(args) {
  const unknown = Object.keys(args).filter((k) => k !== '_' && !FLAGS.includes(k));
  if (unknown.length) throw lib.problem('Unknown flag --' + unknown[0] + '. This tool takes ' + FLAGS.map((f) => '--' + f).join(', ') + '.');
  if (args._.length) throw lib.problem('Did not understand "' + args._.join(' ') + '". A phrase with spaces needs quotes: --q "row click, empty".');
}

/** --only patterns,standards,exceptions,catch-up → those sections in their fixed order; null when --only is not
 *  given. The singular is taken too, and "catchup". A name that is no section is refused. */
function onlyArg(value) {
  if (value === undefined) return null;
  const asked = [];
  for (const raw of value === true ? [] : commaList(value)) {
    const word = raw.toLowerCase() === 'catchup' ? 'catch-up' : raw.toLowerCase();
    const section = SECTIONS.includes(word) ? word : SECTIONS.includes(word + 's') ? word + 's' : null;
    if (!section) throw lib.problem('--only takes ' + SECTIONS.join(', ') + ' (commas for several); got "' + raw + '"');
    asked.push(section);
  }
  if (!asked.length) throw lib.problem('--only needs one or more of ' + SECTIONS.join(', '));
  return SECTIONS.filter((s) => asked.includes(s));
}

if (require.main === module) {
  lib.run(() => {
    const args = lib.parseArgs();
    checkArgs(args);
    const pack = lib.resolvePack(args);
    const opts = { phrases: [], allWords: false, modules: [], statuses: null, ids: null, limit: lib.intArg(args.limit, DEFAULT_LIMIT, 'limit', 1), only: onlyArg(args.only) };
    if (args.id !== undefined) {
      opts.ids = args.id === true ? [] : commaList(args.id);
      if (!opts.ids.length) throw lib.problem('--id needs one or more pattern ids, for example --id P-row-click-preview');
    }
    if (args.q !== undefined) {
      opts.phrases = args.q === true ? [] : parsePhrases(args.q);
      if (!opts.phrases.length) throw lib.problem('--q has no phrase in it. Give one or more phrases separated by commas, for example --q "row click, empty". Leave --q out to list every pattern.');
    }
    if (args['all-words'] !== undefined) {
      if (args['all-words'] !== true) throw lib.problem('--all-words takes no value; got "' + args['all-words'] + '". Put the words in --q "<words>".');
      if (!opts.phrases.length && args.id === undefined) throw lib.problem('--all-words changes how --q matches, so it needs --q "<words>".');
      opts.allWords = true;
    }
    if (args.module !== undefined) {
      opts.modules = args.module === true ? [] : commaList(args.module);
      if (!opts.modules.length) throw lib.problem('--module needs a module id, for example --module members');
    }
    if (args.status !== undefined) {
      opts.statuses = args.status === true ? [] : commaList(args.status);
      if (!opts.statuses.length) throw lib.problem('--status needs one or more of ' + KNOWN_STATUSES.join(', '));
    }
    const result = lookup(pack, opts);
    if (result.mode === 'full') result.notUsed = ['q', 'all-words', 'module', 'status', 'limit', 'only'].filter((k) => args[k] !== undefined).map((k) => '--' + k);
    if (args.json !== undefined) { lib.print(result); return; }
    process.stdout.write(result.mode === 'full' ? renderFull(result) : renderList(result));
  });
}

module.exports = { lookup, parsePhrases, phraseScore, wordScore, fieldsOf, formsOf, closestIds, renderList, renderFull };
