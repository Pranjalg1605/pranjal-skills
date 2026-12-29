'use strict';
/* capture: opens the running product and takes the pictures a review marks its flags on.
 *
 *   node capture.cjs --pack <pack> --run <runId> --steps <steps.json> [--fresh] [--forget id,id] [--only id,id] [--concurrency 3] [--headed] [--lines]
 *   node capture.cjs --pack <pack> --run <runId> --forget id,id [--lines]
 *
 * Reads <pack>/open.json (how to open the product), reviews/<runId>/input.json (the address each side of the review
 * runs at) and a steps file (which pictures to take). Writes, inside reviews/<runId>/:
 *   shots/<id>.png   the picture, clean
 *   check/<id>.png   the same picture with its boxes drawn on it, for whoever checks them (only when it has boxes)
 *   shots.json       one entry per picture
 * A picture's "id" is any name made of letters, digits, dot, dash and underscore: a flag's id, or a free name for a
 * picture no flag points at.
 *
 * A picture in the steps file. Only "id" and "url" are needed:
 *   { "id", "url", "side", "baseUrl", "persona", "theme", "actions": [...], "clip", "boxes": [...],
 *     "viewport": { "width", "height" }, "scroll": false }
 *   "persona" left out = pack.json "basePersona" · "theme" left out = the first of pack.json "themes".
 *
 * A. WHICH COPY A PICTURE IS OF  ("side")
 *   "side" says what the picture is a picture of. Left out, it is "ours".
 *     "ours"       the improved design
 *     "given"      the design that was handed over
 *     "standard"   the product as the pack recorded it: the approved example shown beside a flag
 *   The address an "ours" or a "given" picture is taken from is the first of these that is there:
 *     1. the picture's own "baseUrl"          (null, "" or left out = it has none)
 *     2. input.json  <side>."baseUrl"         (null = that side runs at the pack's own address)
 *     3. open.json   "baseUrl"
 *   A "standard" picture is ALWAYS taken from open.json "baseUrl", whatever input.json says. It cannot have a
 *   "baseUrl" of its own: one that does is not taken.
 *   Example: open.json says http://localhost:3000; input.json says ours.baseUrl "http://localhost:3001" and
 *   given.baseUrl "http://localhost:3002". A picture with no "side" is taken from :3001, a "given" one from :3002, a
 *   "standard" one from :3000.
 *   Every entry in shots.json carries "side", "baseUrl" (the address really used) and "baseUrlFrom" ("steps",
 *   "input.json" or "open.json"). The printed summary lists, per address, how many pictures were taken from it and of
 *   which side ("addresses": pictures, saved, ours, given, standard), so a picture of the wrong copy shows at once.
 *   input.json missing or unreadable is a line in the summary's "warnings", never a failure: rule 2 is skipped and
 *   open.json's address is used. A "side" that is none of the three words, or an address that is not http(s), stops
 *   that one picture only ("error": "not taken: ...").
 *
 * B. EVERY PICTURE STARTS CLEAN
 *   Each picture gets a browser context of its own, opened for it and closed after it. Nothing an earlier picture left
 *   in the browser is there for the next one: no cookies, no localStorage, no sessionStorage, no chosen view, no open
 *   drawer, no cached page. So the order of the pictures in the steps file never changes what a picture shows, and
 *   --only retakes one picture exactly as the full run took it. Pictures are taken --concurrency at a time (default 3),
 *   each in its own context.
 *   The one thing no browser can undo: what a picture's actions really saved on the product's SERVER (a record
 *   created, a setting stored for the account). A picture that saves something there changes every later one.
 *   Cost: every picture signs in for itself. Measured on one product, 16 pictures of 8 persona + theme pairs, 3 at a
 *   time: 33 to 39 s when the pictures of a pair shared a context, 44 to 50 s now. That is about 11 s more, a third
 *   longer (about 3 s of signing in for each picture that used to share a context). With --concurrency 5 the same
 *   run took 36 to 38 s.
 *
 * C. FORGETTING PICTURES
 *   shots.json is merged into: a picture stays until it is taken again under the same id, or forgotten.
 *   --forget id,id   removes those entries from shots.json and deletes reviews/<runId>/shots/<id>.png and
 *                    reviews/<runId>/check/<id>.png for each. Alone, it takes no pictures. With --steps, the
 *                    forgetting is done first, then the pictures.
 *   --fresh          only with --steps, and never with --only: shots.json is emptied, every file in
 *                    reviews/<runId>/shots/ is deleted, and so is the checking copy of each picture that goes
 *                    (nothing else kept in reviews/<runId>/check/ is touched), so afterwards the run holds
 *                    exactly the pictures of this steps file. The steps file and open.json are checked and the browser
 *                    is started BEFORE anything is emptied. It empties the whole run: never use it while someone else
 *                    is taking pictures into it.
 *   Both stay inside reviews/<runId>/. An id that is not a plain picture id (a path, "..", a slash) is refused and
 *   nothing is removed; so is a run folder, a shots folder or a check folder that is really a link to somewhere else.
 *   A folder or a link found where a picture or its checking copy should be is left alone and named in the output.
 *
 * SEVERAL RUNS AT ONCE
 *   Two capture runs may write the same run folder at the same moment (two reviewers, different ids). Every change to
 *   shots.json is read, changed and written while holding its lock (shots.json.lock), one picture at a time, so no
 *   run's entries are lost. The same id from two runs: the later one wins, and only the run whose picture it is draws
 *   its checking copy. A shots.json that is there but cannot be
 *   read is never written over: it is kept beside as shots.unreadable-<time>.json and named in "warnings".
 *
 * For each picture, in this order:
 *   1. a new browser context is opened at the picture's window size and theme, then:
 *        sign in (open.json "signIn") → theme (open.json "themes") → [persona, if open.json "apply".persona is "once"]
 *   2. the picture's "url" is opened, then open.json "ready" runs (optional: a list of waits that only pass once the
 *      page is really drawn, for a product that shows a placeholder of the page while its code arrives)
 *   3. the persona is entered (open.json "personas"[key]."enter"): after the page has loaded by default, because a
 *      product may keep the persona only in the page. open.json may say otherwise:
 *        "apply": { "theme": "once" | "every-page", "persona": "every-page" | "once" }     (defaults shown first)
 *      "once" = right after signing in, before the picture's page is opened · "every-page" = after it has loaded.
 *   4. the pointer is moved off the page (so no leftover hover shows), then the picture's own "actions" run
 *   5. "ready" runs once more (the actions may have opened another page), the selectors in open.json
 *      "settle"."hide" are hidden, then "settle"."waitMs" passes
 *   6. the PNG is saved and every box is measured INSIDE that PNG: in CSS pixels from the picture's top-left corner,
 *      cut to the part of the element that is really visible in it. The page is measured before and after the picture;
 *      if anything moved, the picture is taken again.
 *   7. the context is closed and the picture's entry is written into shots.json.
 * When every picture has been taken, the checking copies are drawn (see THE CHECKING COPY).
 *
 * Nothing here throws for one bad picture. A target that is not there gives "found": false with a "why". An action
 * that fails is written to that picture's "error", the picture is still taken (so the state it stopped in can be
 * seen), and the other pictures carry on.
 *
 * "clip": "viewport" = the window · "full" = the whole page, including a page that scrolls inside a panel (the window
 * is made taller for the picture) · {"selector": "css"} = one element (the part of it inside the window).
 *
 * TARGETS: WHICH ELEMENT IS MEANT
 *   A target, in an action, a box or a clip, is one of:
 *     "selector": css                 every element the selector matches
 *     "text": "Owner"                 the element that reads "Owner"
 *     "role": "button", "name": "…"   the element with that role that is named so ("name" may be left out: then every
 *                                     element with that role)
 *
 *   HOW A "text" IS READ. It is matched against what a person can read on the page, the way the picture shows it:
 *     - Words nobody can see are not text: words a page keeps for screen readers only (cut down to one pixel), and
 *       words inside something closed or not drawn. They are neither a match nor part of a visible element's text.
 *       A label drawn as "Owner *" whose code also holds a hidden " required" reads "Owner *".
 *     - Characters that look the same in a picture are the same character: straight and curly apostrophes (' ’ ‘),
 *       straight and curly quotation marks (" “ ”), the hyphen and the dashes (- – —), three dots and the
 *       one-character ellipsis (... …), and a space, a non-breaking space, a line break, or several of them.
 *     - The readings, strictest first. The first one that some visible element fits is the one used:
 *         1. the element's text is those words, capitals included. A mark after the words does not make it another
 *            text ("Owner" is also "Owner *", "Owner*" and "Owner:"), and neither do smaller parts beside words written
 *            straight inside the element: a tab that reads "Users" with a count beside it is "Users".
 *         2. the same, capitals ignored: a style may show capitals the page does not hold ("STATUS" for "Status").
 *         3. the placeholder of an EMPTY field is those words (capitals ignored). The field is the element.
 *         4. the element's text CONTAINS the words, capitals included. This reading always puts a line in the
 *            picture's "warnings" that quotes the chosen element's own text, so a wrong match is seen at once:
 *              box "1" (text "copied"): no element has that text exactly, capitals included, so one that contains it
 *              was used; it reads "Done, I've copied it". If it is not the one you meant, write its whole text or use
 *              a selector.
 *       Words that are only contained with OTHER capitals never match: "Copied" does not find "Done, I've copied it".
 *       The "not there" message then names that element as the nearest, so the text can be put right.
 *     - Among the elements that fit a reading, only the innermost count: an element is left out when one inside it
 *       fits too. An element smaller than 4 px either way is passed over for the next one out that fits; it is used
 *       only when nothing bigger fits at all.
 *     - NOT text, and the "not there" message says so when that is where the words are: what a field holds (its
 *       value), the placeholder of a field that is filled in, a control's name for screen readers (aria-label) and a
 *       tooltip. Use "role" with "name", or a selector, for those.
 *   A "role"'s "name" is read the same way (readings 1, 2 and 4), against the name the browser gives the element. That
 *   name does include words kept for screen readers: a field labelled "Owner *" may be named "Owner required".
 *
 *   WHICH MATCHES ARE COUNTED, AND IN WHAT ORDER.
 *   Only VISIBLE matches are counted: drawn, with a size. An element that something else covers still counts (a button
 *   behind an open drawer is drawn, and the picture may show it), and so does one the page hides from screen readers.
 *   For a "role", matches smaller than 4 px either way are counted only when no bigger one fits.
 *     "text" and "role"   first the matches inside an open dialog, drawer, menu or list (if several are open, the one
 *                         opened last first), then the matches on the rest of the page; inside each, the page's own
 *                         order (as the page is written: usually top to bottom, left to right).
 *     "selector"          the page's own order, always. A selector says where to look by itself:
 *                         "[role=\"dialog\"] button" is the button in the drawer.
 *   No "nth" = the FIRST in that order. "nth": 2 = the second, and so on (a whole number from 1).
 *   When several visible elements match and no "nth" was given, the first is used and the picture's "warnings" say how
 *   many matched and where, so "nth" can be added. A wait does not warn about that: any match ends it.
 *   When "nth" asks for more than there are, the message says how many were counted and where:
 *     "nth": 3 was asked for, but only 2 visible elements match: 2 inside an open dialog, drawer, menu or list
 *     (counted first) and 0 on the rest of the page
 *
 * ACTIONS
 *   { "do": "goto", "url" } · "reload" · "click" · "hover" · "fill" + "value" · "press" + "key" · "eval" + "js"
 *   { "do": "wait", <target> }       waits until the target is there and visible. THIS IS THE RELIABLE WAIT: after
 *                                    opening a page or a drawer, wait for a text or a selector that only shows once it
 *                                    has arrived ({ "do": "wait", "text": "Created by" }).
 *   { "do": "wait", "ms": 300 }      a fixed pause: a last resort, for an animation with nothing to wait for. A page
 *                                    opened by its address is ready after a different time on every run, so a fixed
 *                                    pause passes on one run and misses on the next.
 *   { "do": "scrollTo", <target> }   brings the target WHOLE into view, by scrolling what a person could scroll: the
 *                                    window, and anything around the target that has a scroll bar, across and down.
 *                                    A target inside a table cell brings the whole cell in, so the words of a column
 *                                    heading bring in the whole column. If a pinned column or a pinned header then
 *                                    lies over it, a little further until it is clear of that. Already whole in view
 *                                    and uncovered = nothing moves. A text the page itself cuts short ("Long na…")
 *                                    is never moved inside the box that cuts it. It fails if no part of the target is
 *                                    in view afterwards; it puts a line in "warnings" if the target is larger than the
 *                                    space it scrolls in, or if something pinned still lies over it.
 *   click, hover, fill, wait for a target and scrollTo wait up to "timeoutMs" (default: open.json
 *   "settle"."actionTimeoutMs", else 10000) for their target.
 *
 * SCROLLING
 *   Without a scrollTo step, one thing is scrolled for the picture: when no part of the clip target, or of the first
 *   box, shows in the window, it is brought in ("scroll": false on the picture turns that off). With a scrollTo step
 *   among the picture's actions, nothing else is scrolled.
 *
 * BOXES  (in shots.json, in CSS pixels from the top-left corner of the saved PNG)
 *   { "label", "found": true, "x", "y", "w", "h" }     or     { "label", "found": false, "why": "..." }
 *   A found box says what is wrong with it, when something is, in a "why" of its own:
 *     "cut": true    only part of the element shows in the picture. "why" says how much, which edge is missing, what
 *                    took it away and what to do:
 *                      cut: 134×54 of its 210×54 px show; its right edge is scrolled out of view: add a scrollTo step
 *                      for this same target
 *                    The other endings: "... and it is larger than the space it scrolls in, so no one picture holds it
 *                    whole" · "hidden by the element around it, which does not scroll: the page itself shows no more
 *                    of it" (a long text the page cuts short) · "outside the window, which does not scroll that way:
 *                    use a larger "viewport"" · "outside the picture: the "clip" ends there" · "part of it is under
 *                    something pinned in place (a pinned column or header): add a scrollTo step for this same target".
 *     too small      a box under 4 px either way: "why": "only 1×1 px: almost certainly the wrong element", and a
 *                    line in the picture's "warnings".
 *     covered        "why": "something laid over the page (an open drawer or dialog, or the layer that dims the page)
 *                    is over all of it: look at the checking copy to see whether it still shows". Said, never counted
 *                    as a fault: the page behind an open drawer may be just what the picture is of.
 *   A box that is not found says why: "nothing on the page matches it" · "it is on the page but not visible" ·
 *   "scrolled out of view: add a scrollTo step" (the far columns of a wide table) · "hidden by the element around it,
 *   which does not scroll: the page itself is not showing it" · "it is on the page but outside the picture" ·
 *   "nth": 3 was asked for, but only 2 ... The first two go on to say where the words are instead, when they are
 *   somewhere a "text" does not look (see TARGETS).
 *
 * THE CHECKING COPY  (check/<id>.png)
 *   Every picture that has boxes gets a second PNG: the picture with a ring drawn around each found box and its label
 *   beside it (a dashed ring for a cut box), and under the picture one line a box: its target, its numbers, its "why".
 *   The rings are drawn from the numbers that go into shots.json, not measured again, so the copy shows where the
 *   review page will draw its boxes. The entry names it: "check": "check/<id>.png". The picture itself
 *   (shots/<id>.png) stays clean. A picture taken again loses the copy an earlier take left, at once.
 *   The copies are drawn when every picture has been taken, on blank pages that never open the product; an entry
 *   gets its "check" then, so while a run is still taking pictures its entries have none yet. A copy that cannot be
 *   made is a line in the picture's "warnings". Cost: see the measurement beside drawingBoards.
 *   The check folder is shared: the checker of the finished review page keeps its own pictures there, all named
 *   page-….png. This script never writes or deletes a file of that name, so a picture whose id starts with "page-"
 *   gets no checking copy, and its "warnings" say so.
 *
 * THE SUMMARY  (printed when the run ends)
 *   "inStepsFile": the pictures in the steps file · "asked": the ones this run was asked to take (all of them, or
 *   the ones --only names) · "skipped": the rest · "saved" · "withError" · "withWarning" · "boxes": { found,
 *   notFound } · "addresses" (see A) · "warnings" · "shots": one row a picture, with "check", "boxesNotFound" and
 *   "boxesCut" when it has any.
 *   --lines prints the same summary as short text instead of JSON (the JSON form is the default). It says all the
 *   JSON form says except how long each picture took, and it adds what the JSON form leaves in shots.json: each box
 *   that is not found, cut, too small or covered, with its label, its target, its numbers and its "why". First the
 *   run in one line, then one line an address (numbered @1, @2 ...), then the run's warnings, then one line a
 *   picture:
 *     list-as-partner | ours @1 | saved | boxes: 3 found (1 cut) | check: yes
 *         box "2" (text "Last used") at 1281,347,134,54: cut: 134×54 of its 160×54 px show; its right edge is ...
 *   A picture with nothing wrong is that one line; its error, warnings, notes and boxes to look at come indented
 *   under it. "saved" = shots/<id>.png is there · "check: yes" = check/<id>.png is there. A cut box is one of the
 *   found ones. The last line says how many picture lines there are and that the addresses and the run's warnings
 *   are at the top, for a reader who sees only the end. The exit code is the same in both forms.
 *
 * The browser comes from open.json "browserModule" (a file relative to the product source that exports
 * { chromium, launchOptions }) when given, otherwise from require('playwright'). "launchOptions" may be a function
 * (it is given this script's own options and returns what to launch with) or a plain object (this script's own
 * options are laid over it); it may also be left out.
 */
const fs = require('fs');
const path = require('path');
const lib = require('./lib.cjs');

const MAX_FULL_HEIGHT = 12000;
const LAYERS = '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[aria-modal="true"]';
const LAYER_WORDS = 'an open dialog, drawer, menu or list';
const SIDES = ['ours', 'given', 'standard']; // "standard" has no address of its own: it is the product as the pack opens it
const INPUT_SIDES = ['ours', 'given']; // the sides input.json may give an address for
const SHOT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
/* What this script runs beyond the shared list of actions (lib.cjs ACTION_KINDS). It is checked here until the shared
 * checker knows it; from then on the shared check is used by itself. */
const OWN_ACTIONS = ['scrollTo'];
const ACTIONS = [...new Set([...lib.ACTION_KINDS, ...OWN_ACTIONS])];
const isAddress = (v) => typeof v === 'string' && /^https?:\/\/[^/\s]+/.test(v);
const tidyAddress = (v) => String(v).replace(/\/+$/, '');
/** The first line of a failure, plus the line that says why a click could not land, when the browser gave one. */
function oneLine(e) {
  const lines = String((e && e.message) || e).replace(/\u001b\[[0-9;]*m/g, '').split('\n').map((s) => s.trim()).filter(Boolean);
  const first = lines[0] || 'unknown error';
  const why = lines.slice(1).find((l) => /intercepts pointer events|outside of the viewport|not visible|not enabled|not stable|detached/i.test(l));
  return why ? `${first} (${why.replace(/^[-\d\s×x]*/, '')})` : first;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── checking actions before any browser opens ──────────────────────────────────────────────────────── */
const nthProblem = (t) => (t.nth === undefined || t.nth === null || (Number.isInteger(t.nth) && t.nth >= 1) ? null : `"nth" must be a whole number from 1 (1 is the first match); got ${JSON.stringify(t.nth)}`);

/** What is wrong with one action, or null. The shared checker's answer, plus this script's own action and "nth". */
function actionProblem(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return lib.actionProblem(a);
  if (!ACTIONS.includes(a.do)) return `has an unknown "do": ${JSON.stringify(a.do)} (use one of ${ACTIONS.join(', ')})`;
  /* "scrollTo" needs what "hover" needs, one target; until the shared checker knows it, it is checked as one */
  const bad = lib.actionProblem(lib.ACTION_KINDS.includes(a.do) ? a : Object.assign({}, a, { do: 'hover' }));
  return bad || nthProblem(a);
}

function actionListProblems(list, where) {
  if (!Array.isArray(list)) return [`${where}: must be a list of actions`];
  const out = [];
  list.forEach((a, i) => { const p = actionProblem(a); if (p) out.push(`${where}[${i}]: ${p}`); });
  return out;
}

/* ── the browser ────────────────────────────────────────────────────────────────────────────────────── */
function loadBrowser(open, root) {
  if (open.browserModule !== undefined && open.browserModule !== null) {
    const why = lib.relativePathProblem(open.browserModule);
    if (why) throw lib.problem(`open.json "browserModule" ${why}.`);
    if (!root.root) throw lib.problem(`open.json names a "browserModule", which is found from the product source, but ${root.why}.`);
    const file = path.resolve(root.root, open.browserModule);
    if (!fs.existsSync(file)) throw lib.problem(`open.json "browserModule" was not found in the product source: ${open.browserModule}`);
    const mod = require(file);
    if (!mod || !mod.chromium) throw lib.problem(`open.json "browserModule" (${open.browserModule}) does not export "chromium".`);
    /* "launchOptions" may be a function (given this script's own options, it returns what to launch with) or a plain
     * object (the module's options as they are; this script's own are laid over them). Anything else is left out. */
    const given = mod.launchOptions;
    const launchOptions = typeof given === 'function'
      ? (own) => given(own || {}) || own || {}
      : given && typeof given === 'object' && !Array.isArray(given)
        ? (own) => Object.assign({}, given, own || {})
        : (own) => own || {};
    return { chromium: mod.chromium, launchOptions, from: open.browserModule };
  }
  try {
    return { chromium: require('playwright').chromium, launchOptions: (x) => x || {}, from: 'playwright' };
  } catch (e) {
    throw lib.problem('No browser to drive: open.json has no "browserModule", and "playwright" is not installed where this script can load it.');
  }
}

/* ── finding things on the page ─────────────────────────────────────────────────────────────────────── */
/* Characters that look the same in a picture are the same character to a "text" and to a "name": whoever writes a
 * steps file reads the words off the screen, and cannot tell a curly apostrophe from a straight one. Each line is the
 * plain character, then the others that count as it. Three dots and the one-character ellipsis are the same too, and
 * every kind of space (a non-breaking one, a line break, several in a row) is one space. */
const LOOKALIKES = [
  ["'", '\u2018\u2019\u201B\u02BC\u2032'],
  ['"', '\u201C\u201D\u201E\u201F\u2033'],
  ['-', '\u2010\u2011\u2012\u2013\u2014\u2212'],
];
/* What may follow a label without making it another text: the marks of a required or a labelled field ("Owner *", "Owner:"). */
const MARKS = '(?:\\s*[*:]){1,2}';
const TOO_SMALL = 4; // px, either way: nothing a person reads or points at is smaller

/** The words as the source of a pattern in which look-alike characters fit each other and any run of spaces fits any other. */
function alikePattern(words) {
  const t = String(words).replace(/\u2026/g, '...').replace(/\s+/g, ' ').trim();
  let out = '';
  for (let i = 0; i < t.length; i++) {
    if (t.startsWith('...', i)) { out += '(?:\\.{3}|\\u2026)'; i += 2; continue; }
    const ch = t[i];
    if (ch === ' ') { out += '\\s+'; continue; }
    const group = LOOKALIKES.find((g) => g[0] === ch || g[1].includes(ch));
    out += group ? `[${[...(group[0] + group[1])].map((c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}]` : ch.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  }
  return out;
}

/* The readings of a role's name, strictest first. A role is looked for among everything drawn, including what the page
 * hides from screen readers: the page behind an open drawer usually is hidden that way, yet the picture shows it. */
function roleReadings(page, spec) {
  const by = (name) => page.getByRole(spec.role, name === undefined ? { includeHidden: true } : { name, includeHidden: true });
  if (spec.name === undefined) return [{ list: by(), how: 'exact' }];
  const p = alikePattern(spec.name);
  return [
    { list: by(new RegExp(`^\\s*${p}(?:${MARKS})?\\s*$`)), how: 'exact' },
    { list: by(new RegExp(`^\\s*${p}(?:${MARKS})?\\s*$`, 'i')), how: 'capitals' },
    { list: by(new RegExp(p)), how: 'containing' },
    { list: by(new RegExp(p, 'i')), how: 'near' }, // never used as the target: only named when nothing else fits
  ];
}

/* Runs in the page: the one place that decides which element a target means (the header says the same in words).
 *   choose(elements, ask)   a selector or a role: the browser found the elements; this counts and orders them
 *   choose(ask)             a text (ask.text): this reads the page itself, the way a person reads the picture
 * ask: { text, nth, layerFirst, layers, alike, marks, small, smallLast }
 * Returns { how, visible, inLayer, index, found, text, near, hidden, elsewhere }; for a text, { info: that, el }. */
function choose(a, b) {
  const given = Array.isArray(a) ? a : null;
  const ask = given ? b : a;
  const tidy = (s) => String(s).replace(/\s+/g, ' ').trim();
  const short = (s) => { const t = tidy(s || ''); return t.length > 90 ? t.slice(0, 87) + '\u2026' : t; };
  const boxed = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility === 'visible'; };
  const parentOf = (el) => el.parentElement || (el.getRootNode && el.getRootNode().host) || null;
  let how = given ? 'exact' : null;
  let list = given ? given.map((el) => ({ el, v: null })) : [];
  let near = null, hidden = false, elsewhere = [];
  let quoteOf = null; // for a text: an element's readable words as the page itself has them

  if (!given) {
    const swaps = ask.alike.map(([plain, others]) => [new RegExp(`[${others}]`, 'g'), plain]);
    const fold = (s) => { for (const [re, plain] of swaps) s = s.replace(re, plain); return s.replace(/\u2026/g, '...').replace(/[\u200B-\u200D\u2060\u00AD]/g, ''); };
    const want = tidy(fold(ask.text));
    const wantLow = want.toLowerCase();
    const marks = new RegExp(`^${ask.marks}$`);
    /* how an element's readable text fits the words, as the readings it belongs to:
     * 1 the same text · 2 the same but for capitals · 4 it contains the words · 8 it contains them in other capitals */
    const fit = (v) => {
      const low = v.toLowerCase();
      const at = low.indexOf(wantLow);
      if (at < 0) return 0;
      if (at === 0 && (low.length === wantLow.length || marks.test(low.slice(wantLow.length)))) return v.startsWith(want) ? 15 : 10;
      return v.includes(want) ? 12 : 8;
    };
    /* Words nobody can see are not text: an element that is not drawn, and one cut down to nothing (how a page keeps
     * words for screen readers only: one pixel, everything outside it hidden) hide all that is inside them. */
    const opened = new Map();
    const open = (el) => {
      if (!el || el.nodeType !== 1 || el === document.body || el === document.documentElement) return true;
      if (opened.has(el)) return opened.get(el);
      const s = getComputedStyle(el);
      let ok = s.display !== 'none';
      if (ok && s.display !== 'contents' && (s.overflowX !== 'visible' || s.overflowY !== 'visible' || (s.clipPath && s.clipPath !== 'none') || (s.clip && s.clip !== 'auto'))) {
        const r = el.getBoundingClientRect();
        ok = r.width >= ask.small && r.height >= ask.small;
      }
      ok = ok && open(parentOf(el));
      opened.set(el, ok);
      return ok;
    };
    const readable = (el) => { // can the words written straight inside this element be read?
      const s = getComputedStyle(el);
      if (s.display === 'contents') { const up = parentOf(el); return !up || readable(up); } // no box of its own: its words show where its parent's do
      return s.visibility === 'visible' && (typeof el.checkVisibility === 'function' ? el.checkVisibility() : el.getClientRects().length > 0) && open(el);
    };
    const found = { 1: [], 2: [], 4: [], 8: [] };
    const fields = []; // empty fields whose placeholder fits
    const specks = []; // elements that fit but are too small to be what a person sees
    let everything = '';
    const SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, IFRAME: 1, OBJECT: 1 };
    /* returns [the element's readable text, the readings some drawn element inside it (or itself) already fits]:
     * among elements that fit a reading, only the innermost count */
    const read = (el) => {
      const tag = el.tagName;
      if (SKIP[tag]) return ['', 0];
      let raw = '', below = 0, own = '';
      const button = tag === 'INPUT' && /^(button|submit|reset)$/i.test(el.type);
      if (button) raw = readable(el) ? fold(el.value || '') : ''; // a button made of an input shows its value
      else if (tag === 'INPUT' || tag === 'TEXTAREA' || (tag === 'SELECT' && !el.multiple && !(el.size > 1))) {
        /* what a field holds is not text on the page; an empty one shows its placeholder, which is */
        const hint = el.value ? '' : tidy(fold(el.getAttribute('placeholder') || ''));
        const bits = hint && tag !== 'SELECT' ? fit(hint) : 0;
        if (bits && boxed(el) && readable(el)) fields.push({ el, v: hint, bits });
        return ['', 0];
      } else {
        let can = null; // worked out only for an element that has words of its own
        for (const k of (el.shadowRoot ? [...el.shadowRoot.childNodes, ...el.childNodes] : el.childNodes)) {
          if (k.nodeType === 3) {
            if (!/\S/.test(k.nodeValue)) { raw += ' '; continue; }
            everything += ' ' + k.nodeValue;
            if (can === null) can = readable(el);
            if (can) { const t = fold(k.nodeValue); raw += t; own += t; }
          } else if (k.nodeType === 1) { const got = read(k); raw += got[0]; below |= got[1]; own += '\u0001'; }
        }
      }
      const v = tidy(raw);
      let bits = v ? fit(v) : 0;
      if (bits && bits !== 15 && own) {
        /* the words written straight inside the element, when they are one run, count as its text too, whatever
         * smaller parts sit beside them: a tab is "Users" with its count beside it, a label "Owner" with its mark */
        const runs = own.split('\u0001').map(tidy).filter(Boolean);
        const mine = runs.length === 1 && runs[0] !== v ? fit(runs[0]) : 0;
        if (mine === 15 || mine === 10) bits |= mine;
      }
      if (bits && boxed(el)) {
        const r = el.getBoundingClientRect();
        /* an element too small to see is passed over, so the next one out that fits is the match: its words show
         * beside it, and a box of one pixel marks nothing */
        if (r.width < ask.small || r.height < ask.small) specks.push({ el, v, bits });
        else {
          for (const bit of [1, 2, 4, 8]) if (bits & bit & ~below) found[bit].push({ el, v });
          below |= bits;
        }
      }
      return [raw, below];
    };
    if (want && document.body) read(document.body);
    /* A quote of an element shows the page's own characters (its curly apostrophe, its dash), not the folded ones
     * the readings compare: the same readable words, read once more for the one element that is quoted. */
    const plain = (el) => {
      const tag = el.tagName;
      if (SKIP[tag]) return '';
      if (tag === 'INPUT' && /^(button|submit|reset)$/i.test(el.type)) return readable(el) ? el.value || '' : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (tag === 'SELECT' && !el.multiple && !(el.size > 1))) return '';
      let out = '', can = null;
      for (const k of (el.shadowRoot ? [...el.shadowRoot.childNodes, ...el.childNodes] : el.childNodes)) {
        if (k.nodeType === 1) out += plain(k);
        else if (k.nodeType === 3) { if (can === null && /\S/.test(k.nodeValue)) can = readable(el); out += can && /\S/.test(k.nodeValue) ? k.nodeValue : ' '; }
      }
      return out;
    };
    quoteOf = (el) => ((el.tagName === 'INPUT' && !/^(button|submit|reset)$/i.test(el.type)) || el.tagName === 'TEXTAREA' ? el.getAttribute('placeholder') || '' : plain(el)).replace(/[\u200B-\u200D\u2060\u00AD]/g, '');
    const whole = fields.filter((f) => f.bits === 15 || f.bits === 10);
    if (found[1].length) { how = 'exact'; list = found[1]; }
    else if (found[2].length) { how = 'capitals'; list = found[2]; }
    else if (whole.length) { how = 'placeholder'; list = whole; }
    else {
      list = found[4].concat(fields.filter((f) => f.bits === 12)).sort((x, y) => (x.el.compareDocumentPosition(y.el) & 4 ? -1 : 1));
      if (list.length) how = 'containing';
    }
    if (!list.length) { // nothing a person can see fits; an element too small to see that does is better than none (its box says how small it is)
      for (const [bit, name] of [[1, 'exact'], [2, 'capitals'], [4, 'containing']]) {
        const some = specks.filter((m) => m.bits & bit);
        if (some.length) { list = some; how = name; break; }
      }
    }
    if (!list.length && want) { // nothing fits: where the words are instead, for the message
      const other = found[8][0] || fields.find((f) => f.bits === 8);
      near = other ? short(quoteOf(other.el) || other.v) : null;
      hidden = !other && tidy(fold(everything)).toLowerCase().includes(wantLow);
      const has = (s) => !!s && tidy(fold(String(s))).toLowerCase().includes(wantLow);
      for (const el of document.querySelectorAll('input, textarea, select, [aria-label], [title], img[alt]')) {
        if (!boxed(el)) continue;
        const field = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
        const shown = el.tagName === 'SELECT' ? (el.selectedOptions[0] ? el.selectedOptions[0].textContent : '') : el.value;
        if (field && has(shown)) elsewhere.push('value');
        else if (field && el.value && has(el.getAttribute('placeholder'))) elsewhere.push('filled');
        else if (has(el.getAttribute('aria-label')) || has(el.getAttribute('title')) || has(el.getAttribute('alt'))) elsewhere.push('name');
      }
      elsewhere = [...new Set(elsewhere)];
    }
  }

  /* count and order: for each match, -1 when it is in no open layer, otherwise the place, among the page's layers in
   * the page's own order, of the last layer that holds it. A layer opened over another comes later in the page, so the
   * higher number is the one on top. */
  const layers = [...document.querySelectorAll(ask.layers)];
  let items = list.map((m, i) => {
    const r = m.el.getBoundingClientRect();
    let rank = -1;
    for (let n = m.el; n; n = parentOf(n)) if (n.matches && n.matches(ask.layers)) rank = Math.max(rank, layers.indexOf(n), 0);
    return { el: m.el, v: m.v, i, w: r.width, h: r.height, rank };
  });
  if (ask.smallLast) { // matches too small to see are counted only when no bigger one fits
    const big = items.filter((m) => m.w >= ask.small && m.h >= ask.small);
    if (big.length) items = big;
  }
  if (ask.layerFirst) items.sort((x, y) => (y.rank - x.rank) || (x.i - y.i));
  const one = items[(ask.nth || 1) - 1] || null;
  const reads = (m) => short((quoteOf && quoteOf(m.el)) || m.v || m.el.innerText || m.el.textContent || m.el.getAttribute('aria-label') || m.el.getAttribute('placeholder') || m.el.value || m.el.getAttribute('alt') || m.el.getAttribute('title') || '');
  const info = {
    how: items.length ? how : null, visible: items.length, inLayer: items.filter((m) => m.rank >= 0).length,
    index: one ? one.i : -1, found: !!one, text: one ? reads(one) : null, near, hidden, elsewhere,
  };
  return given ? info : { info, el: one ? one.el : null };
}

const NOT_THERE = { locator: null, matched: 0, visible: 0, inLayer: 0, nth: null, layerFirst: false, how: null, word: 'text', text: null, near: null, elsewhere: [] };

/** The name a role is known by, as the browser works it out (a field's name comes from its label); null when it cannot say. */
async function nameOf(locator) {
  if (typeof locator.ariaSnapshot !== 'function') return null;
  try {
    const m = /^- \S+ "((?:[^"\\]|\\.)*)"/.exec(await locator.ariaSnapshot({ timeout: 1000 }));
    return m ? m[1].replace(/\\(.)/g, '$1') : null;
  } catch (e) { return null; }
}

/**
 * One look at the page. The rule, in one place (the header says the same):
 *   - a text or a name is read strictest first: the same words, capitals included (a trailing required mark apart) →
 *     the same words in other capitals → for a text, the placeholder of an empty field → containing the words,
 *     capitals included. The first reading that has a visible match is the one used;
 *   - only visible matches are counted; a text counts only words a person can read;
 *   - a text or a role counts the matches inside an open layer first (the layer opened last first), then the rest of
 *     the page; a selector counts in the page's own order;
 *   - "nth" picks from that order; without it, the first.
 * Returns { locator, matched, visible, inLayer, nth, layerFirst, how, word, text, near, elsewhere }. "locator" is what
 * the element is acted on and measured through (null when nothing fits): for a text the element itself, pinned, so a
 * page that draws more rows meanwhile cannot change which one is meant.
 */
async function pick(page, spec) {
  const nth = Number.isInteger(spec.nth) && spec.nth >= 1 ? spec.nth : null;
  const layerFirst = spec.selector === undefined;
  const word = spec.role !== undefined ? 'name' : 'text';
  const ask = { nth, layerFirst, layers: LAYERS, alike: LOOKALIKES, marks: MARKS, small: TOO_SMALL };
  const hitOf = (info, locator, matched) => ({
    locator, matched, visible: info.visible, inLayer: info.inLayer, nth, layerFirst, how: info.how, word,
    text: info.text || null, near: info.near || null, elsewhere: info.elsewhere || [],
  });
  if (spec.text !== undefined) {
    const res = await page.evaluateHandle(choose, Object.assign({ text: String(spec.text) }, ask));
    try {
      const info = await res.evaluate((o) => o.info);
      const el = info.found ? (await res.getProperty('el')).asElement() : null;
      return hitOf(info, el, info.visible || (info.hidden ? 1 : 0));
    } finally { await res.dispose().catch(() => {}); }
  }
  const readings = spec.selector !== undefined ? [{ list: page.locator(spec.selector), how: 'exact' }] : roleReadings(page, spec);
  let matched = 0;
  for (const reading of readings) {
    const seen = reading.list.locator('visible=true');
    if (reading.how === 'near') {
      const near = (await seen.count()) ? (await nameOf(seen.first())) || (await seen.first().evaluate((el) => (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 90)).catch(() => null)) : null;
      return Object.assign({}, NOT_THERE, { matched, nth, layerFirst, word, near: near || null });
    }
    const info = await seen.evaluateAll(choose, Object.assign({ smallLast: layerFirst }, ask));
    if (!info.visible) { matched = Math.max(matched, await reading.list.count()); continue; }
    info.how = reading.how;
    const locator = info.found ? seen.nth(info.index) : null;
    if (locator && reading.how === 'containing' && word === 'name') info.text = (await nameOf(locator)) || info.text;
    return hitOf(info, locator, Math.max(matched, info.visible));
  }
  return Object.assign({}, NOT_THERE, { matched, nth, layerFirst, word });
}

const describeTarget = (spec) => lib.describeAction(Object.assign({}, spec, { do: 'find' })).replace(/^find /, '');

/** "3 visible elements match: 2 inside an open dialog, drawer, menu or list (counted first) and 1 on the rest of the page" */
function countedText(hit) {
  const n = hit.visible;
  const head = `${n} visible element${n === 1 ? '' : 's'} ${hit.how === 'containing' ? (n === 1 ? 'contains it' : 'contain it') : (n === 1 ? 'matches' : 'match')}`;
  if (!hit.layerFirst) return `${head}, counted in the page's own order`;
  return `${head}: ${hit.inLayer} inside ${LAYER_WORDS} (counted first) and ${n - hit.inLayer} on the rest of the page`;
}
/** Where the words are instead, when no element fits: the end of a "not there" message, or ''. */
function elsewhereText(hit) {
  if (hit.near) return `; the nearest is an element that reads "${hit.near}" (the same letters in other capitals): if that is it, write its ${hit.word} as the page has it`;
  const where = hit.elsewhere || [];
  if (where.includes('value')) return '; the words are what a field holds (its value), which "text" does not match: use "role" with "name", or a selector';
  if (where.includes('filled')) return '; the words are the placeholder of a field that is filled in, so they are not showing';
  if (where.includes('name')) return '; the words are a control\'s name for screen readers or its tooltip, not text on the page: use "role" with "name", or a selector';
  return '';
}
/** Why a look found nothing to use. */
function whyNot(hit) {
  if (hit.visible && hit.nth) return `"nth": ${hit.nth} was asked for, but only ${countedText(hit)}`;
  return (hit.matched ? 'it is on the page but not visible' : 'nothing on the page matches it') + elsewhereText(hit);
}
/**
 * What a person should be told about a look that did find its element, or null: that no element had the words exactly
 * and one containing them was used (always said, with the element's own words, so a wrong match is seen at once), and
 * that several fitted and no "nth" chose among them (not said for a wait: any match ends a wait).
 */
function matchNote(hit, isWait) {
  if (!hit.locator) return null;
  const parts = [];
  if (hit.how === 'containing') parts.push(`no element has that ${hit.word} exactly, capitals included, so ${isWait ? 'the wait ended on one that contains it' : 'one that contains it was used'}${hit.text ? `; it reads "${hit.text}"` : ''}. If it is not the one you meant, write its whole ${hit.word} or use a selector`);
  if (!isWait && hit.nth === null && hit.visible > 1) parts.push(`${countedText(hit)}, and no "nth" was given, so the first was used. Add "nth" to say which one`);
  return parts.length ? `${parts.join('. ')}.` : null;
}

/** Waits until the target has a visible match (and, with "nth", that many). Returns the look that found it. */
async function waitFor(page, spec, timeout) {
  const deadline = Date.now() + timeout;
  for (;;) {
    let hit = NOT_THERE;
    try { hit = await pick(page, spec); } catch (e) {
      /* a page that is just being replaced cannot be looked at for a moment; anything else is the target's own fault */
      if (!/context was destroyed|navigat|frame was detached|frame got detached/i.test(String(e && e.message))) throw e;
    }
    if (hit.locator) return hit;
    if (Date.now() >= deadline) {
      if (hit.visible && hit.nth) throw new Error(`${whyNot(hit)} (waited ${timeout} ms)`);
      throw new Error((hit.matched ? `it is on the page but did not become visible within ${timeout} ms` : `nothing matched within ${timeout} ms`) + elsewhereText(hit));
    }
    await page.waitForTimeout(100);
  }
}

/* ── actions ────────────────────────────────────────────────────────────────────────────────────────── */
const absUrl = (base, url) => (/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : String(base).replace(/\/+$/, '') + (url.startsWith('/') ? url : '/' + url));

async function quiet(page, env) {
  await page.waitForLoadState('load', { timeout: env.navTimeout }).catch(() => {});
  if (env.idleMs > 0) await page.waitForLoadState('networkidle', { timeout: env.idleMs }).catch(() => {});
}

async function navigate(page, url, env) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: env.navTimeout });
  await quiet(page, env);
}

/* Runs in the page: brings the element WHOLE into view, and reports how that went.
 *   - What must be whole: the element; when it sits in a table cell that fits in the space it scrolls in, the whole
 *     cell (so the words of a column heading bring the whole column in, not only the words).
 *   - Only what a person could scroll is scrolled: the window and every parent with a scroll bar. A parent that only
 *     cuts short what does not fit (a long text ending in "…") is put back where it stood: that is the page's own look.
 *   - Already whole in view: nothing moves. Otherwise it goes to the middle of what it scrolls in.
 *   - Then, always: a pinned column or a pinned header may lie over it (a wide table often pins its first columns),
 *     so it is moved out from under, by the smallest scroll that uncovers it. A scroll that does not is undone.
 * Returns { whole, covered }: whether all of it is now in view, and whether something pinned still lies over it. */
function scrollIntoPlace(el) {
  const parents = (x) => { const out = []; for (let n = x.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) out.push(n); return out; };
  const byHand = (n, axis) => { // a person can scroll this parent that way
    const o = getComputedStyle(n)[axis === 'x' ? 'overflowX' : 'overflowY'];
    return (o === 'auto' || o === 'scroll') && (axis === 'x' ? n.scrollWidth > n.clientWidth + 1 : n.scrollHeight > n.clientHeight + 1);
  };
  const windowFrame = () => ({ left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight });
  const frameOf = (n) => {
    if (n === document.scrollingElement || n === document.documentElement) return windowFrame();
    const p = n.getBoundingClientRect();
    const left = p.left + n.clientLeft, top = p.top + n.clientTop;
    return { left, top, right: left + n.clientWidth, bottom: top + n.clientHeight };
  };
  const scroller = (x, axis) => parents(x).find((n) => byHand(n, axis)) || document.scrollingElement || document.documentElement;
  const inside = (r, f, axis) => (axis === 'x' ? r.left >= f.left - 1 && r.right <= f.right + 1 : r.top >= f.top - 1 && r.bottom <= f.bottom + 1);
  const whole = (x) => { // all of it inside the window and inside every parent a person can scroll
    const r = x.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || !inside(r, windowFrame(), 'x') || !inside(r, windowFrame(), 'y')) return false;
    return parents(x).every((n) => ['x', 'y'].every((axis) => !byHand(n, axis) || inside(r, frameOf(n), axis)));
  };
  const fits = (x) => { // small enough to be whole in view at all
    const r = x.getBoundingClientRect();
    const fx = frameOf(scroller(x, 'x')), fy = frameOf(scroller(x, 'y'));
    return r.width <= fx.right - fx.left + 1 && r.height <= fy.bottom - fy.top + 1;
  };
  const bring = (x) => {
    const cutters = parents(x).map((n) => { const s = getComputedStyle(n); return { n, x: s.overflowX === 'hidden' || s.overflowX === 'clip', y: s.overflowY === 'hidden' || s.overflowY === 'clip', left: n.scrollLeft, top: n.scrollTop }; }).filter((c) => c.x || c.y);
    x.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    for (const c of cutters) { if (c.x && c.n.scrollLeft !== c.left) c.n.scrollLeft = c.left; if (c.y && c.n.scrollTop !== c.top) c.n.scrollTop = c.top; }
  };
  const pinnedOver = (x) => { // what is pinned in place over the element, or null
    const r = x.getBoundingClientRect();
    for (const px of [r.left + 2, (r.left + r.right) / 2, r.right - 2]) {
      for (const py of [r.top + 2, (r.top + r.bottom) / 2, r.bottom - 2]) {
        const hit = document.elementFromPoint(px, py);
        if (!hit || hit === x || x.contains(hit)) continue;
        for (let n = hit; n && !n.contains(x); n = n.parentElement) {
          const pos = getComputedStyle(n).position;
          if (pos === 'sticky' || pos === 'fixed') return n;
        }
      }
    }
    return null;
  };
  const shared = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const uncover = (x) => {
    for (let pass = 0; pass < 4; pass++) {
      const cover = pinnedOver(x);
      if (!cover) return;
      const r = x.getBoundingClientRect(), c = cover.getBoundingClientRect();
      const under = shared(r, c);
      const moves = [['x', -(c.right - r.left + 8)], ['x', r.right - c.left + 8], ['y', -(c.bottom - r.top + 8)], ['y', r.bottom - c.top + 8]].sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]));
      let uncovered = false;
      for (const [axis, by] of moves) {
        const box = scroller(x, axis);
        const was = [box.scrollLeft, box.scrollTop];
        const showing = shared(r, frameOf(box));
        box.scrollTo({ left: was[0] + (axis === 'x' ? by : 0), top: was[1] + (axis === 'y' ? by : 0), behavior: 'instant' });
        const now = x.getBoundingClientRect();
        /* kept only if less of it is covered and no more of it has left the frame it scrolls in */
        if (shared(now, cover.getBoundingClientRect()) < under - 0.5 && shared(now, frameOf(box)) >= showing - 0.5) { uncovered = true; break; }
        box.scrollTo({ left: was[0], top: was[1], behavior: 'instant' });
      }
      if (!uncovered) return;
    }
  };
  const cell = el.closest('td, th, [role="cell"], [role="gridcell"], [role="columnheader"], [role="rowheader"]');
  const lead = cell && cell !== el && fits(cell) ? cell : el;
  if (!whole(lead)) bring(lead);
  uncover(lead);
  if (lead !== el && !whole(el)) { bring(el); uncover(el); } // the cell is in, yet its own words are not: they come first
  return { whole: whole(el) && (lead === el || whole(lead)), covered: !!(pinnedOver(lead) || pinnedOver(el)) };
}

/** The scrollTo action. "warn", when given, is told when the target ends in view but not whole, or still covered. */
async function scrollTo(page, locator, warn) {
  const part = (r) => !!r && !r.hidden && r.seen[2] - r.seen[0] >= 1 && r.seen[3] - r.seen[1] >= 1 && r.seen[2] > 0 && r.seen[3] > 0 && r.seen[0] < r.win[0] && r.seen[1] < r.win[1];
  const state = await locator.evaluate(scrollIntoPlace, undefined, { timeout: 2000 });
  await page.waitForTimeout(200); // a table that draws its rows as they come into view needs a moment
  if (!part(await rectOf(locator))) throw new Error('it is still out of view after scrolling: nothing a person could scroll brings it in');
  if (!warn || !state) return;
  if (!state.whole) warn('it was scrolled to, but it is larger than the space it scrolls in, so part of it stays out of view.');
  else if (state.covered) warn('it was scrolled to, but something that stays in place over the page (a pinned column or header, an open drawer) still lies over part of it.');
}

/** Runs one action. "note", when given, is called with a line for the picture's "warnings" (which element a target meant, how a scroll ended). */
async function runAction(page, a, env, note) {
  const timeout = typeof a.timeoutMs === 'number' && a.timeoutMs > 0 ? a.timeoutMs : env.actionTimeout;
  const started = Date.now();
  const rest = () => Math.max(1500, timeout - (Date.now() - started));
  /* finds the target, tells what there is to tell about the match, then acts on it. An element the page took away
   * and drew again between the two is looked for once more. */
  const onTarget = async (act) => {
    for (let again = false; ; again = true) {
      const hit = await waitFor(page, a, again ? rest() : timeout);
      const said = matchNote(hit, a.do === 'wait');
      try {
        const out = await act(hit.locator);
        if (note && said) note(said);
        return out;
      } catch (e) {
        if (again || !/not attached to the DOM|element is detached/i.test(String(e && e.message))) throw e;
      }
    }
  };
  switch (a.do) {
    case 'goto': await navigate(page, absUrl(env.base, a.url), env); return;
    case 'reload': await page.reload({ waitUntil: 'domcontentloaded', timeout: env.navTimeout }); await quiet(page, env); return;
    case 'click': await onTarget((t) => t.click({ timeout: rest() })); return;
    case 'hover': await onTarget((t) => t.hover({ timeout: rest() })); return;
    case 'fill': await onTarget((t) => t.fill(a.value, { timeout: rest() })); return;
    case 'scrollTo': await onTarget((t) => scrollTo(page, t, note)); return;
    case 'press': await page.keyboard.press(a.key); return;
    case 'wait': if (a.ms !== undefined) await page.waitForTimeout(a.ms); else await onTarget(async () => {}); return;
    case 'eval': await page.evaluate(`(async () => {\n${a.js}\n})()`); return;
    default: throw new Error(`unknown action "${a.do}"`);
  }
}

/**
 * Runs a list; returns null, or the text of the first failure ("<what>, step 2 (click …): …").
 * "warnings", when given, collects the lines its steps have to tell (see matchNote and scrollTo).
 */
async function runActions(page, list, env, what, warnings) {
  for (let i = 0; i < list.length; i++) {
    const note = warnings ? (line) => warnings.push(`${what}, step ${i + 1} of ${list.length} (${lib.describeAction(list[i])}): ${line}`) : null;
    try { await runAction(page, list[i], env, note); } catch (e) {
      return `${what}, step ${i + 1} of ${list.length} (${lib.describeAction(list[i])}): ${oneLine(e)}`;
    }
  }
  return null;
}

/* ── measuring ──────────────────────────────────────────────────────────────────────────────────────── */
/* Runs in the page. The element's own rectangle, and the part of it that its scrolling or clipping parents let through.
 *   "cutBy": for each edge (left, top, right, bottom), what took that edge away, or null:
 *       'scroll' = a parent a person can scroll has it out of view · 'big' = the same, but the element is larger than
 *       that parent, so it can never be whole in it · 'clip' = a parent that hides what does not fit and does not scroll
 *   "scrolledOut": a parent a person can scroll has ALL of it out of view · "clippedOut": a parent that does not scroll
 *   hides all of it · "offWindow": the window's own scroll has all of it out · "winMore": for each edge, whether the
 *   window can still scroll that way · "gone": the page took the element away since it was found. */
function rectInPage(el) {
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  let left = r.left, top = r.top, right = r.right, bottom = r.bottom;
  let fixed = cs.position === 'fixed';
  let scrolledOut = false, clippedOut = false;
  const cutBy = [null, null, null, null];
  let node = el;
  while (!fixed && (node = node.parentElement)) {
    if (node === document.documentElement || node === document.body) break; // their overflow belongs to the window
    const s = getComputedStyle(node);
    const cx = s.overflowX !== 'visible', cy = s.overflowY !== 'visible';
    if (cx || cy) {
      const p = node.getBoundingClientRect();
      const pl = p.left + node.clientLeft, pt = p.top + node.clientTop;
      if (cx) {
        const byHand = (s.overflowX === 'auto' || s.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 1;
        const kind = !byHand ? 'clip' : r.width > node.clientWidth + 1 ? 'big' : 'scroll';
        const had = right - left >= 1;
        if (pl > left + 0.5) cutBy[0] = kind;
        if (pl + node.clientWidth < right - 0.5) cutBy[2] = kind;
        left = Math.max(left, pl); right = Math.min(right, pl + node.clientWidth);
        if (had && right - left < 1) { if (byHand) scrolledOut = true; else clippedOut = true; }
      }
      if (cy) {
        const byHand = (s.overflowY === 'auto' || s.overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 1;
        const kind = !byHand ? 'clip' : r.height > node.clientHeight + 1 ? 'big' : 'scroll';
        const had = bottom - top >= 1;
        if (pt > top + 0.5) cutBy[1] = kind;
        if (pt + node.clientHeight < bottom - 0.5) cutBy[3] = kind;
        top = Math.max(top, pt); bottom = Math.min(bottom, pt + node.clientHeight);
        if (had && bottom - top < 1) { if (byHand) scrolledOut = true; else clippedOut = true; }
      }
    }
    if (s.position === 'fixed') fixed = true;
  }
  const doc = document.scrollingElement || document.documentElement;
  const winMore = fixed ? [false, false, false, false] : [window.scrollX > 0, window.scrollY > 0, window.scrollX + window.innerWidth < doc.scrollWidth - 1, window.scrollY + window.innerHeight < doc.scrollHeight - 1];
  const offWindow = (top >= window.innerHeight && winMore[3]) || (bottom <= 0 && winMore[1]) || (left >= window.innerWidth && winMore[2]) || (right <= 0 && winMore[0]);
  /* What lies over it, looked for at nine points of the part its parents let through.
   *   "under": something pinned in place by sticking is over part of it (a pinned column or header stays where it is
   *   while the table scrolls under it). That is a fault of the picture: the box would be drawn on the wrong thing.
   *   "covered": something else is over ALL of it (an open drawer, a dialog, the layer that dims the page). That may
   *   be the picture's subject, so it is only said, never counted as a fault. */
  let under = false, tested = 0, over = 0;
  if (right - left >= 5 && bottom - top >= 5) {
    for (const px of [left + 2, (left + right) / 2, right - 2]) {
      for (const py of [top + 2, (top + bottom) / 2, bottom - 2]) {
        const hit = document.elementFromPoint(px, py);
        if (!hit) continue; // that point is outside the window
        tested++;
        if (hit === el || el.contains(hit) || hit.contains(el)) continue;
        over++;
        let stuck = false, overlay = false; // pinned by sticking · part of something laid over the whole page
        for (let n = hit; n && !n.contains(el); n = n.parentElement) {
          const pos = getComputedStyle(n).position;
          if (pos === 'sticky') stuck = true; else if (pos === 'fixed') overlay = true;
        }
        if (stuck && !overlay) under = true;
      }
    }
  }
  const covered = !under && tested > 0 && over === tested;
  return {
    full: [r.left, r.top, r.right, r.bottom],
    seen: [left, top, Math.max(left, right), Math.max(top, bottom)],
    hidden: cs.visibility === 'hidden' || cs.display === 'none' || r.width === 0 || r.height === 0,
    scroll: [window.scrollX, window.scrollY],
    win: [window.innerWidth, window.innerHeight],
    scrolledOut, clippedOut, offWindow, cutBy, winMore, under, covered, gone: !el.isConnected,
  };
}

async function rectOf(locator) {
  if (!locator) return null;
  try { return await locator.evaluate(rectInPage, undefined, { timeout: 2000 }); } catch (e) { return null; }
}

/** PNG width and height, read from the file's own header. */
function pngSize(buf) {
  if (!buf || buf.length < 24 || buf.readUInt32BE(12) !== 0x49484452) return { width: null, height: null };
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/* For "full": a page that scrolls inside a panel shows whole only in a taller window. These run in the page.
 * The panel with the most still hidden below its edge is marked; the window is grown by that much; if the panel is
 * no better off (its height does not follow the window), the growth is undone and the panel is left alone. */
function markTallestOverflow() {
  document.querySelectorAll('[data-capture-grow]').forEach((e) => e.removeAttribute('data-capture-grow'));
  let best = null, most = 1;
  for (const el of document.querySelectorAll('body *')) {
    const extra = el.scrollHeight - el.clientHeight;
    if (extra <= most || el.clientHeight < 80 || el.clientWidth < 200 || el.hasAttribute('data-capture-nogrow')) continue;
    const oy = getComputedStyle(el).overflowY;
    if (oy === 'auto' || oy === 'scroll' || oy === 'hidden' || oy === 'clip') { best = el; most = extra; }
  }
  if (!best) return 0;
  best.setAttribute('data-capture-grow', '');
  return most;
}
function markedOverflow() {
  const el = document.querySelector('[data-capture-grow]');
  return el ? el.scrollHeight - el.clientHeight : 0;
}
/** Leaves the marked panel alone from now on; returns how much of it a person could still scroll to (0 if it only clips). */
function leaveMarked() {
  const el = document.querySelector('[data-capture-grow]');
  if (!el) return 0;
  el.removeAttribute('data-capture-grow');
  el.setAttribute('data-capture-nogrow', '');
  const oy = getComputedStyle(el).overflowY;
  return oy === 'auto' || oy === 'scroll' ? el.scrollHeight - el.clientHeight : 0;
}
function clearGrowMarks() {
  document.querySelectorAll('[data-capture-grow],[data-capture-nogrow]').forEach((e) => { e.removeAttribute('data-capture-grow'); e.removeAttribute('data-capture-nogrow'); });
}

const sameRects = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Why only part of a box's element is in the picture, and what to do about it.
 * "took": for the left, top, right and bottom edge, what took it away (null = that edge is in the picture).
 * Reads like:  cut: 134×54 of its 210×54 px show; its right edge is scrolled out of view: add a scrollTo step for this same target
 */
function cutWhy(took, shown, whole) {
  const names = ['left', 'top', 'right', 'bottom'];
  const byCause = {};
  took.forEach((cause, k) => { if (cause) (byCause[cause] = byCause[cause] || []).push(names[k]); });
  const edges = (list) => (list.length === 1 ? `its ${list[0]} edge is` : `its ${list.slice(0, -1).join(', ')} and ${list[list.length - 1]} edges are`);
  const say = {
    scroll: (e) => `${edges(e)} scrolled out of view: add a scrollTo step for this same target`,
    big: (e) => `${edges(e)} scrolled out of view, and it is larger than the space it scrolls in, so no one picture holds it whole`,
    clip: (e) => `${edges(e)} hidden by the element around it, which does not scroll: the page itself shows no more of it`,
    window: (e) => `${edges(e)} outside the window, which does not scroll that way: use a larger "viewport"`,
    picture: (e) => `${edges(e)} outside the picture: the "clip" ends there`,
    page: (e) => `${edges(e)} outside the page`,
  };
  const parts = Object.keys(byCause).map((cause) => say[cause](byCause[cause]));
  return `cut: ${shown[0]}×${shown[1]} of its ${whole[0]}×${whole[1]} px show${parts.length ? `; ${parts.join('; ')}` : ''}`;
}

/**
 * Takes the picture and measures the boxes in it.
 * Returns { png, width, height, boxes, notes[], warnings[] } — or throws only if no picture could be taken at all.
 */
async function shoot(page, shot, env) {
  const notes = [];
  const warnings = [];
  const boxSpecs = Array.isArray(shot.boxes) ? shot.boxes : [];
  const clipSpec = shot.clip && typeof shot.clip === 'object' ? shot.clip : null;
  const mode = clipSpec ? 'element' : shot.clip === 'full' ? 'full' : 'viewport';
  const look = (spec) => pick(page, spec).catch(() => NOT_THERE);

  /* find each box's element once; one more look a moment later for the ones not there yet */
  const found = [];
  for (const b of boxSpecs) found.push(await look(b));
  if (found.some((f) => !f.locator)) {
    await page.waitForTimeout(350);
    for (let i = 0; i < boxSpecs.length; i++) if (!found[i].locator) found[i] = await look(boxSpecs[i]);
  }
  boxSpecs.forEach((b, i) => { const said = matchNote(found[i]); if (said) warnings.push(`box "${b.label}" (${describeTarget(b)}): ${said}`); });
  let clipLocator = null;
  if (clipSpec) {
    const hit = await look(clipSpec);
    clipLocator = hit.locator;
    if (!clipLocator) notes.push(`the clip target (${describeTarget(clipSpec)}) is not on the page; the window was saved instead`);
    else if (matchNote(hit)) warnings.push(`the clip target (${describeTarget(clipSpec)}): ${matchNote(hit)}`);
  }

  /* bring what the picture is about into the window (never for "full": that picture holds the whole page anyway, and
   * never when the picture's own actions scroll: then the steps say where the page stands) */
  const ownScroll = (Array.isArray(shot.actions) ? shot.actions : []).some((a) => a && a.do === 'scrollTo');
  let restoreViewport = null;
  if (mode === 'full') {
    const size = page.viewportSize();
    let height = size.height;
    let stillScrolls = 0;
    for (let pass = 0; pass < 8; pass++) {
      const extra = await page.evaluate(markTallestOverflow).catch(() => 0);
      if (!(extra > 1)) break;
      const next = Math.min(MAX_FULL_HEIGHT, height + Math.ceil(extra));
      if (next <= height) { notes.push(`the page is taller than ${MAX_FULL_HEIGHT}px; the picture stops there`); break; }
      restoreViewport = size;
      await page.setViewportSize({ width: size.width, height: next });
      await page.waitForTimeout(250);
      const left = await page.evaluate(markedOverflow).catch(() => 0);
      if (left > extra - 2) { // no better off: this panel's height does not follow the window
        await page.setViewportSize({ width: size.width, height });
        await page.waitForTimeout(150);
        stillScrolls = Math.max(stillScrolls, await page.evaluate(leaveMarked).catch(() => 0));
      } else height = next;
    }
    await page.evaluate(clearGrowMarks).catch(() => {});
    if (stillScrolls > 1) notes.push(`one part of the page still scrolls by ${Math.round(stillScrolls)}px however tall the window is, so that much of it is not in the picture`);
  } else if (shot.scroll !== false && !ownScroll) {
    const lead = clipLocator || (found[0] && found[0].locator) || null;
    const r = await rectOf(lead);
    if (r && !r.hidden) {
      const [l, t, rt, bt] = r.seen;
      const out = rt - l <= 0 || bt - t <= 0 || rt <= 0 || bt <= 0 || l >= r.win[0] || t >= r.win[1];
      if (out) { await lead.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(200); notes.push(clipLocator ? 'scrolled the clip target into the window' : `scrolled box "${boxSpecs[0].label}" into the window`); }
    }
  }

  const measureAll = async () => {
    const out = { clip: clipLocator ? await rectOf(clipLocator) : null, boxes: [] };
    for (let i = 0; i < found.length; i++) {
      let r = await rectOf(found[i].locator);
      if (r && r.gone) { found[i] = await look(boxSpecs[i]); r = await rectOf(found[i].locator); } // the page took it away and drew it again: found again
      out.boxes.push(r);
    }
    return out;
  };

  let png = null, measured = null, origin = [0, 0], settled = false;
  try {
    for (let attempt = 0; attempt < 3 && !settled; attempt++) {
      if (attempt) await page.waitForTimeout(250);
      const before = await measureAll();
      const options = { type: 'png', animations: 'disabled', caret: 'hide', scale: 'css' };
      if (mode === 'full') options.fullPage = true; // the picture starts at the page's own top-left corner
      else if (mode === 'element' && before.clip && !before.clip.hidden) {
        const [l, t, r, b] = before.clip.seen;
        const [ww, wh] = before.clip.win;
        const x0 = Math.max(0, Math.floor(l)), y0 = Math.max(0, Math.floor(t));
        const x1 = Math.min(ww, Math.ceil(r)), y1 = Math.min(wh, Math.ceil(b));
        if (x1 - x0 >= 1 && y1 - y0 >= 1) {
          options.clip = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
          origin = [x0, y0];
          const [fl, ft, fr, fb] = before.clip.full;
          if (attempt === 0 && (fr - fl > x1 - x0 + 1 || fb - ft > y1 - y0 + 1)) notes.push('the clip target is larger than what shows in the window; the picture holds the visible part');
        } else { origin = [0, 0]; if (attempt === 0) notes.push('the clip target is outside the window; the window was saved instead'); }
      } else origin = [0, 0];
      png = await page.screenshot(options);
      const after = await measureAll();
      settled = sameRects(before, after);
      measured = after;
    }
  } finally {
    if (restoreViewport) await page.setViewportSize(restoreViewport).catch(() => {});
  }
  if (!settled) notes.push('the page was still moving when the picture was taken; box positions may be a few pixels off');

  const size = pngSize(png);
  const width = size.width, height = size.height; // saved at CSS-pixel size ("scale: css"), so these are the units the boxes use

  const boxes = boxSpecs.map((b, i) => {
    const label = String(b.label);
    const r = measured.boxes[i];
    if (!found[i].locator || !r) return { label, found: false, why: whyNot(found[i]) };
    if (r.hidden) return { label, found: false, why: 'it is on the page but not visible' };
    const shift = mode === 'full' ? [r.scroll[0], r.scroll[1]] : [-origin[0], -origin[1]];
    const rect = (q) => [q[0] + shift[0], q[1] + shift[1], q[2] + shift[0], q[3] + shift[1]];
    const full = rect(r.full);
    const seen = rect(r.seen);
    const x0 = Math.max(0, Math.round(seen[0])), y0 = Math.max(0, Math.round(seen[1]));
    const x1 = Math.min(width, Math.round(seen[2])), y1 = Math.min(height, Math.round(seen[3]));
    if (x1 - x0 < 1 || y1 - y0 < 1) {
      /* a "full" picture already holds everything the window's own scroll reaches; what a panel scrolls away, it does not */
      const scrolledAway = r.scrolledOut || (mode !== 'full' && r.offWindow);
      return { label, found: false, why: scrolledAway ? 'scrolled out of view: add a scrollTo step' : r.clippedOut ? 'hidden by the element around it, which does not scroll: the page itself is not showing it' : 'it is on the page but outside the picture' };
    }
    const box = { label, found: true, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    const whole = [Math.round(full[2] - full[0]), Math.round(full[3] - full[1])];
    if (Math.abs((full[2] - full[0]) - box.w) > 1.5 || Math.abs((full[3] - full[1]) - box.h) > 1.5) {
      box.cut = true; // only part of it shows in the picture; "why" says which edge is missing, what took it, and what to do
      /* what took each edge: a parent (measured in the page), or the edge of the picture itself */
      const took = r.cutBy.slice();
      const edgeOfPicture = mode === 'element' ? 'picture' : mode === 'full' ? 'page' : null;
      [seen[0] < -0.5, seen[1] < -0.5, seen[2] > width + 0.5, seen[3] > height + 0.5].forEach((over, k) => { if (over) took[k] = edgeOfPicture || (r.winMore[k] ? 'scroll' : 'window'); });
      const missing = [x0 - full[0] > 1, y0 - full[1] > 1, full[2] - x1 > 1, full[3] - y1 > 1];
      box.why = cutWhy(took.map((cause, k) => (missing[k] ? cause || 'clip' : null)), [box.w, box.h], whole);
    }
    if (r.under) { // its numbers are right, but the picture shows something else over part of it
      box.cut = true;
      const pinned = 'under something pinned in place (a pinned column or header)';
      box.why = box.why ? `${box.why}; part of it is also ${pinned}` : `cut: part of it is ${pinned}: add a scrollTo step for this same target`;
    } else if (r.covered && !box.why) {
      box.why = 'something laid over the page (an open drawer or dialog, or the layer that dims the page) is over all of it: look at the checking copy to see whether it still shows';
    }
    if (box.w < TOO_SMALL || box.h < TOO_SMALL) {
      if (whole[0] >= TOO_SMALL && whole[1] >= TOO_SMALL) warnings.push(`box "${label}" (${describeTarget(b)}): only ${box.w}×${box.h} px of it show in the picture, too little to mark anything. Its "why" says what cut it.`);
      else {
        box.why = `only ${box.w}×${box.h} px: almost certainly the wrong element`;
        warnings.push(`box "${label}" (${describeTarget(b)}) is only ${box.w}×${box.h} px: too small to see, so it is almost certainly the wrong element. Point it at the element you can see: its whole text, an "nth", or a selector.`);
      }
    }
    return box;
  });
  return { png, width, height, boxes, notes, warnings };
}

/* ── the checking copy: the picture with its boxes drawn on it ──────────────────────────────────────── */
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * The blank pages the checking copies are drawn on. They live in a context of their own that never opens the product,
 * so no picture's context is touched; and they are kept for all the copies, because opening a page for each copy cost
 * more than drawing it (measured: 188 ms a copy with a new page each time, 103 ms on a page that is kept).
 * They are drawn when the pictures are done, not beside them. Measured on one product, 16 pictures with 32 boxes, 3 at a
 * time: drawn beside the pictures, each copy held the other pictures up while it was drawn, and the run took 3 to 5 s
 * longer (7 to 15%); drawn at the end, the 16 copies take 1.3 to 2 s together, and by the clock the whole command took
 * 2.3 s longer on average (53.9 s against 51.5 s, five runs each way on a busy machine: under 5%, and less than the
 * spread between two runs of the same script).
 */
function drawingBoards(browser, scale) {
  let context = null; // opened when the first copy is drawn
  const free = [];
  return {
    async take() {
      if (free.length) return free.pop();
      if (!context) context = browser.newContext({ deviceScaleFactor: scale });
      return (await context).newPage();
    },
    give(page) { free.push(page); },
    async close() { if (context) await context.then((c) => c.close()).catch(() => {}); },
  };
}

/**
 * A second PNG for the person checking the boxes: the saved picture, every found box drawn on it with its label, and
 * under the picture one line a box (its numbers, or why it was not found). The boxes are drawn from the numbers that
 * go into shots.json, never measured again, so it shows exactly where the review page will draw them. It is laid out
 * on a blank page of its own; the product's page is not touched, and the real picture stays clean. Returns the PNG.
 */
async function checkCopy(boards, got, boxSpecs) {
  const W = got.width, H = got.height;
  const ink = '#d4006a';
  const tags = []; // where the labels already drawn sit, so two boxes on one spot do not hide each other's label
  const rings = [], labels = []; // every ring is drawn before any label, so no ring runs across a label
  got.boxes.forEach((b) => {
    if (!b.found) return;
    /* the ring goes AROUND the box, so what is in it still shows; where the box touches the picture's edge, the ring
     * comes that much inside, so it is never lost off the picture */
    const pad = b.w < 12 || b.h < 12 ? 2 : 0; // a small box gets a little air, or the ring would be all there is to see
    const left = Math.max(2, b.x - pad), top = Math.max(2, b.y - pad);
    const right = Math.max(left + 1, Math.min(W - 2, b.x + b.w + pad)), bottom = Math.max(top + 1, Math.min(H - 2, b.y + b.h + pad));
    const tagWidth = 12 + 7 * String(b.label).length;
    const tagTop = top >= 20 ? top - 19 : Math.min(H - 16, bottom + 3);
    let tagLeft = Math.max(0, Math.min(left - 2, W - tagWidth));
    for (let turn = 0; turn < tags.length; turn++) {
      const over = tags.find((t) => Math.abs(t.top - tagTop) < 16 && tagLeft < t.left + t.width + 2 && t.left < tagLeft + tagWidth + 2);
      if (!over) break;
      tagLeft = over.left + over.width + 2; // moved along, to the right of the label in its way
    }
    tags.push({ left: tagLeft, top: tagTop, width: tagWidth });
    rings.push(`<div class="b${b.cut ? ' cut' : ''}" style="left:${left}px;top:${top}px;width:${right - left}px;height:${bottom - top}px"></div>`);
    labels.push(`<div class="t" style="left:${tagLeft}px;top:${tagTop}px">${escapeHtml(b.label)}</div>`);
  });
  const drawn = rings.join('') + labels.join('');
  const lines = got.boxes.map((b, i) => {
    const target = escapeHtml(describeTarget(boxSpecs[i] || {}));
    return b.found
      ? `<div class="r"><b>${escapeHtml(b.label)}</b> ${target} <i>${b.w}×${b.h} at ${b.x},${b.y}</i>${b.why ? ` <u>${escapeHtml(b.why)}</u>` : ''}</div>`
      : `<div class="r no"><b>${escapeHtml(b.label)}</b> ${target} <u>NOT FOUND: ${escapeHtml(b.why || '')}</u></div>`;
  }).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    html, body { margin: 0; background: #fff; }
    body { width: ${Math.max(W, 480)}px; font: 12px/18px Arial, Helvetica, sans-serif; color: #111; }
    .p { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
    .p img { display: block; width: ${W}px; height: ${H}px; }
    .b { position: absolute; outline: 2px solid ${ink}; box-shadow: 0 0 0 3px rgba(255,255,255,.9); }
    .b.cut { outline-style: dashed; }
    .t { position: absolute; height: 16px; padding: 0 5px; font: 700 11px/16px Arial, Helvetica, sans-serif; color: #fff; background: ${ink}; outline: 1px solid rgba(255,255,255,.9); white-space: nowrap; }
    .l { padding: 8px 10px 10px; background: #f4f4f5; border-top: 2px solid ${ink}; }
    .r b { display: inline-block; min-width: 14px; padding: 0 5px; margin-right: 4px; color: #fff; background: ${ink}; text-align: center; }
    .r.no b { background: #666; }
    .r i { color: #555; font-style: normal; margin-left: 6px; }
    .r u { text-decoration: none; margin-left: 6px; color: #a40000; }
  </style></head><body><div class="p"><img src="data:image/png;base64,${got.png.toString('base64')}" alt="">${drawn}</div><div class="l">${lines}</div></body></html>`;
  const page = await boards.take();
  try {
    await page.setViewportSize({ width: Math.max(W, 480), height: Math.max(200, Math.min(H + 40, 1200)) });
    await page.setContent(html, { waitUntil: 'load', timeout: 15000 });
    const png = await page.screenshot({ type: 'png', fullPage: true, scale: 'css' });
    boards.give(page);
    return png;
  } catch (e) {
    await page.close().catch(() => {}); // a page that failed is not used again
    throw e;
  }
}

/* reviews/<runId>/check/ is shared. The checker of the finished review page (page-look.cjs) keeps its own pictures
 * there, every one named page-….png. This script never writes and never deletes a file of that name: a picture whose
 * id starts with "page-" gets no checking copy, and its warnings say so. */
const sharedCheckName = (id) => /^page-/i.test(String(id));

/**
 * Draws the checking copies that were asked for, when every picture has been taken, three at a time.
 * Not beside the pictures: a browser that is drawing a copy holds up the pictures being taken in its other windows for
 * as long as the copy takes, so each copy cost every lane its time (see the measurement beside drawingBoards).
 * Each copy is written, and named in its picture's entry ("check"), in one turn at shots.json, and only if that entry
 * is still the one this run wrote: a picture that another run has taken again or forgotten meanwhile is left alone.
 * A copy that cannot be made is a line in that picture's "warnings", never a failure of the run.
 */
async function drawCopies(browser, env, dir, list) {
  if (!list.length) return;
  const file = path.join(dir, 'shots.json');
  const boards = drawingBoards(browser, env.scale);
  let next = 0;
  const lane = async () => {
    for (;;) {
      const job = list[next++];
      if (!job) return;
      const entry = job.entry;
      let png = null, failed = null;
      try {
        assertInRun(env.pack, env.runId, path.join(dir, 'check'), 'write a checking copy', 'written');
        const picture = fs.readFileSync(path.join(dir, 'shots', `${job.id}.png`));
        png = await checkCopy(boards, { png: picture, width: entry.width, height: entry.height, boxes: entry.boxes }, job.specs);
      } catch (err) { failed = oneLine(err); }
      try {
        await withShotsLock(env.pack, file, async () => {
          const { data, broken } = readShots(file);
          const stored = broken ? null : data.shots[job.id];
          if (!stored || stored.takenAt !== entry.takenAt) return; // no longer this run's picture: nothing of it is touched
          if (png) {
            lib.writeBytes(env.pack, path.join(dir, 'check', `${job.id}.png`), png);
            entry.check = `check/${job.id}.png`;
          } else entry.warnings = (entry.warnings || []).concat(`the checking copy (the picture with its boxes drawn on it) could not be made: ${failed}`);
          data.shots[job.id] = entry.check ? Object.assign({ file: entry.file, check: entry.check }, entry) : entry; // "check" sits beside "file"
          lib.writeJson(env.pack, file, data);
        });
      } catch (err) { /* shots.json could not be changed: the picture and its entry stand as they are, without a copy */ }
    }
  };
  try { await Promise.all(Array.from({ length: Math.min(3, list.length) }, lane)); } finally { await boards.close(); }
}

/** Takes away a checking copy that no longer belongs to its picture. Stays inside the run's own check folder, links followed. */
function dropCheck(env, dir, id) {
  if (sharedCheckName(id)) return;
  const file = path.join(dir, 'check', `${id}.png`);
  try {
    if (!fs.lstatSync(file).isFile()) return;
    assertInRun(env.pack, env.runId, path.join(dir, 'check'), 'delete a checking copy');
    fs.unlinkSync(file);
  } catch (e) { /* not there, or not this run's to delete */ }
}

/* Run in the page, around the persona's steps: which field had the keyboard focus, and putting it back there.
 * The field is remembered by what it is (tag, id, name, label, placeholder), because a page may redraw it. */
function rememberFocus() {
  const el = document.activeElement;
  window.__captureFocus = el && el !== document.body && el !== document.documentElement
    ? { el, tag: el.tagName, id: el.id || null, name: el.getAttribute('name'), label: el.getAttribute('aria-label'), placeholder: el.getAttribute('placeholder') }
    : null;
}
function restoreFocus() {
  const was = window.__captureFocus;
  delete window.__captureFocus;
  const now = document.activeElement;
  if (!was) { if (now && now !== document.body && typeof now.blur === 'function') now.blur(); return; }
  let el = was.el && was.el.isConnected ? was.el : null;
  if (!el) {
    const same = (c) => c.tagName === was.tag && (c.id || null) === was.id && c.getAttribute('name') === was.name && c.getAttribute('aria-label') === was.label && c.getAttribute('placeholder') === was.placeholder;
    if (was.id || was.name || was.label || was.placeholder) el = [...document.getElementsByTagName(was.tag)].find(same) || null;
  }
  if (el && el !== now) el.focus({ preventScroll: true }); // a field that is gone for good is left alone: the page chose a new focus
}

/* ── one picture: its own context, from sign-in to the saved PNG ────────────────────────────────────── */
/* A job is one picture ready to take: { shot, side, base, from, persona, theme, viewport }.
 *
 * EVERY PICTURE GETS A CONTEXT OF ITS OWN. A context is the browser's unit of "nothing shared": its own cookies,
 * localStorage, sessionStorage, cache and tab. A context shared by several pictures (as this script did at first, one
 * per persona + theme) hands each picture whatever the one before it left behind: a view chosen in one picture was
 * still chosen in the next, so the order of the steps file decided what a picture showed. Clearing the storage of a
 * shared context and signing in again was measured too: it is no faster (16 pictures, three runs each: 45.0 s against
 * 45.1 s; the time goes into signing in, which both have to do) and it can only clear the addresses it knows the
 * pictures visited, so it is a promise with a hole in it. A new context is the whole promise at the same price. */
async function openSession(browser, job, env) {
  const context = await browser.newContext({
    viewport: { width: job.viewport.width, height: job.viewport.height },
    deviceScaleFactor: env.scale,
    colorScheme: job.theme === 'dark' ? 'dark' : job.theme === 'light' ? 'light' : undefined,
  });
  const session = { context, page: null, error: null, pageErrors: [] };
  try {
    const page = session.page = await context.newPage();
    page.on('pageerror', (e) => { if (session.pageErrors.length < 20) session.pageErrors.push(oneLine(e).slice(0, 240)); });
    const e = Object.assign({}, env, { base: job.base });
    session.error = await runActions(page, env.open.signIn || [], e, 'sign-in');
    if (!session.error && page.url() === 'about:blank') {
      try { await navigate(page, absUrl(job.base, '/'), e); } catch (err) { session.error = `opening ${job.base}: ${oneLine(err)}`; }
    }
    if (!session.error && env.apply.theme === 'once') session.error = await runActions(page, env.open.themes[job.theme], e, `theme "${job.theme}"`);
    if (!session.error && env.apply.persona === 'once') session.error = await runActions(page, env.open.personas[job.persona].enter || [], e, `persona "${job.persona}"`);
  } catch (err) {
    session.error = `opening a browser page: ${oneLine(err)}`;
  }
  return session;
}

/* Hidden two ways at once: a style rule, which still holds if the page redraws the overlay, and on the elements
 * themselves, which still works on a page that refuses added style rules. Both are undone after the picture. */
async function hideOverlays(page, selectors) {
  if (!selectors.length) return;
  await page.evaluate((list) => {
    try {
      const style = document.createElement('style');
      style.setAttribute('data-capture-hide', '');
      document.head.appendChild(style);
      for (const sel of list) { try { style.sheet.insertRule(`${sel} { display: none !important; }`, style.sheet.cssRules.length); } catch (e) { /* a selector the browser cannot read hides nothing */ } }
    } catch (e) { /* the page refuses added styles; the elements are hidden one by one below */ }
    for (const sel of list) {
      let els = [];
      try { els = document.querySelectorAll(sel); } catch (e) { continue; }
      for (const el of els) {
        if (el.hasAttribute('data-capture-hidden')) continue;
        el.setAttribute('data-capture-hidden', el.style.getPropertyValue('display') + '|' + el.style.getPropertyPriority('display'));
        el.style.setProperty('display', 'none', 'important');
      }
    }
  }, selectors).catch(() => {});
}
const showOverlays = (page) => page.evaluate(() => {
  document.querySelectorAll('style[data-capture-hide]').forEach((s) => s.remove());
  document.querySelectorAll('[data-capture-hidden]').forEach((el) => {
    const [value, priority] = el.getAttribute('data-capture-hidden').split('|');
    if (value) el.style.setProperty('display', value, priority); else el.style.removeProperty('display');
    el.removeAttribute('data-capture-hidden');
  });
}).catch(() => {});

/** The entry of a picture that was not taken (or not yet): where it would have been taken from, and why it was not. */
function blankEntry(job, error) {
  const shot = job.shot;
  const url = typeof shot.url === 'string' && shot.url ? (job.base ? absUrl(job.base, shot.url) : shot.url) : null;
  return {
    file: null, width: null, height: null, url,
    side: job.side || null, baseUrl: job.base || null, baseUrlFrom: job.from || null,
    persona: job.persona || null, theme: job.theme || null,
    boxes: (Array.isArray(shot.boxes) ? shot.boxes : []).map((b) => ({ label: String(b && b.label), found: false, why: 'no picture was taken' })),
    error, takenAt: lib.nowIso(), ms: 0,
  };
}

async function takeOne(session, job, env, dir) {
  const page = session.page;
  const shot = job.shot;
  const e = Object.assign({}, env, { base: job.base });
  const entry = blankEntry(job, null);
  const warnings = [];
  const errorsBefore = session.pageErrors.length;
  let error = null;
  try { await navigate(page, absUrl(job.base, shot.url), e); } catch (err) { error = `opening ${shot.url}: ${oneLine(err)}`; }
  if (!error && env.ready.length) error = await runActions(page, env.ready, e, 'waiting for the page to be ready');
  if (!error && env.apply.theme === 'every-page') error = await runActions(page, env.open.themes[job.theme], e, `theme "${job.theme}"`);
  if (!error && env.apply.persona === 'every-page' && (env.open.personas[job.persona].enter || []).length) {
    await page.evaluate(rememberFocus).catch(() => {});
    error = await runActions(page, env.open.personas[job.persona].enter, e, `persona "${job.persona}"`);
    await page.evaluate(restoreFocus).catch(() => {});
  }
  /* ENTERING THE PERSONA LEAVES NO TRACE. Its clicks leave the pointer resting on the page (a hover in the picture)
   * and take the keyboard focus from wherever the page had put it (a focus ring gone, or a new one). So the pointer
   * is moved off the page and the focus is put back on the same field, before the shot's own actions run. */
  await page.mouse.move(-10, -10).catch(() => {});
  if (!error) error = await runActions(page, shot.actions || [], e, 'the shot\'s actions', warnings);
  if (!error && env.ready.length && (shot.actions || []).length) error = await runActions(page, env.ready, e, 'waiting for the page to be ready before the picture');
  try {
    await hideOverlays(page, env.hide);
    await page.waitForTimeout(env.waitMs);
    await Promise.race([page.evaluate(() => (document.fonts ? document.fonts.ready.then(() => true) : true)), sleep(2500)]).catch(() => {});
    const got = await shoot(page, shot, env);
    const rel = `shots/${shot.id}.png`;
    lib.writeBytes(env.pack, path.join(dir, 'shots', `${shot.id}.png`), got.png);
    entry.file = rel; entry.width = got.width; entry.height = got.height; entry.boxes = got.boxes;
    if (got.notes.length) entry.notes = got.notes;
    warnings.push(...got.warnings);
    entry.url = page.url();
    /* The copy an earlier take left goes now: it shows a picture that is no longer the one on disk. A picture with
     * boxes gets its own when every picture has been taken (drawCopies). */
    dropCheck(env, dir, shot.id);
    if (got.boxes.length && sharedCheckName(shot.id)) {
      warnings.push(`no checking copy (the picture with its boxes drawn on it) was made: check/${shot.id}.png is a name the review page's own checking pictures use (check/page-….png). Give the picture an id that does not start with "page-" to get one.`);
    } else if (got.boxes.length) env.copies.push({ id: shot.id, entry, specs: shot.boxes });
  } catch (err) {
    error = error ? `${error} · and no picture could be taken: ${oneLine(err)}` : `no picture could be taken: ${oneLine(err)}`;
  }
  await showOverlays(page);
  entry.error = error;
  if (warnings.length) entry.warnings = warnings;
  entry.clip = shot.clip && typeof shot.clip === 'object' ? shot.clip : shot.clip === 'full' ? 'full' : 'viewport';
  const fresh = session.pageErrors.slice(errorsBefore, errorsBefore + 3);
  if (fresh.length) entry.pageErrors = fresh;
  return entry; // the same object the copy was asked for with: drawCopies reads its "takenAt" and gives it its "check"
}

/** One picture from start to finish, in a context opened for it and closed after it. Never throws. */
async function takePicture(browser, job, env, dir) {
  const started = Date.now();
  let session = null;
  let entry;
  try {
    session = await openSession(browser, job, env);
    if (session.error) { // one more try: the first page of a context is the slowest to arrive
      await session.context.close().catch(() => {});
      session = await openSession(browser, job, env);
    }
    entry = session.error ? blankEntry(job, session.error) : await takeOne(session, job, env, dir);
  } catch (err) {
    entry = blankEntry(job, oneLine(err));
  } finally {
    if (session) await session.context.close().catch(() => {});
  }
  entry.takenAt = lib.nowIso();
  entry.ms = Date.now() - started;
  return entry;
}

/* ── shots.json: one writer at a time ───────────────────────────────────────────────────────────────── */
/** shots.json as it is now: { data, broken }. "broken" says why a file that is there cannot be used (null when fine). */
function readShots(file) {
  const read = lib.tryReadJson(file);
  if (!read.exists) return { data: { shots: {} }, broken: null };
  const v = read.value;
  const good = read.ok && v && typeof v === 'object' && !Array.isArray(v) && v.shots && typeof v.shots === 'object' && !Array.isArray(v.shots);
  return good ? { data: v, broken: null } : { data: { shots: {} }, broken: read.ok ? 'it is not { "shots": { ... } }' : read.error };
}

/* A turn at shots.json: the shared lock (lib.cjs withLock), asked for again when taking it fails for a reason that is
 * not about this file's content. On Windows, taking the lock in the very instant another run lets go of it fails with
 * "operation not permitted" instead of "already there"; four writers at once hit that about once in 600 turns. The work
 * has not started when that happens, so asking again can never do it twice. */
async function withShotsLock(pack, file, work) {
  for (let attempt = 0; ; attempt++) {
    let began = false;
    try { return await lib.withLock(pack, file, async () => { began = true; return work(); }); } catch (e) {
      if (began || attempt >= 80 || !['EPERM', 'EACCES', 'EBUSY'].includes(e && e.code)) throw e;
      await sleep(10 + attempt * 5);
    }
  }
}

/* Read, change and write under the file's lock, so two runs writing the same run folder at once lose nothing: each
 * adds its own entries to whatever the other has written by then. */
async function mergeShots(pack, dir, entries, warnings) {
  const file = path.join(dir, 'shots.json');
  await withShotsLock(pack, file, async () => {
    const { data, broken } = readShots(file);
    if (broken) { // never written over: someone's pictures may be in it
      const kept = path.join(dir, `shots.unreadable-${Date.now()}.json`);
      lib.assertInside(pack, kept);
      fs.renameSync(file, kept);
      if (warnings) warnings.push(`shots.json was there but could not be used (${broken}). It was kept as ${path.basename(kept)} and a new shots.json was started.`);
    }
    for (const [id, entry] of Object.entries(entries)) data.shots[id] = entry;
    lib.writeJson(pack, file, data);
  });
}

/* ── forgetting pictures (--forget, --fresh) ────────────────────────────────────────────────────────── */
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

/** Stops unless the folder really is this run's own, or inside it, links followed: reviews/<runId>/ of this pack, nowhere else. */
function assertInRun(pack, runId, folder, what, nothing = 'removed') {
  const home = path.join(realPath(pack), 'reviews', String(runId));
  const real = realPath(folder);
  if (!lib.isInside(home, real)) {
    throw lib.problem(`Refusing to ${what}: ${lib.toPosix(folder)} is really ${lib.toPosix(real)}, which is outside this run's folder (reviews/${runId}/). Nothing was ${nothing}.`);
  }
}
/** The places --forget and --fresh change: the run folder (shots.json), its shots folder (the pictures) and its check folder (their checking copies). */
const PICTURE_FOLDERS = ['shots', 'check'];
function assertRunIsItsOwn(pack, dir, runId) {
  assertInRun(pack, runId, dir, 'change shots.json');
  assertInRun(pack, runId, path.join(dir, 'shots'), 'delete pictures');
  assertInRun(pack, runId, path.join(dir, 'check'), 'delete checking copies');
}

/** The ids given to --forget, as a list; stops on anything that is not a plain picture id (so a path can never get in). */
function idList(value, flag) {
  const ids = value === true ? [] : [...new Set(String(value).split(',').map((s) => s.trim()).filter(Boolean))];
  if (!ids.length) throw lib.problem(`${flag} needs the picture ids, separated by commas: ${flag} id,id`);
  for (const id of ids) {
    if (!SHOT_ID.test(id)) throw lib.problem(`${flag}: ${JSON.stringify(id)} is not a picture id (letters, digits, dot, dash and underscore, starting with a letter or a digit). A picture is only ever reviews/<runId>/shots/<id>.png, with its checking copy at reviews/<runId>/check/<id>.png, and nothing outside those two folders is touched. Nothing was removed.`);
  }
  return ids;
}

/** --forget: the entries leave shots.json; their pictures and checking copies are deleted. Returns { asked, removed, filesDeleted, notThere, leftAlone }. */
async function forgetShots(pack, dir, runId, ids) {
  const file = path.join(dir, 'shots.json');
  assertRunIsItsOwn(pack, dir, runId);
  const out = { asked: ids, removed: [], filesDeleted: [], notThere: [], leftAlone: [] };
  const hadEntry = new Set();
  if (fs.existsSync(file)) {
    await withShotsLock(pack, file, async () => {
      const { data, broken } = readShots(file);
      if (broken) throw lib.problem(`shots.json cannot be used (${broken}), so no entry can be taken out of it. Nothing was removed.`);
      for (const id of ids) if (Object.prototype.hasOwnProperty.call(data.shots, id)) { delete data.shots[id]; hadEntry.add(id); }
      if (hadEntry.size) lib.writeJson(pack, file, data);
    });
  }
  const listed = {};
  for (const folder of PICTURE_FOLDERS) {
    const at = path.join(dir, folder);
    listed[folder] = new Map((fs.existsSync(at) ? fs.readdirSync(at, { withFileTypes: true }) : []).map((item) => [item.name, item]));
  }
  for (const id of ids) {
    const name = `${id}.png`;
    let hadFile = false;
    for (const folder of PICTURE_FOLDERS) {
      if (folder === 'check' && sharedCheckName(id)) continue; // that name is the page checker's, never a checking copy
      const item = listed[folder].get(name); // the exact name: on a disk that ignores capitals, "a.png" is never taken for "A.png"
      if (item && item.isFile()) { fs.unlinkSync(path.join(dir, folder, name)); out.filesDeleted.push(`${folder}/${name}`); hadFile = true; }
      else if (item) out.leftAlone.push(`${folder}/${name}`); // a folder or a link under a picture's name is not a file this script made
    }
    (hadEntry.has(id) || hadFile ? out.removed : out.notThere).push(id);
  }
  return out;
}

/** --fresh: shots.json holds no picture, shots/ holds no file, and check/ holds no checking copy of a picture that
 * went (whatever else is kept in check/ is not this script's, and stays). Returns { entries, files, leftAlone }. */
async function emptyRun(pack, dir, runId) {
  const file = path.join(dir, 'shots.json');
  assertRunIsItsOwn(pack, dir, runId);
  const out = { entries: 0, files: 0, leftAlone: [] };
  const copies = new Set(); // the names a checking copy of a picture that goes may have
  const mine = (id) => { if (!sharedCheckName(id)) copies.add(`${id}.png`); };
  await withShotsLock(pack, file, async () => {
    const had = Object.keys(readShots(file).data.shots);
    out.entries = had.length;
    had.forEach(mine);
    lib.writeJson(pack, file, { shots: {} });
  });
  for (const folder of PICTURE_FOLDERS) {
    const at = path.join(dir, folder);
    if (!fs.existsSync(at)) continue;
    for (const item of fs.readdirSync(at, { withFileTypes: true })) {
      if (folder === 'shots' && /\.png$/i.test(item.name)) mine(item.name.slice(0, -4)); // a picture with no entry has a copy too
      if (folder === 'check' && !copies.has(item.name)) continue; // not the copy of a picture: not this script's to remove
      if (!item.isFile()) { out.leftAlone.push(`${folder}/${item.name}`); continue; } // a folder or a link is not a file this script made
      fs.unlinkSync(path.join(at, item.name));
      out.files++;
    }
  }
  return out;
}

/* ── reading the request ────────────────────────────────────────────────────────────────────────────── */
/** What is wrong with a shot before any browser opens, or null. */
function shotProblem(shot, open) {
  if (typeof shot.url !== 'string' || !shot.url) return 'the shot has no "url"';
  if (!open.personas || !open.personas[shot.persona]) return `open.json has no persona "${shot.persona}" (it has: ${Object.keys(open.personas || {}).join(', ') || 'none'})`;
  if (!open.themes || !Array.isArray(open.themes[shot.theme])) return `open.json has no theme "${shot.theme}" (it has: ${Object.keys(open.themes || {}).join(', ') || 'none'})`;
  const bad = actionListProblems(shot.actions === undefined ? [] : shot.actions, 'actions');
  if (bad.length) return bad.join('; ');
  if (shot.clip !== undefined && shot.clip !== null && shot.clip !== 'viewport' && shot.clip !== 'full') {
    if (typeof shot.clip !== 'object' || !lib.targetKind(shot.clip)) return '"clip" must be "viewport", "full" or {"selector": "css"}';
    if (nthProblem(shot.clip)) return `"clip": ${nthProblem(shot.clip)}`;
  }
  if (shot.boxes !== undefined && !Array.isArray(shot.boxes)) return '"boxes" must be a list';
  for (const [i, b] of (shot.boxes || []).entries()) {
    if (!b || typeof b !== 'object' || b.label === undefined || b.label === null || String(b.label) === '') return `boxes[${i}] has no "label"`;
    if (!lib.targetKind(b)) return `boxes[${i}] ("${b.label}") needs a "selector", a "text", or a "role" with a "name"`;
    if (nthProblem(b)) return `boxes[${i}] ("${b.label}"): ${nthProblem(b)}`;
  }
  return null;
}

/**
 * What input.json says about where each side of the review runs: { sides: { ours, given }, bad: { side: why }, warnings }.
 * Never throws. A side's address is null when input.json leaves it to the pack (or cannot be read at all).
 */
function readInput(dir) {
  const out = { sides: { ours: null, given: null }, bad: {}, warnings: [] }; // "standard" is never read from input.json
  const read = lib.tryReadJson(path.join(dir, 'input.json'));
  const so = 'so every picture without its own "baseUrl" was taken from open.json\'s "baseUrl", whichever side it names';
  if (!read.exists) { out.warnings.push(`input.json is missing from this run, ${so}.`); return out; }
  if (!read.ok || !read.value || typeof read.value !== 'object' || Array.isArray(read.value)) {
    out.warnings.push(`input.json cannot be read (${read.ok ? 'it is not a JSON object' : read.error}), ${so}.`);
    return out;
  }
  for (const side of INPUT_SIDES) {
    const v = read.value[side];
    if (v === undefined || v === null) continue; // that side is not described: the pack's own address
    if (typeof v !== 'object' || Array.isArray(v)) { out.bad[side] = `input.json "${side}" must be { "baseUrl": ..., ... } or null`; continue; }
    if (v.baseUrl === undefined || v.baseUrl === null) continue; // null = the pack's own address
    if (isAddress(v.baseUrl)) out.sides[side] = tidyAddress(v.baseUrl);
    else out.bad[side] = `input.json ${side}.baseUrl must be an http(s) address or null; got ${JSON.stringify(v.baseUrl)}`;
  }
  for (const side of Object.keys(out.bad)) out.warnings.push(`${out.bad[side]}. Pictures of side "${side}" without their own "baseUrl" were not taken.`);
  return out;
}

/**
 * Which copy of the product a picture is of, and the address it is opened at: { side, base, from } or { side, problem }.
 * The address is the first that is there: the picture's own "baseUrl" → input.json <side>.baseUrl → open.json baseUrl.
 */
function addressOf(shot, input, open) {
  const side = shot.side === undefined || shot.side === null ? 'ours' : shot.side;
  if (!SIDES.includes(side)) return { side: null, problem: `"side" must be "ours", "given" or "standard" (left out, it is "ours"); got ${JSON.stringify(shot.side)}` };
  const typed = shot.baseUrl !== undefined && shot.baseUrl !== null && shot.baseUrl !== '';
  if (side === 'standard') { // the product as the pack recorded it: open.json's address, whatever input.json or the picture says
    if (typed) return { side, problem: `a "standard" picture is always taken from open.json's "baseUrl" (the product as the pack recorded it), so it cannot have a "baseUrl" of its own; got ${JSON.stringify(shot.baseUrl)}. Take the "baseUrl" out, or use another "side"` };
    return { side, base: tidyAddress(open.baseUrl), from: 'open.json' };
  }
  if (typed) {
    if (!isAddress(shot.baseUrl)) return { side, problem: `"baseUrl" must be an http(s) address, or left out; got ${JSON.stringify(shot.baseUrl)}` };
    return { side, base: tidyAddress(shot.baseUrl), from: 'steps' };
  }
  if (input.bad[side]) return { side, problem: input.bad[side] };
  if (input.sides[side]) return { side, base: input.sides[side], from: 'input.json' };
  return { side, base: tidyAddress(open.baseUrl), from: 'open.json' };
}

/* ── the summary as short text (--lines) ────────────────────────────────────────────────────────────── */
/**
 * The end-of-run summary as short text, for a reader that cannot take a long JSON in one go. It says everything the
 * JSON form says except how long each picture took; a picture's address is the number of its line under "addresses".
 * A picture with nothing wrong is one line. Under a picture, indented: its error, its warnings, its notes, and every
 * box that is not found or has something to say (its "why"), with its label, its target and its numbers.
 *   summary: what the JSON form prints · results: id → the picture's entry · specs: id → its "boxes" in the steps file
 */
function summaryLines(summary, results, specs) {
  const out = [];
  const names = (a) => (a && a.length ? a.join(', ') : 'none');
  const flat = (s) => String(s).replace(/\s*[\r\n]+\s*/g, ' ');
  const forgotLine = (f) => `forgot (--forget): asked ${names(f.asked)} | removed ${names(f.removed)} | files deleted ${names(f.filesDeleted)} | not there ${names(f.notThere)} | left alone ${names(f.leftAlone)}`;
  if (!summary.shots) { // --forget by itself: no picture was taken
    out.push(`run ${summary.run} | pictures left ${summary.picturesLeft} | shots.json: ${summary.shotsFile}`, forgotLine(summary.forgot));
    return out.join('\n') + '\n';
  }
  const rows = summary.shots;
  const cutAll = rows.reduce((sum, r) => sum + (r.boxesCut ? r.boxesCut.length : 0), 0);
  out.push(`run ${summary.run} | saved ${summary.saved} of ${summary.asked} asked (in the steps file ${summary.inStepsFile}, skipped ${summary.skipped}) | with error ${summary.withError} | with warning ${summary.withWarning} | boxes: ${summary.boxes.found} found (${cutAll} cut), ${summary.boxes.notFound} not found | ${summary.ms} ms`);
  out.push(`shots.json: ${summary.shotsFile} | browser: ${summary.browser === null ? 'not started' : summary.browser} | ${summary.concurrency} at a time | ${summary.contexts} contexts`);
  if (summary.forgot) out.push(forgotLine(summary.forgot));
  if (summary.emptiedFirst) out.push(`emptied first (--fresh): ${summary.emptiedFirst.entries} entries, ${summary.emptiedFirst.files} files | left alone ${names(summary.emptiedFirst.leftAlone)}`);
  out.push(summary.addresses.length ? 'addresses:' : 'addresses: none');
  summary.addresses.forEach((a, i) => out.push(`  @${i + 1} ${a.baseUrl} | pictures ${a.pictures} | saved ${a.saved} | ours ${a.ours} | given ${a.given} | standard ${a.standard} | from ${names(a.from)}`));
  out.push(summary.warnings.length ? 'warnings:' : 'warnings: none');
  for (const w of summary.warnings) out.push(`  - ${flat(w)}`);
  if (!rows.length) { out.push('pictures: none'); return out.join('\n') + '\n'; }
  /* the persona and theme most pictures share are said once; a line names its own only when they differ */
  const pairOf = (r) => `${r.persona || 'no persona'} / ${r.theme || 'no theme'}`;
  const tally = {};
  for (const r of rows) tally[pairOf(r)] = (tally[pairOf(r)] || 0) + 1;
  const usual = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0];
  out.push(`pictures: id | side @address | saved (shots/<id>.png) | boxes | check (yes = check/<id>.png). Persona / theme is ${usual} unless a line names another.`);
  for (const r of rows) {
    const entry = results[r.id] || {};
    const boxes = Array.isArray(entry.boxes) ? entry.boxes : [];
    const at = summary.addresses.findIndex((a) => a.baseUrl === r.baseUrl);
    const parts = [r.id, `${r.side || 'no side'}${at >= 0 ? ` @${at + 1}` : ''}`];
    if (pairOf(r) !== usual) parts.push(pairOf(r));
    parts.push(r.file ? (r.error ? 'saved, WITH ERROR' : 'saved') : 'NOT SAVED');
    const found = boxes.filter((b) => b.found).length;
    const cut = boxes.filter((b) => b.found && b.cut).length;
    if (!boxes.length) parts.push('no boxes');
    else {
      parts.push(`boxes: ${found} found${cut ? ` (${cut} cut)` : ''}${boxes.length - found ? `, ${boxes.length - found} not found` : ''}`);
      if (r.file) parts.push(`check: ${r.check ? 'yes' : 'no'}`);
    }
    out.push(parts.join(' | '));
    if (r.error) out.push(`    error: ${flat(r.error)}`);
    for (const w of r.warnings || []) out.push(`    warning: ${flat(w)}`);
    for (const w of r.notes || []) out.push(`    note: ${flat(w)}`);
    if (!r.file && boxes.length) { out.push(`    no picture, so no box: ${boxes.map((b) => `"${b.label}"`).join(', ')}`); continue; }
    boxes.forEach((b, i) => {
      if (b.found && !b.why) return; // found, whole, nothing to say
      const spec = (specs[r.id] || [])[i] || {};
      const target = describeTarget(spec) + (spec.nth !== undefined && spec.nth !== null ? `, nth ${spec.nth}` : '');
      out.push(b.found ? `    box "${b.label}" (${target}) at ${b.x},${b.y},${b.w},${b.h}: ${flat(b.why)}` : `    box "${b.label}" (${target}) NOT FOUND: ${flat(b.why || '')}`);
    });
  }
  /* for a reader who sees only the end of the output: how much there was, and what sits at the top */
  const some = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  out.push(`end of run ${summary.run} | ${some(rows.length, 'picture line', 'picture lines')} above | at the top: ${some(summary.addresses.length, 'address', 'addresses')}, ${some(summary.warnings.length, 'warning', 'warnings')} of the run`);
  return out.join('\n') + '\n';
}

async function main() {
  const args = lib.parseArgs();
  const pack = lib.resolvePack(args);
  const dir = lib.runDir(pack, args.run);
  const runId = String(args.run);
  const hasSteps = args.steps !== undefined;
  const forgetIds = args.forget === undefined ? null : idList(args.forget, '--forget');
  const fresh = args.fresh !== undefined;
  const asLines = args.lines !== undefined;
  if (asLines && args.lines !== true) throw lib.problem(`--lines takes no value; it was followed by "${args.lines}". Nothing was done.`);
  if (hasSteps && args.steps === true) throw lib.problem('Missing --steps <steps.json>');
  if (!hasSteps && !forgetIds) throw lib.problem(fresh ? '--fresh needs --steps <steps.json>: it empties the run so that it holds exactly the pictures of that steps file. To remove chosen pictures, use --forget id,id.' : 'Missing --steps <steps.json> (or --forget id,id, to remove pictures)');
  if (fresh && args.fresh !== true) throw lib.problem(`--fresh takes no value; it was followed by "${args.fresh}". Nothing was removed.`);
  if (fresh && !hasSteps) throw lib.problem('--fresh needs --steps <steps.json>: it empties the run so that it holds exactly the pictures of that steps file. To remove chosen pictures, use --forget id,id. Nothing was removed.');
  if (fresh && args.only !== undefined) throw lib.problem('--fresh empties the whole run and --only takes some of the pictures: together they would leave the run with fewer pictures than the steps file has. Use one of them. Nothing was removed.');
  if (forgetIds || fresh) assertRunIsItsOwn(pack, dir, runId); // before any work: a run folder that is a link elsewhere is never emptied
  const warnings = [];

  /* --forget by itself: no steps, no browser */
  if (!hasSteps) {
    const forgot = await forgetShots(pack, dir, runId, forgetIds);
    const left = readShots(path.join(dir, 'shots.json'));
    const told = { run: runId, shotsFile: `reviews/${runId}/shots.json`, forgot, picturesLeft: Object.keys(left.data.shots).length };
    if (asLines) process.stdout.write(summaryLines(told)); else lib.print(told);
    return;
  }

  const steps = lib.readJson(path.resolve(String(args.steps)));
  if (!steps || !Array.isArray(steps.shots)) throw lib.problem('The steps file must be { "shots": [ ... ] }');
  const openFile = lib.packFile(pack, 'open.json');
  if (!fs.existsSync(openFile)) throw lib.problem('The pack has no open.json, so there is no way to open the product.');
  const open = lib.readJson(openFile);
  const openBad = [].concat(
    typeof open.baseUrl === 'string' && /^https?:\/\//.test(open.baseUrl) ? [] : ['"baseUrl" must be an http(s) address'],
    actionListProblems(open.signIn === undefined ? [] : open.signIn, 'signIn'),
    actionListProblems(open.ready === undefined ? [] : open.ready, 'ready'),
    ...Object.entries(open.themes || {}).map(([k, v]) => actionListProblems(v, `themes.${k}`)),
    ...Object.entries(open.personas || {}).map(([k, v]) => actionListProblems(v && v.enter === undefined ? [] : v && v.enter, `personas.${k}.enter`)),
  );
  if (openBad.length) throw lib.problem('open.json cannot be used as it is:\n  ' + openBad.join('\n  '));
  const packJson = lib.tryReadJson(lib.packFile(pack, 'pack.json'));
  const defaults = packJson.ok && packJson.value ? packJson.value : {};
  const root = lib.resolveRoot(pack);
  const concurrency = lib.intArg(args.concurrency, 3, 'concurrency', 1);
  const only = args.only && args.only !== true ? new Set(String(args.only).split(',').map((s) => s.trim()).filter(Boolean)) : null;
  const settle = open.settle && typeof open.settle === 'object' ? open.settle : {};
  const num = (v, d) => (typeof v === 'number' && v >= 0 ? v : d);
  const baseViewport = { width: num(open.viewport && open.viewport.width, 1440), height: num(open.viewport && open.viewport.height, 900) };
  const applyOf = (v, d) => (v === 'once' || v === 'every-page' ? v : d);
  const env = {
    pack, open, runId,
    waitMs: num(settle.waitMs, 400),
    hide: Array.isArray(settle.hide) ? settle.hide.filter((s) => typeof s === 'string' && s.trim()) : [],
    ready: Array.isArray(open.ready) ? open.ready : [],
    idleMs: num(settle.idleMs, 4000),
    actionTimeout: num(settle.actionTimeoutMs, 10000) || 10000,
    navTimeout: num(settle.navTimeoutMs, 45000) || 45000,
    scale: num(open.viewport && open.viewport.deviceScaleFactor, 1) || 1,
    apply: { theme: applyOf(open.apply && open.apply.theme, 'once'), persona: applyOf(open.apply && open.apply.persona, 'every-page') },
    copies: [], // the checking copies asked for while the pictures are taken: { id, entry, specs }
  };
  const input = readInput(dir);
  warnings.push(...input.warnings);

  /* sort the request: what can be taken (one job a picture); what cannot, recorded with its reason */
  const started = Date.now();
  const results = {};
  const rejected = {};
  const jobs = [];
  const seen = new Set();
  let skipped = 0; // in the steps file, left out by --only
  let asked = 0; // what this run was asked to take
  steps.shots.forEach((raw, i) => {
    const shot = Object.assign({}, raw);
    if (typeof shot.id !== 'string' || !SHOT_ID.test(shot.id)) throw lib.problem(`steps: shot ${i} needs an "id" made of letters, digits, dot, dash and underscore; got ${JSON.stringify(shot.id)}`);
    if (seen.has(shot.id)) throw lib.problem(`steps: the id "${shot.id}" is used twice`);
    seen.add(shot.id);
    if (only && !only.has(shot.id)) { skipped++; return; }
    asked++;
    if (shot.persona === undefined || shot.persona === null) shot.persona = defaults.basePersona;
    if (shot.theme === undefined || shot.theme === null) shot.theme = Array.isArray(defaults.themes) && defaults.themes.length ? defaults.themes[0] : 'light';
    const where = addressOf(shot, input, open);
    const viewport = shot.viewport && typeof shot.viewport === 'object' ? { width: num(shot.viewport.width, baseViewport.width), height: num(shot.viewport.height, baseViewport.height) } : baseViewport;
    const job = { shot, side: where.side, base: where.base || null, from: where.from || null, persona: shot.persona, theme: shot.theme, viewport };
    const bad = where.problem || shotProblem(shot, open);
    if (bad) { rejected[shot.id] = blankEntry(job, `not taken: ${bad}`); return; }
    jobs.push(job);
  });
  Object.assign(results, rejected);
  if (only) {
    const unknown = [...only].filter((id) => !seen.has(id));
    if (unknown.length) warnings.push(`--only names ${unknown.length === 1 ? 'a picture that is' : 'pictures that are'} not in the steps file: ${unknown.join(', ')}. Nothing was taken for ${unknown.length === 1 ? 'it' : 'them'}.`);
  }

  /* everything that can stop the run has been checked, and the browser is up, BEFORE anything is forgotten or emptied */
  let browser = null;
  let browserFrom = null;
  if (jobs.length) {
    const driver = loadBrowser(open, root);
    browserFrom = driver.from;
    browser = await driver.chromium.launch(driver.launchOptions({ headless: !args.headed }));
  }
  let forgot = null;
  let emptied = null;
  const unwritten = {};
  try {
    if (forgetIds) forgot = await forgetShots(pack, dir, runId, forgetIds);
    if (fresh) emptied = await emptyRun(pack, dir, runId);
    if (Object.keys(rejected).length) await mergeShots(pack, dir, rejected, warnings);

    /* one picture at a time for each worker; a picture is written into shots.json as soon as it is taken */
    let next = 0;
    const worker = async () => {
      for (;;) {
        const mine = next++;
        if (mine >= jobs.length) return;
        const job = jobs[mine];
        const entry = results[job.shot.id] = await takePicture(browser, job, env, dir);
        try { await mergeShots(pack, dir, { [job.shot.id]: entry }, warnings); } catch (err) { unwritten[job.shot.id] = entry; }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
    /* an entry that could not be written while the pictures were being taken gets one more turn; if that fails, the run fails */
    if (Object.keys(unwritten).length) await mergeShots(pack, dir, unwritten, warnings);
    await drawCopies(browser, env, dir, env.copies);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  const ids = steps.shots.map((s) => s.id).filter((id) => results[id]);
  const rows = ids.map((id) => {
    const r = results[id];
    const missing = r.boxes.filter((b) => !b.found).map((b) => b.label);
    const cut = r.boxes.filter((b) => b.found && b.cut).map((b) => b.label);
    const row = { id, file: r.file, side: r.side, baseUrl: r.baseUrl, persona: r.persona, theme: r.theme, ms: r.ms, error: r.error };
    if (r.check) row.check = r.check;
    if (missing.length) row.boxesNotFound = missing;
    if (cut.length) row.boxesCut = cut; // each of these boxes says in its own "why" what cut it
    if (r.notes) row.notes = r.notes;
    if (r.warnings) row.warnings = r.warnings;
    return row;
  });
  const all = ids.map((id) => results[id]);
  /* which copy the pictures came from: one line an address, so a picture of the wrong copy cannot go unnoticed */
  const addresses = [];
  for (const r of all) {
    if (!r.baseUrl) continue;
    let a = addresses.find((x) => x.baseUrl === r.baseUrl);
    if (!a) addresses.push(a = { baseUrl: r.baseUrl, pictures: 0, saved: 0, ours: 0, given: 0, standard: 0, from: [] });
    a.pictures++;
    if (r.file) a.saved++;
    if (r.side) a[r.side]++;
    if (!a.from.includes(r.baseUrlFrom)) a.from.push(r.baseUrlFrom);
  }
  const summary = {
    run: runId,
    shotsFile: `reviews/${runId}/shots.json`,
    inStepsFile: steps.shots.length, asked, skipped,
    saved: all.filter((r) => r.file).length,
    withError: all.filter((r) => r.error).length,
    withWarning: all.filter((r) => r.warnings).length,
    boxes: { found: all.reduce((n, r) => n + r.boxes.filter((b) => b.found).length, 0), notFound: all.reduce((n, r) => n + r.boxes.filter((b) => !b.found).length, 0) },
    addresses,
    warnings,
  };
  if (forgot) summary.forgot = forgot;
  if (emptied) summary.emptiedFirst = emptied;
  Object.assign(summary, { contexts: jobs.length, concurrency, browser: browserFrom, ms: Date.now() - started, shots: rows });
  if (!asLines) { lib.print(summary); return; }
  const specs = {};
  for (const s of steps.shots) specs[s.id] = Array.isArray(s.boxes) ? s.boxes : [];
  process.stdout.write(summaryLines(summary, results, specs));
}

if (require.main === module) lib.run(main);

module.exports = { shotProblem, mergeShots, loadBrowser };
