'use strict';
/* page-look: opens the review page of one run and looks at it once, the way its reader will.
 *
 *   node page-look.cjs --pack <pack> --run <runId> [--flags D-001,T-005] [--first 3] [--theme light|dark|both]
 *
 * Run it after page.cjs has built reviews/<runId>/review.html. In one go it answers what a reviewer checks before
 * handing the page over: is the worst flag first, did every picture load, has every picture its box, do the counts
 * at the top agree with the cards below, did the page run without an error. No script of your own is needed.
 *
 * WHAT IT OPENS
 *   Only reviews/<runId>/review.html, from disk. The product is never opened and no network is needed: anything the
 *   page asks of the network is refused and listed in "networkAsked" (a review page should ask for nothing).
 *   The browser comes the way capture.cjs gets it: open.json "browserModule" (a file relative to the product source,
 *   pack.json source.root, that exports { chromium, launchOptions }) when given, otherwise require('playwright').
 *   "launchOptions" may be a function (it is called with the options this script needs, and what it returns is
 *   used) or a plain object (this script's options are laid over it). A pack with no open.json gets
 *   require('playwright').
 *
 * WHAT IT DOES
 *   1. Opens the page in a 1440 x 900 window.
 *   2. Scrolls the whole page once, top to bottom, and waits for the pictures. A review page loads a picture only
 *      when it comes near the window, so a page read without scrolling reports nearly all of them as not loaded.
 *   3. Reads the page as it stands and prints one JSON object.
 *   4. Saves pictures for a person or a reviewer to open, in reviews/<runId>/check/:
 *        page-top-<theme>.png        the top of the page, down to the end of the pinned bar: what was reviewed, the
 *                                    counts, the filters
 *        page-<flagId>-<theme>.png   one whole flag card, however tall, with 12 px of the page around it: its words,
 *                                    its pictures with their boxes, the ruling buttons
 *      Each is taken with the page at its top, so the pinned bar never lies over a card. A character in a flag id
 *      that a file name cannot carry is written as "_". A card taller than 12000 px is cut there, and a card the
 *      page is hiding is not pictured; "notes" says so.
 *
 * WHICH CARDS ARE LOOKED AT
 *   nothing given     the first 3 cards, in the order the page shows them
 *   --first N         the first N instead (0 = no card, only the top)
 *   --flags id,id     those cards instead of the first 3 (without it: the first 3, and the first card that holds
 *                     another reviewer's flag)
 *   both              the first N and the named ones
 *   An id the page does not hold is named in "notOnThePage" and in "problems" (exit code 1); the rest is still done.
 *
 * THEME
 *   --theme light (default) | dark | both. The page follows the browser's own light or dark setting
 *   (prefers-color-scheme), so that setting is what this script switches; nothing on the page is changed. (The page
 *   also obeys data-theme="light" | "dark" on <html>, for a host that sets it. This script does not use that.)
 *   "both" saves every picture twice. The page is opened, scrolled and read once, whatever the theme. After each
 *   switch the page's background is read: a theme that did not show is a problem, not a picture with a wrong name.
 *
 * HOW THE PAGE IS READ  (the structure page-template.html gives it)
 *   a flag card    article.flag, its id in data-id; a soft flag carries the class is-soft
 *   its pictures   every <img> in the card. Each sits in a .pane named by its .pane-title ("Where it appears",
 *                  "The standard it is compared against", "A connected place"), as one of:
 *                    .shot.crop    a piece of the screenshot with the box drawn on it (the box is a .mark)
 *                    .shot.whole   the whole screenshot, no box. A .shot-note beside it is the page's own reason;
 *                                  no note means the flag named no box for that picture
 *                    .no-shot      no picture at all, with the page's own words for why
 *   the counts     #summary: one .sum block for each .sum-label ("Flags", "By reviewer", "By check", "By tag"), the
 *                  big number in .sum-big, the rows in .sum-row; and the pinned bar's "0 of N ruled" in #progress
 *   the groups     section.reviewer[data-reviewer], and section.group[data-group="change" | "before"] when the review
 *                  tells what the change caused from what was already there
 *   A picture is "loaded" when the browser has it whole and it has a size, "failed" when the browser gave up on it,
 *   "still waiting" when it never started or never finished. A picture in a part of the page that is not drawn
 *   (hidden by a filter) is counted apart as "hidden" and is never a failure.
 *
 * WHAT IT PRINTS  (JSON; a list of short values is kept on one line)
 *   { ok, problems, notes, run, page, bytes,
 *     flags:    { cards, first, ids, joined }    ids in the order the page shows them; "first" = the first card's id and title;
 *                                                "joined" = each card that holds the other reviewer's flag, and its place
 *     counts:   { match, summaryFlags, cards, compared, differences }
 *                                                what the summary says against what the cards show: the total, soft flags,
 *                                                from this change / already there, by reviewer, by check, by tag, the bar
 *     pictures: { count, loaded, notLoaded, notLoadedIn, withBox, withoutBox, withoutBoxIn, noPictureIn }
 *                                                notLoadedIn = ids of the cards holding a picture that did not load
 *                                                withoutBoxIn / noPictureIn = card id → which picture, and the page's words
 *                                                also, only when there are any: notLoadedOutsideCards (which part of
 *                                                the page), hidden (how many were not drawn)
 *     pageErrors, consoleErrors, networkAsked,   errors the page threw · errors it logged · addresses it asked for (refused)
 *     looked:   [{ id, position, pictures, loaded, boxes, files }],
 *     saved:    { folder, files },               this look's pictures; older ones stay in the folder until taken again
 *     notOnThePage, themes, browser, ms }
 *   When the page is missing, only { ok, problems, notes, run, page } is printed.
 *
 * EXIT CODE
 *   0 when nothing is wrong. 1, with the reason in "problems" in plain words, when a picture did not load, the page
 *   threw an error, the page is missing or is not a review page, a flag asked for is not on the page, or a theme
 *   asked for did not show. An error the page only logged, counts that differ, a picture without a box and an
 *   address asked of the network are reported ("consoleErrors", "counts", "pictures", "networkAsked", "notes") and
 *   leave the exit code at 0: read them.
 *   A wrong argument, a missing pack, a run id that could name a folder outside the pack's reviews/, an open.json
 *   that cannot be read, or a browser that cannot be found or started stops the script: a plain message on stderr,
 *   exit code 1, no JSON, nothing written.
 *
 * WHAT IT WRITES
 *   PNG files inside reviews/<runId>/check/, and nothing else, anywhere. A check folder that is really a link to
 *   somewhere outside the run is refused before the browser starts.
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const lib = require('./lib.cjs');

const WINDOW = { width: 1440, height: 900 };
const THEMES = ['light', 'dark'];
const DEFAULT_FIRST = 3;
const MAX_PICTURE_HEIGHT = 12000;
const ROOM = 12;      // page shown around a card in its picture, so the card's own edge can be seen (less than the gap above a card)
const KEEP = 20;      // at most this many errors or addresses of one kind are printed
const LOCAL = /^(file|blob|data|about):/i;

const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '\u2026' : s);
const firstLine = (e) => String((e && e.message) || e).replace(/\u001b\[[0-9;]*m/g, '').split('\n').map((s) => s.trim()).filter(Boolean)[0] || 'unknown error';
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** JSON as lib.print writes it, except that a list of short plain values stays on one line (25 flag ids: one line, not 27). */
function printShort(value) {
  const plain = '(?:"(?:[^"\\\\\\n]|\\\\.){0,40}"|-?\\d+(?:\\.\\d+)?|true|false|null)';
  const list = new RegExp('\\[\\n\\s+' + plain + '(?:,\\n\\s+' + plain + ')*\\n\\s+\\]', 'g');
  process.stdout.write(JSON.stringify(value, null, 2).replace(list, (m) => m.replace(/\n\s+/g, ' ').replace(/^\[ /, '[').replace(/ \]$/, ']')) + '\n');
}

/* ── arguments ──────────────────────────────────────────────────────────────────────────────────────── */
function themesOf(value) {
  if (value === undefined) return ['light'];
  if (value === 'both') return THEMES.slice();
  if (THEMES.includes(value)) return [value];
  throw lib.problem(`--theme is light, dark or both; got ${value === true ? 'nothing' : `"${value}"`}`);
}

/** The ids given to --flags, in the order given; null when --flags was not used. */
function flagList(value) {
  if (value === undefined) return null;
  const ids = value === true ? [] : [...new Set(String(value).split(',').map((s) => s.trim()).filter(Boolean))];
  if (!ids.length) throw lib.problem('--flags needs the flag ids, separated by commas: --flags D-001,T-005');
  return ids;
}

/* ── the browser: the route capture.cjs takes ───────────────────────────────────────────────────────── */
function loadBrowser(pack) {
  const read = lib.tryReadJson(lib.packFile(pack, 'open.json'));
  if (read.exists && !read.ok) throw lib.problem(read.error);
  const open = read.ok && read.value && typeof read.value === 'object' ? read.value : {};
  if (open.browserModule !== undefined && open.browserModule !== null) {
    const why = lib.relativePathProblem(open.browserModule);
    if (why) throw lib.problem(`open.json "browserModule" ${why}.`);
    const root = lib.resolveRoot(pack);
    if (!root.root) throw lib.problem(`open.json names a "browserModule", which is found from the product source, but ${root.why}.`);
    const file = path.resolve(root.root, open.browserModule);
    if (!fs.existsSync(file)) throw lib.problem(`open.json "browserModule" was not found in the product source: ${open.browserModule}`);
    const mod = require(file);
    if (!mod || !mod.chromium) throw lib.problem(`open.json "browserModule" (${open.browserModule}) does not export "chromium".`);
    const given = mod.launchOptions;
    const options = typeof given === 'function'
      ? (extra) => given.call(mod, extra) || extra
      : (extra) => Object.assign({}, given && typeof given === 'object' ? given : {}, extra);
    return { chromium: mod.chromium, options, from: open.browserModule };
  }
  try {
    return { chromium: require('playwright').chromium, options: (extra) => extra, from: 'playwright' };
  } catch (e) {
    throw lib.problem('No browser to drive: the pack\'s open.json gives no "browserModule" (or the pack has no open.json), and "playwright" is not installed where this script can load it.');
  }
}

/* ── the one folder this script writes into ─────────────────────────────────────────────────────────── */
/** A path with every link in it followed. A part that does not exist yet is kept as it was written. */
function realPath(p) {
  const rest = [];
  let cur = path.resolve(p);
  for (;;) {
    try { return path.join(fs.realpathSync.native(cur), ...rest); } catch (e) {
      const up = path.dirname(cur);
      if (up === cur) return path.resolve(p);
      rest.unshift(path.basename(cur));
      cur = up;
    }
  }
}

/** Stops unless reviews/<runId>/check really is inside this run's own folder, links followed, and is a folder if it is there. */
function assertCheckFolder(pack, runId, folder) {
  const home = path.join(realPath(pack), 'reviews', String(runId));
  const real = realPath(folder);
  if (!lib.isInside(home, real) || real === home) {
    throw lib.problem(`Refusing to save pictures: ${lib.toPosix(folder)} is really ${lib.toPosix(real)}, which is outside this run's folder (reviews/${runId}/). Nothing was written.`);
  }
  if (fs.existsSync(folder) && !fs.statSync(folder).isDirectory()) {
    throw lib.problem(`Cannot save pictures: reviews/${runId}/check is a file, and this script keeps its pictures in a folder of that name. Nothing was written.`);
  }
}

/* ── inside the page ────────────────────────────────────────────────────────────────────────────────── */
/* These three run in the browser, so each stands alone: nothing outside its own body is in reach. */

/** Scrolls the page from top to bottom once, a window at a time, waits for the pictures, and goes back to the top. */
async function scrollOnce(waitMs) {
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const drawn = (el) => el.getClientRects().length > 0;
  const waiting = () => [...document.images].filter((img) => drawn(img) && !img.complete);
  const settle = async (ms) => { for (const end = Date.now() + ms; waiting().length && Date.now() < end;) await pause(100); };
  const root = document.scrollingElement || document.documentElement;
  for (let y = 0, steps = 0; ; steps++) {
    window.scrollTo(0, y);
    await frame();
    await pause(30);
    const last = root.scrollHeight - window.innerHeight;
    if (y >= last || steps > 3000) break;
    y = Math.min(y + Math.max(200, Math.floor(window.innerHeight * 0.75)), last);
  }
  await settle(waitMs);
  /* a picture still waiting gets one visit of its own (it may sit in a panel that scrolls inside the page) */
  const late = waiting();
  for (const img of late) { img.scrollIntoView({ block: 'center', inline: 'center' }); await frame(); await pause(60); }
  if (late.length) await settle(Math.min(waitMs, 4000));
  window.scrollTo(0, 0);
  await frame();
}

/** The page as it stands: its cards, their pictures and boxes, the summary's own counts. */
function readPage() {
  const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const ownText = (el) => (el ? [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim() : '');
  const num = (el) => { const m = /\d+/.exec(text(el)); return m ? Number(m[0]) : null; };
  const drawn = (el) => el.getClientRects().length > 0;
  const stateOf = (img) => (!drawn(img) ? 'hidden' : !img.complete ? 'waiting' : img.naturalWidth > 0 ? 'loaded' : 'failed');
  const cards = [...document.querySelectorAll('article.flag')].map((card) => {
    const sub = text(card.querySelector('.flag-sub')).split(' \u00B7 ');
    const reviewer = card.closest('section.reviewer');
    const group = card.closest('section.group');
    return {
      id: card.dataset.id || '',
      title: text(card.querySelector('.flag-title')),
      soft: card.classList.contains('is-soft'),
      check: sub.length > 1 ? sub[1] : '',
      tags: [...card.querySelectorAll('.chip.tag')].map(text),
      reviewer: reviewer ? reviewer.dataset.reviewer || '' : '',
      by: card.dataset.by || (reviewer ? reviewer.dataset.reviewer || '' : ''),
      group: group ? group.dataset.group || '' : '',
      images: [...card.querySelectorAll('img')].map(stateOf),
      boxes: card.querySelectorAll('.shot .mark').length,
      holds: [...card.querySelectorAll('.also')].map((a) => text(a.querySelector('p b'))).filter(Boolean),
      slots: [...card.querySelectorAll('.pane')].map((pane) => {
        const shot = pane.querySelector('.shot');
        const none = pane.querySelector('.no-shot');
        const says = none ? [...none.children].map(text).filter(Boolean).join(': ') : [...pane.querySelectorAll('.shot-note')].map(text).filter(Boolean).join(' ');
        return { name: ownText(pane.querySelector('.pane-title')), kind: shot ? (shot.querySelector('.mark') ? 'box' : 'whole') : none ? 'none' : 'words', says };
      }),
    };
  });
  const elsewhere = [...document.querySelectorAll('img')].filter((img) => !img.closest('article.flag')).map((img) => {
    const home = img.closest('section[id], dialog[id]');
    return { state: stateOf(img), where: home ? home.id : 'the page' };
  });
  const summary = [...document.querySelectorAll('#summary .sum')].map((sum) => ({
    label: text(sum.querySelector('.sum-label')),
    big: sum.querySelector('.sum-big') ? num(sum.querySelector('.sum-big')) : null,
    sub: text(sum.querySelector('.sum-sub')),
    rows: [...sum.querySelectorAll('.sum-row')].map((row) => [text(row.querySelector('span')), num(row.querySelector('b'))]),
  }));
  return {
    isReviewPage: !!document.getElementById('flags') && !!document.getElementById('summary'),
    heading: text(document.getElementById('feature')),
    cards, elsewhere, summary,
    progress: text(document.getElementById('progress')),
  };
}

/** Where a picture is to be taken, measured from the page's top-left corner: the top of the page, or one card. */
async function placeOf(id) {
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  window.scrollTo(0, 0);
  await frame();
  const root = document.documentElement;
  const page = { width: Math.max(root.scrollWidth, root.clientWidth), height: Math.max(root.scrollHeight, root.clientHeight) };
  const background = getComputedStyle(document.body).backgroundColor;
  if (id === null) {
    const bar = document.querySelector('.bar');
    const bottom = bar && bar.getClientRects().length ? bar.getBoundingClientRect().bottom + window.scrollY : window.innerHeight;
    return { page, background, x: 0, y: 0, width: page.width, height: bottom };
  }
  const card = [...document.querySelectorAll('article.flag')].find((el) => el.dataset.id === id);
  if (!card || !card.getClientRects().length) return { page, background, missing: true };
  /* a picture that has loaded is decoded before the camera goes off, so none is caught half drawn */
  await Promise.all([...card.querySelectorAll('img')].map((img) => (img.complete && img.naturalWidth > 0 && img.decode ? img.decode().catch(() => {}) : null)));
  await frame();
  const r = card.getBoundingClientRect();
  return { page, background, x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
}

/* ── reading what came back ─────────────────────────────────────────────────────────────────────────── */
/** What the summary says against what the cards show. */
function compareCounts(read) {
  const cards = read.cards;
  const compared = [];
  const differences = [];
  const block = (label) => read.summary.find((s) => s.label.toLowerCase() === label) || null;
  const check = (what, says, shows) => { if (says !== shows) differences.push(`${what}: the summary says ${says}, the cards show ${shows}`); };
  const tally = (names) => names.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map());
  /* a block of rows against a tally of the cards, both ways: a name only the summary has, and one only the cards have */
  const rowsAgainst = (label, what, shown) => {
    const b = block(label);
    if (!b) return;
    compared.push(what);
    const said = new Map();
    b.rows.forEach(([name, n]) => said.set(name, (said.get(name) || 0) + (n || 0)));
    for (const name of new Set([...said.keys(), ...shown.keys()])) check(`${what}, ${name}`, said.get(name) || 0, shown.get(name) || 0);
  };

  const flags = block('flags');
  const summaryFlags = flags && flags.big !== null ? flags.big : null;
  if (summaryFlags !== null) {
    compared.push('flags');
    check('flags', summaryFlags, cards.length);
    const soft = /^no soft flags/i.test(flags.sub) ? 0 : /^\d+/.test(flags.sub) ? Number(/^\d+/.exec(flags.sub)[0]) : null;
    if (soft !== null) { compared.push('soft flags'); check('soft flags', soft, cards.filter((c) => c.soft).length); }
    for (const [name, n] of flags.rows) {
      const group = /^from this change/i.test(name) ? 'change' : /^already there/i.test(name) ? 'before' : null;
      if (!group || n === null) continue;
      compared.push(name.toLowerCase());
      check(name.toLowerCase(), n, cards.filter((c) => c.group === group).length);
    }
  }
  const reviewers = block('by reviewer');
  if (reviewers) {
    compared.push('by reviewer');
    /* a card that holds the other reviewer's flag is counted under "Both reviewers", never under one of them */
    const joined = (c) => !!(c.holds && c.holds.length);
    for (const [name, n] of reviewers.rows) {
      const who = name.toLowerCase();
      check(`by reviewer, ${name}`, n || 0, who.startsWith('both') ? cards.filter(joined).length : cards.filter((c) => !joined(c) && c.by === who).length);
    }
  }
  rowsAgainst('by check', 'by check', tally(cards.map((c) => c.check)));
  rowsAgainst('by tag', 'by tag', tally(cards.flatMap((c) => c.tags)));
  const of = /\bof\s+(\d+)/.exec(read.progress);
  if (of) { compared.push('the pinned bar'); check('the pinned bar ("of N ruled")', Number(of[1]), cards.length); }
  return { match: compared.length ? differences.length === 0 : null, summaryFlags, cards: cards.length, compared, differences };
}

/** "light" or "dark", from a background colour as the browser reports it; null when it cannot be told. */
function shadeOf(colour) {
  const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(String(colour));
  return m ? ((Number(m[1]) * 299 + Number(m[2]) * 587 + Number(m[3]) * 114) / 1000 >= 128 ? 'light' : 'dark') : null;
}

function finish(out) {
  out.ok = out.problems.length === 0;
  printShort(out);
  if (!out.ok) process.exitCode = 1;
}

async function main() {
  const started = Date.now();
  const args = lib.parseArgs();
  const pack = lib.resolvePack(args);
  const dir = lib.runDir(pack, args.run);
  const runId = String(args.run);
  const themes = themesOf(args.theme);
  const named = flagList(args.flags);
  const first = lib.intArg(args.first, named ? 0 : DEFAULT_FIRST, 'first', 0);
  const pageFile = path.join(dir, 'review.html');
  const checkDir = path.join(dir, 'check');
  const out = { ok: false, problems: [], notes: [], run: runId, page: lib.toPosix(pageFile) };

  if (!fs.existsSync(dir)) {
    out.problems.push(`The page is missing: this run has no folder (reviews/${runId}/ is not in the pack).`);
    return finish(out);
  }
  if (!fs.existsSync(pageFile) || !fs.statSync(pageFile).isFile()) {
    out.problems.push(`The page is missing: reviews/${runId}/review.html is not there. Build it first: node page.cjs --pack <pack> --run ${runId}`);
    return finish(out);
  }
  out.bytes = fs.statSync(pageFile).size;
  assertCheckFolder(pack, runId, checkDir);

  const driver = loadBrowser(pack);
  const pageErrors = [];
  const consoleErrors = [];
  const networkAsked = [];
  const saved = [];
  const save = (name, bytes) => {
    const file = path.join(checkDir, name);
    if (!lib.isInside(checkDir, file) || path.dirname(file) !== checkDir) throw lib.problem(`Refusing to write outside reviews/${runId}/check/: ${name}`);
    lib.writeBytes(pack, file, bytes);
    saved.push(name);
    return name;
  };
  /** A flag id as a file name can carry it, and never the same for two cards ("top" is the top of the page). */
  const stems = new Set(['top']);
  const stemFor = (id) => {
    const safe = String(id).replace(/[^A-Za-z0-9._-]/g, '_') || '_';
    let stem = safe;
    for (let n = 2; stems.has(stem.toLowerCase()); n++) stem = `${safe}_${n}`;
    stems.add(stem.toLowerCase());
    return stem;
  };

  let read = null;
  let looked = [];
  let notOnThePage = [];
  let browser;
  try {
    browser = await driver.chromium.launch(driver.options({ headless: true }));
  } catch (e) {
    throw lib.problem(`The browser could not be started (it came from ${driver.from}): ${firstLine(e)}`
      + (driver.from === 'playwright' ? '\nA pack whose open.json names a "browserModule" tells this script where the browser is; without one, Playwright\'s own browser must be installed.' : ''));
  }
  try {
    const context = await browser.newContext({ viewport: WINDOW, deviceScaleFactor: 1, colorScheme: themes[0] });
    /* the page is a file on disk: whatever else it asks for is refused, and kept to be reported */
    await context.route((url) => !LOCAL.test(url.href), (route) => {
      if (networkAsked.length < KEEP) networkAsked.push(short(route.request().url(), 200));
      return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => { if (pageErrors.length < KEEP) pageErrors.push(short(firstLine(e), 300)); });
    page.on('console', (m) => { if (m.type() === 'error' && consoleErrors.length < KEEP) consoleErrors.push(short(firstLine(m.text()), 300)); });
    try {
      await page.goto(pathToFileURL(pageFile).href, { waitUntil: 'load', timeout: 60000 });
    } catch (e) {
      throw lib.problem(`The page could not be opened: ${firstLine(e)}`);
    }
    await page.evaluate(scrollOnce, 10000);
    read = await page.evaluate(readPage);

    /* which cards to look at: the first N, then the named ones, each once, in page order */
    const ids = read.cards.map((c) => c.id);
    const wanted = new Set(ids.slice(0, first));
    /* one card that holds another reviewer's flag is always looked at: it is the card most likely to read oddly */
    const joinedCard = read.cards.find((c) => c.holds && c.holds.length);
    if (joinedCard && !named) wanted.add(joinedCard.id);
    notOnThePage = (named || []).filter((id) => !ids.includes(id));
    (named || []).filter((id) => ids.includes(id)).forEach((id) => wanted.add(id));
    const toLook = ids.filter((id, i) => wanted.has(id) && ids.indexOf(id) === i);

    looked = toLook.map((id) => {
      const card = read.cards[ids.indexOf(id)];
      return { id, stem: stemFor(id), position: ids.indexOf(id) + 1, pictures: card.images.filter((s) => s !== 'hidden').length, loaded: card.images.filter((s) => s === 'loaded').length, boxes: card.boxes, files: [] };
    });

    const snap = async (place) => {
      const x = Math.max(0, Math.floor(place.x));
      const y = Math.max(0, Math.floor(place.y));
      const width = Math.min(Math.ceil(place.x + place.width), place.page.width) - x;
      const height = Math.min(Math.ceil(place.y + place.height), place.page.height, y + MAX_PICTURE_HEIGHT) - y;
      if (width < 1 || height < 1) return null;
      return page.screenshot({ fullPage: true, clip: { x, y, width, height } });
    };
    if (read.isReviewPage) {
      for (const theme of themes) {
        await page.emulateMedia({ colorScheme: theme });
        const top = await page.evaluate(placeOf, null);
        const shade = shadeOf(top.background);
        if (shade && shade !== theme) {
          out.problems.push(`The ${theme} theme did not show: with the browser set to ${theme}, the page's background is ${top.background}, which is ${shade}. No ${theme} picture was saved.`);
          continue;
        }
        const topBytes = await snap(Object.assign(top, { height: top.height + ROOM }));
        if (topBytes) save(`page-top-${theme}.png`, topBytes);
        for (const row of looked) {
          const place = await page.evaluate(placeOf, row.id);
          if (place.missing) { if (!row.notDrawn) { row.notDrawn = true; out.notes.push(`Card ${row.id} is on the page but not drawn (hidden), so no picture of it was taken.`); } continue; }
          const bytes = await snap({ page: place.page, x: place.x - ROOM, y: place.y - ROOM, width: place.width + ROOM * 2, height: place.height + ROOM * 2 });
          if (!bytes) continue;
          if (place.height + ROOM * 2 > MAX_PICTURE_HEIGHT && !row.cut) { row.cut = true; out.notes.push(`Card ${row.id} is taller than ${MAX_PICTURE_HEIGHT} px; its picture stops there.`); }
          row.files.push(save(`page-${row.stem}-${theme}.png`, bytes));
        }
      }
    }
    await context.close().catch(() => {});
  } finally {
    await browser.close().catch(() => {});
  }

  /* ── the report ── */
  const cards = read.cards;
  const ids = cards.map((c) => c.id);
  if (!read.isReviewPage) out.problems.push('This file is not a review page: it has no flags area and no summary. No picture was saved. Build the page again with page.cjs.');
  if (read.isReviewPage && !cards.length && read.heading) out.notes.push(`The page holds no flag card. Its heading reads: "${short(read.heading, 120)}".`);

  const inCards = cards.flatMap((c) => c.images);
  const all = inCards.concat(read.elsewhere.map((e) => e.state));
  const count = (list, state) => list.filter((s) => s === state).length;
  const bad = (list) => count(list, 'failed') + count(list, 'waiting');
  const slots = cards.flatMap((c) => c.slots.map((s) => Object.assign({ card: c.id }, s)));
  const perCard = (kind) => {
    const map = {};
    slots.filter((s) => s.kind === kind).forEach((s) => {
      const line = (s.name || 'A picture') + (s.says ? ': ' + short(s.says, 200) : '');
      map[s.card] = map[s.card] ? map[s.card] + '; ' + line : line;
    });
    return map;
  };
  const pictures = {
    count: all.length - count(all, 'hidden'),
    loaded: count(all, 'loaded'),
    notLoaded: bad(all),
    notLoadedIn: cards.filter((c) => bad(c.images) > 0).map((c) => c.id),
    withBox: slots.filter((s) => s.kind === 'box').length,
    withoutBox: slots.filter((s) => s.kind === 'whole').length,
    withoutBoxIn: perCard('whole'),
    noPictureIn: perCard('none'),
  };
  const outside = read.elsewhere.filter((e) => e.state === 'failed' || e.state === 'waiting');
  if (outside.length) pictures.notLoadedOutsideCards = [...new Set(outside.map((e) => e.where))];
  if (count(all, 'hidden')) {
    pictures.hidden = count(all, 'hidden');
    out.notes.push(`${plural(pictures.hidden, 'picture sits', 'pictures sit')} in a part of the page that is not drawn, so ${pictures.hidden === 1 ? 'it was' : 'they were'} not checked.`);
  }
  if (pictures.notLoaded) {
    const failed = count(all, 'failed');
    const waiting = count(all, 'waiting');
    out.problems.push(`${pictures.notLoaded} of ${plural(pictures.count, 'picture', 'pictures')} did not load after the whole page was scrolled`
      + ` (${[failed ? `${failed} failed: the browser could not read the picture` : '', waiting ? `${waiting} still waiting: loading never finished` : ''].filter(Boolean).join('; ')}).`
      + (pictures.notLoadedIn.length ? ` In ${plural(pictures.notLoadedIn.length, 'card', 'cards')}: ${pictures.notLoadedIn.join(', ')}.` : '')
      + (outside.length ? ` Outside the cards, in: ${pictures.notLoadedOutsideCards.join(', ')}.` : ''));
  }
  if (pageErrors.length) out.problems.push(`The page threw ${plural(pageErrors.length, 'error', 'errors')} while it ran. The first: ${pageErrors[0]}`);
  if (notOnThePage.length) out.problems.push(`${plural(notOnThePage.length, 'flag asked for is', 'flags asked for are')} not on the page: ${notOnThePage.join(', ')}. The page holds: ${ids.join(', ') || 'no flag'}.`);

  const counts = compareCounts(read);
  if (counts.match === false) out.notes.push(`The counts at the top of the page differ from its cards in ${plural(counts.differences.length, 'place', 'places')}: see "counts".`);
  if (counts.match === null && read.isReviewPage) out.notes.push('The page shows no count of flags in its summary, so nothing was compared with the cards.');
  if (consoleErrors.length) out.notes.push(`The page logged ${plural(consoleErrors.length, 'error', 'errors')}: see "consoleErrors".`);
  if (networkAsked.length) out.notes.push(`The page asked the network for ${plural(networkAsked.length, 'address', 'addresses')}; each was refused. A review page should need none: see "networkAsked".`);

  const firstCard = cards[0];
  Object.assign(out, {
    flags: {
      cards: cards.length, first: firstCard ? `${firstCard.id}: ${short(firstCard.title, 120)}` : null, ids,
      joined: cards.filter((c) => c.holds && c.holds.length).map((c) => `${c.id} holds ${c.holds.join(', ')} (card ${ids.indexOf(c.id) + 1})`),
    },
    counts,
    pictures,
    pageErrors,
    consoleErrors,
    networkAsked,
    looked: looked.map((r) => ({ id: r.id, position: r.position, pictures: r.pictures, loaded: r.loaded, boxes: r.boxes, files: r.files })),
    saved: { folder: lib.toPosix(checkDir), files: saved },
    notOnThePage,
    themes,
    browser: driver.from,
    ms: Date.now() - started,
  });
  finish(out);
}

if (require.main === module) lib.run(main);
