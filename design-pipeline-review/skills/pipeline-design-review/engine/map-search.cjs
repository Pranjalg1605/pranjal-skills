'use strict';
/* map-search: find the part of the product map a review needs, and nothing else.
 *
 *   node map-search.cjs --pack <pack> --q "owner, api key" [--module m[,m2]] [--types screen,data,part]
 *                       [--depth 1] [--limit 25 | --all]
 *                       [--lines [--notes] [--reach] [--cut 80]] [--states [short|full|none]] [--sources [none]]
 *                       [--full | --brief] [--pretty]
 *   node map-search.cjs --pack <pack> --module api-keys --all --lines        one whole module, as short text
 *
 * WHAT IS SEARCHED
 * --q       one or more terms, separated by commas. A term is a word or a phrase. Matching ignores case and simple
 *           plurals (keys = key). Every word of a term must be found: at least one in the node's own name or
 *           keywords, the rest there or in its module's name. Words standing together as a phrase rank higher.
 * --module  only return matches from these modules (their neighbours may still come from other modules).
 * --types   only these kinds of node: any of screen, data, part, separated by commas. Matches and neighbours of
 *           another kind are left out, and so is every link that touches one. Personas and states are not one of the
 *           three kinds, so a link to a persona stays. Mind what this removes: "--types data" drops "shown-in" and
 *           "entered-in", because they point at screens; "--types screen,data" keeps them and drops only the parts.
 * --depth   how many links to follow out from a match (default 1 = direct neighbours, 0 = matches only).
 * --limit   the most nodes returned, matches and neighbours together (default 25). What was left out is counted.
 * --all     no limit. With --module and no --q it returns every node of that module, in the order its file lists
 *           them, with their neighbours. With --q it returns every match. It needs --q or --module: the whole map
 *           is never returned in one go.
 *
 * HOW IT IS PRINTED: JSON
 * Without --lines the result is JSON:
 *   { q, terms, notFound, depth, limit, counts, truncated, leftOut, matched[], neighbours[], links[], modules{},
 *     filesRead[], index, indexProblems }  plus, only when they apply: types, all, unknownModules, onlyModules, trimmed.
 * Every node and link comes back with its "source" as the map recorded it, and every matched screen with its states.
 * With --all, "limit" is null and "q" is null when no --q was given.
 * --full    return neighbours whole, like matches.  --brief  return matches short, like neighbours.
 * --pretty  print indented JSON. Without it each node, link and module is on one line (the same JSON, half the size).
 *
 * HOW IT IS PRINTED: SHORT TEXT
 * --lines   text made to be read in one go, about a tenth of the JSON's size:
 *             - a header: what was asked, how many matched and how many are shown, whether the limit cut anything
 *               and how to see the rest, what the marks mean, and what was left out with the flag that adds it.
 *               Past 30,000 characters it also says LONG, and how to read the result in parts;
 *             - MODULES, then SCREENS, DATA and PARTS: one line per node,
 *                 screen   id | name | kind | route | reach (how many steps lead to it; nothing for a page with none)
 *                 data     id | name | origin | shape
 *                 part     id | name | "library <its name>" or "home-made"
 *             - indented under each node: the links that START at it, one line per link type, "type target, target".
 *               A link that ENDS at a node is under the node it starts from: search the text for the id.
 *               An "expires-after" link shows its days; a link the map marks unresolved says so.
 *           "~/" stands for the one module asked for with --module. Without --module, or with several, it stands
 *           for the module most of the nodes belong to, and the header then says so:
 *           "~/data/owner" = "api-keys/data/owner". "+" in front of a node marks a neighbour.
 *           Only links that touch a match are printed; a link between two neighbours is counted in the header.
 *           Never printed: keywords, the name of each link's file. The JSON form has them.
 *           --lines ignores --full, --brief and --pretty.
 * --reach   with --lines: also the steps that lead to each screen. Under a screen that has reach steps, one line:
 *             reach [ {"do":"click","role":"button","name":"Create key"}, {"do":"wait","ms":400} ]
 *           The steps are the map's own, as compact JSON, never cut: the line after the word "reach" can be pasted
 *           as it is into a list of actions. A screen with no reach steps gets no such line.
 * --notes   with --lines: also what each link says, its "as" and its note ("shown-in ~/screen/list | table column
 *           'Owner'"). Then each link has its own line, unless two of one type say the same thing.
 * --cut     with --lines: a long text (a shape, an "as", a note, how a state is handled) is cut to this many
 *           characters and ends in "…" (default 80; 0 = never cut). A name is never cut.
 *
 * STATES AND SOURCES, IN BOTH FORMS
 * --states  each screen's eight states. The short form is one word per state: yes (handled), no (not handled),
 *           n/a (cannot happen on this screen), not-checked (the map could not confirm it), not-recorded.
 *             with --lines:    left out unless asked. "--states" adds one line per screen; "--states full" adds one
 *                              line per state with how the map says it is handled.
 *             without --lines: whole unless asked. "--states" (or "--states short") turns each screen's states into
 *                              the short words; "--states none" leaves them out; "--states full" is the default.
 * --sources where each fact comes from (file and line).
 *             with --lines:    left out unless "--sources" is given.
 *             without --lines: kept unless "--sources none" is given.
 *
 * It reads product-map/index.json to choose, then opens only the module files that hold a chosen node or a link
 * touching one. If the index is missing or older than a module file, it builds one in memory (reading every file,
 * writing nothing) and says so in "index". It never writes anything.
 */
const lib = require('./lib.cjs');
const mapIndex = require('./map-index.cjs');

const TYPE_ORDER = { screen: 0, data: 1, part: 2 };
/* when neighbours must be cut, the ones tied to a match by these links are kept first, in this order */
const LINK_ORDER = { 'entered-in': 0, 'shown-in': 1, 'hidden-for': 2, 'exists-for': 3, 'same-as': 4, opens: 5, 'uses-part': 6, 'expires-after': 7 };
/* the order of the links under one node in the --lines form: what it is, where it lives, who sees it, what it leads to */
const LINES_LINK_ORDER = { 'shown-in': 0, 'entered-in': 1, 'same-as': 2, 'expires-after': 3, 'exists-for': 4, 'hidden-for': 5, opens: 6, 'uses-part': 7 };
const DEFAULT_CUT = 80;
/* past this many characters the --lines form says it is long and how to read it in parts: it is about the most
 * that many readers are handed from one command */
const LONG_TEXT = 30000;

function loadIndex(pack) {
  const read = lib.tryReadJson(lib.packFile(pack, 'product-map', 'index.json'));
  if (read.ok) {
    const why = mapIndex.isStale(pack, read.value);
    if (!why) return { index: read.value, how: 'product-map/index.json', preloaded: null };
    const built = mapIndex.build(pack);
    return { index: built.index, how: `built in memory, every module file read: ${why}. Run map-index to refresh it.`, preloaded: built.loaded };
  }
  const built = mapIndex.build(pack);
  const why = read.exists ? 'product-map/index.json does not parse' : 'product-map/index.json is not written yet';
  return { index: built.index, how: `built in memory, every module file read: ${why}. Run map-index to write it.`, preloaded: built.loaded };
}

/** Does `needle` (a list of stems) appear as a run inside `hay` (a list of stems)? */
function hasRun(hay, needle) {
  if (!needle.length || needle.length > hay.length) return false;
  for (let i = 0; i + needle.length <= hay.length; i++) {
    let ok = true;
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) { ok = false; break; }
    if (ok) return true;
  }
  return false;
}

function brief(node) {
  const out = { id: node.id, type: node.type, name: node.name };
  for (const k of ['kind', 'route', 'origin', 'shape', 'library', 'homeMade']) if (node[k] !== undefined) out[k] = node[k];
  out.source = node.source === undefined ? [] : node.source;
  return out;
}

/* opts: { q, terms[], modules[], depth, limit, full, brief } as before, and optionally
 *   types[]  only these node types (see --types);  all  no limit; with no terms, every node of opts.modules. */
function search(pack, opts) {
  const { index, how, preloaded } = loadIndex(pack);
  const filesRead = new Set();
  const fileCache = new Map(); // module id -> module data (or null)
  if (preloaded) for (const m of preloaded) { fileCache.set(m.id, m.data); filesRead.add(m.file); }
  const openModule = (id) => {
    if (fileCache.has(id)) return fileCache.get(id);
    const entry = index.modules[id];
    let data = null;
    if (entry) {
      const read = lib.tryReadJson(lib.packFile(pack, ...entry.file.split('/')));
      if (read.ok) { data = read.value; filesRead.add(entry.file); }
    }
    fileCache.set(id, data);
    return data;
  };

  /* the words each node is known by, from the index alone */
  const stemToKeys = new Map();
  for (const key of Object.keys(index.keywords)) {
    const s = lib.stem(key);
    if (!stemToKeys.has(s)) stemToKeys.set(s, []);
    stemToKeys.get(s).push(key);
  }
  const moduleStems = {};
  for (const [id, m] of Object.entries(index.modules)) moduleStems[id] = new Set(lib.wordsOf(id).concat(lib.wordsOf(m.name)).map(lib.stem));
  const only = opts.modules && opts.modules.length ? new Set(opts.modules) : null;
  const unknownModules = only ? [...only].filter((m) => !index.modules[m]) : [];
  const queryTerms = Array.isArray(opts.terms) ? opts.terms : [];
  if (!queryTerms.length) {
    if (!only) throw lib.problem('Nothing to search for: give --q "<terms>", or --module <id> --all for one whole module.');
    if (unknownModules.length === only.size) {
      throw lib.problem(`The map has no module called ${unknownModules.map((m) => `"${m}"`).join(' or ')}. Its modules: ${Object.keys(index.modules).sort().join(', ') || 'none yet'}.`);
    }
  }

  /* --types: which kinds of node may come back. A persona or a state is none of the three kinds and always may. */
  const types = opts.types && opts.types.length ? new Set(opts.types) : null;
  const typeOk = (id) => {
    if (!types || lib.isGlobalNode(id)) return true;
    const info = index.nodes[id];
    const fromId = String(id).split('/')[1];
    const type = (info && info.type) || (lib.NODE_TYPES.includes(fromId) ? fromId : null);
    return type === null || types.has(type);
  };

  const terms = [];
  const hits = new Map(); // node id -> { score, terms: Set }
  for (const raw of queryTerms) {
    let words = lib.wordsOf(raw);
    const meaningful = words.filter((w) => !lib.STOP_WORDS.has(w));
    if (meaningful.length) words = meaningful;
    const stems = words.map(lib.stem);
    const term = { term: raw, words, matches: 0 };
    terms.push(term);
    if (!stems.length) continue;
    const ownHits = new Map(); // node id -> Set(stems found in its own words)
    for (const s of new Set(stems)) {
      for (const key of stemToKeys.get(s) || []) {
        for (const id of index.keywords[key]) {
          if (!ownHits.has(id)) ownHits.set(id, new Set());
          ownHits.get(id).add(s);
        }
      }
    }
    for (const [id, own] of ownHits) {
      const info = index.nodes[id];
      if (!info) continue;
      if (only && !only.has(info.module)) continue;
      if (!typeOk(id)) continue;
      const ctx = moduleStems[info.module] || new Set();
      const uniq = [...new Set(stems)];
      if (!uniq.every((s) => own.has(s) || ctx.has(s))) continue;
      const nameStems = lib.wordsOf(info.name).map(lib.stem);
      let score = own.size * 10 + (uniq.length - own.size) * 2;
      if (stems.length > 1 && hasRun(nameStems, stems)) score += 30;
      const nameOnly = nameStems.filter((s) => !lib.STOP_WORDS.has(s));
      if (nameOnly.length === stems.length && nameOnly.every((s, i) => s === stems[i])) score += 15; // the name is exactly the term
      else if (stems.every((s) => nameStems.includes(s))) score += 5; // every word is in the name, not only in the keywords
      if (!hits.has(id)) hits.set(id, { score: 0, terms: new Set(), needsPhraseCheck: [] });
      const h = hits.get(id);
      h.score += score;
      h.terms.add(raw);
      if (stems.length > 1 && !hasRun(nameStems, stems)) h.needsPhraseCheck.push(stems);
      term.matches++;
    }
  }
  if (!queryTerms.length) {
    /* no words to match: every node of the named modules, kept in the order the module files list them */
    let place = 0;
    for (const [id, info] of Object.entries(index.nodes)) {
      if (!only.has(info.module) || !typeOk(id)) continue;
      hits.set(id, { score: 0, terms: new Set(), needsPhraseCheck: [], place: place++ });
    }
  }

  const order = (a, b) => b[1].score - a[1].score
    || (TYPE_ORDER[(index.nodes[a[0]] || {}).type] ?? 9) - (TYPE_ORDER[(index.nodes[b[0]] || {}).type] ?? 9)
    || (a[1].place ?? 0) - (b[1].place ?? 0)
    || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  let ranked = [...hits.entries()].sort(order);
  const totalMatched = ranked.length;
  const limit = opts.all ? Infinity : opts.limit;
  /* only the best `limit` matches can be returned, so only their files are opened */
  ranked = ranked.slice(0, limit);

  /* a phrase standing together inside one keyword ranks a little higher; that needs the node itself */
  const nodeCache = new Map();
  const nodeOf = (id) => {
    if (nodeCache.has(id)) return nodeCache.get(id);
    let node = null;
    const info = index.nodes[id];
    if (info) {
      const data = openModule(info.module);
      node = data && Array.isArray(data.nodes) ? data.nodes.find((n) => n && n.id === id) || null : null;
    }
    nodeCache.set(id, node);
    return node;
  };
  for (const [id, h] of ranked) {
    if (!h.needsPhraseCheck.length) continue;
    const node = nodeOf(id);
    const phrases = (node && Array.isArray(node.keywords) ? node.keywords : []).map((k) => lib.wordsOf(k).map(lib.stem));
    for (const stems of h.needsPhraseCheck) if (phrases.some((p) => hasRun(p, stems))) h.score += 20;
  }
  ranked.sort(order);

  /* links touching an id: in its own module's file, and in the other files the index says touch it */
  const linksCache = new Map();
  const linksOf = (id) => {
    if (linksCache.has(id)) return linksCache.get(id);
    const owner = index.nodes[id] ? index.nodes[id].module : index.modules[id] ? id : null;
    const mods = new Set((index.linkFiles && index.linkFiles[id]) || []);
    if (owner) mods.add(owner);
    const out = [];
    for (const m of mods) {
      const data = openModule(m);
      if (!data || !Array.isArray(data.links)) continue;
      data.links.forEach((l) => { if (l && (l.from === id || l.to === id)) out.push(Object.assign({}, l, { file: index.modules[m].file })); });
    }
    linksCache.set(id, out);
    return out;
  };

  /* walk out from the matches, nearest first */
  const depth = opts.depth;
  const matchedIds = ranked.map(([id]) => id);
  const matchedSet = new Set(matchedIds);
  const reserve = Math.ceil(limit * 0.6); // matches keep at least this share when neighbours need room
  const seeds = matchedIds.slice(0, Math.max(reserve, 1));
  const found = new Map(); // neighbour id -> { hops, via: Set(ids), weight }
  let frontier = seeds.slice();
  const walked = new Set(seeds);
  for (let hop = 1; hop <= depth && frontier.length; hop++) {
    const next = [];
    for (const id of frontier) {
      for (const l of linksOf(id)) {
        const other = l.from === id ? l.to : l.from;
        if (typeof other !== 'string' || !other || other === id) continue;
        if (index.modules[other] && !index.nodes[other]) continue; // a module as a link end is reported under "modules"
        if (matchedSet.has(other)) continue;
        if (!found.has(other)) found.set(other, { hops: hop, via: new Set(), weight: 0, link: 9 });
        const f = found.get(other);
        f.via.add(id);
        if (f.hops === hop) f.link = Math.min(f.link, LINK_ORDER[l.type] ?? 8);
        f.weight += hop === 1 ? (hits.get(id) ? hits.get(id).score : 1) : 1;
        if (!walked.has(other) && !lib.isGlobalNode(other)) { walked.add(other); next.push(other); } // a persona or state is an end, not a way through
      }
    }
    frontier = next;
  }
  /* a neighbour of a kind --types left out is walked through, never returned */
  const neighbourRank = [...found.entries()].filter(([id]) => typeOk(id))
    .sort((a, b) => a[1].hops - b[1].hops || b[1].via.size - a[1].via.size || b[1].weight - a[1].weight || a[1].link - b[1].link || (a[0] < b[0] ? -1 : 1));
  const keepMatched = neighbourRank.length ? Math.min(matchedIds.length, Math.max(reserve, limit - neighbourRank.length)) : matchedIds.length;
  const shownMatched = matchedIds.slice(0, keepMatched);
  const shownNeighbours = neighbourRank.slice(0, Math.max(0, limit - shownMatched.length));
  const shown = new Set(shownMatched.concat(shownNeighbours.map(([id]) => id)));

  /* the nodes themselves */
  const matched = shownMatched.map((id) => {
    const node = nodeOf(id);
    const h = hits.get(id);
    const body = node ? (opts.brief ? brief(node) : Object.assign({}, node)) : { id, missing: true };
    return Object.assign({ module: index.nodes[id].module }, body, { match: { score: h.score, terms: [...h.terms] } });
  });
  const neighbours = shownNeighbours.map(([id, f]) => {
    const link = { hops: f.hops, of: [...f.via].sort() };
    if (lib.isGlobalNode(id)) return { id, type: id.split('/')[0], global: true, neighbour: link };
    const info = index.nodes[id];
    const node = info ? nodeOf(id) : null;
    if (!node) return { id, missing: true, note: 'no module file has this id yet', neighbour: link };
    return Object.assign({ module: info.module }, opts.full ? Object.assign({}, node) : brief(node), { neighbour: link });
  });

  /* the links between the returned nodes, from the files this search opened (the matches' own files, the files the
   * index says hold a link to a match, and the neighbours' own files). No other file is opened just to look for a
   * link between two neighbours. */
  for (const [id] of shownNeighbours) if (index.nodes[id]) openModule(index.nodes[id].module);
  const links = [];
  const seenLink = new Set();
  for (const [mid, data] of fileCache) {
    if (!data || !Array.isArray(data.links) || !index.modules[mid]) continue;
    for (const l of data.links) {
      if (!l || !shown.has(l.from)) continue;
      const self = l.type === 'expires-after' && l.to === undefined;
      if (!self && !shown.has(l.to)) continue;
      const key = JSON.stringify([l.from, l.type, l.to === undefined ? null : l.to, l.as || null, mid]);
      if (seenLink.has(key)) continue;
      seenLink.add(key);
      links.push(Object.assign({}, l, { file: index.modules[mid].file }));
    }
  }

  /* the modules the matches belong to, with what the map says about the module as a whole */
  const modules = {};
  for (const id of shownMatched) {
    const mid = index.nodes[id].module;
    if (modules[mid]) continue;
    const entry = index.modules[mid];
    const data = openModule(mid);
    modules[mid] = {
      name: entry.name, area: entry.area, file: entry.file,
      confirmed: data ? data.confirmed === true : null,
      /* the date and how many source files, not the list: the list is long and is in the module file */
      builtFrom: data && data.builtFrom ? { date: data.builtFrom.date || null, files: Array.isArray(data.builtFrom.files) ? data.builtFrom.files.length : 0 } : null,
      links: linksOf(mid).filter((l) => l.from === mid || l.to === mid),
      openQuestions: data && Array.isArray(data.open) ? data.open.length : 0,
    };
  }

  const leftOut = { matched: totalMatched - shownMatched.length, neighbours: neighbourRank.length - shownNeighbours.length };
  const result = {
    q: opts.q === undefined ? null : opts.q,
    terms,
    notFound: terms.filter((t) => !t.matches).map((t) => t.term),
    depth, limit: opts.all ? null : limit,
    counts: { matched: totalMatched, matchedShown: shownMatched.length, neighbours: neighbourRank.length, neighboursShown: shownNeighbours.length, links: links.length },
    truncated: leftOut.matched > 0 || leftOut.neighbours > 0,
    leftOut,
    matched, neighbours, links, modules,
    filesRead: [...filesRead].sort(),
    index: how,
    indexProblems: index.problems.length,
  };
  if (types) result.types = [...types];
  if (opts.all) result.all = true;
  if (unknownModules.length) result.unknownModules = unknownModules;
  return result;
}

/* ── states and sources: the short forms ────────────────────────────────────────────────────────────── */
/** One word for how the map records one state of a screen. "n/a" and "not-checked" are told apart by the text the
 *  contract fixes: "not applicable: ..." cannot happen on the screen, anything else unconfirmed is still to check. */
function stateWord(entry) {
  if (!entry || typeof entry !== 'object') return 'not-recorded';
  if (entry.handled === true) return 'yes';
  if (entry.handled === false) return 'no';
  return /^\s*not applicable\b/i.test(String(entry.how === undefined ? '' : entry.how)) ? 'n/a' : 'not-checked';
}

/** The state ids of a screen in the contract's order, then any others the map wrote. */
function stateIds(states) {
  const extra = states && typeof states === 'object' ? Object.keys(states).filter((k) => !lib.STATE_IDS.includes(k)) : [];
  return lib.STATE_IDS.concat(extra);
}

function shortStates(states) {
  const out = {};
  for (const id of stateIds(states)) out[id] = stateWord(states && states[id]);
  return out;
}

function withoutSource(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.source === undefined) return value;
  const out = Object.assign({}, value);
  delete out.source;
  return out;
}

/** A copy of a search result with the states shortened or left out, and the sources left out, as asked.
 *  o: { states: 'full' | 'short' | 'none', sources: true | false }. The shape is otherwise untouched. */
function slim(result, o) {
  const states = (o && o.states) || 'full';
  const sources = !o || o.sources !== false;
  if (states === 'full' && sources) return result;
  const node = (n) => {
    let out = n;
    if (n && n.states && typeof n.states === 'object') {
      out = Object.assign({}, n);
      if (states === 'none') delete out.states;
      else if (states === 'short') out.states = shortStates(n.states);
      else { out.states = {}; for (const [k, v] of Object.entries(n.states)) out.states[k] = withoutSource(v); }
    }
    return sources ? out : withoutSource(out);
  };
  const out = Object.assign({}, result);
  out.matched = result.matched.map(node);
  out.neighbours = result.neighbours.map(node);
  if (!sources) {
    out.links = result.links.map(withoutSource);
    out.modules = {};
    for (const [id, m] of Object.entries(result.modules)) out.modules[id] = Object.assign({}, m, { links: (m.links || []).map(withoutSource) });
  }
  out.trimmed = {};
  if (states !== 'full') out.trimmed.states = states === 'none' ? 'left out (--states none)' : 'one word per state (--states short)';
  if (!sources) out.trimmed.sources = 'left out (--sources none)';
  return out;
}

/* ── the --lines form ───────────────────────────────────────────────────────────────────────────────── */
function cutText(value, max) {
  const text = String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim();
  if (!max || text.length <= max) return text;
  return text.slice(0, Math.max(1, max - 1)).trimEnd() + '…';
}

/** "src: a/b/File.jsx:12,40; c/Other.jsx:7" from a source list; lines of one file share its name. */
function sourceText(source) {
  const byFile = new Map();
  for (const s of Array.isArray(source) ? source : []) {
    if (!s || typeof s.file !== 'string') continue;
    if (!byFile.has(s.file)) byFile.set(s.file, []);
    if (s.line !== undefined && s.line !== null) byFile.get(s.file).push(s.line);
  }
  if (!byFile.size) return 'src: none';
  return 'src: ' + [...byFile].map(([file, at]) => file + (at.length ? ':' + at.join(',') : '')).join('; ');
}

/** The module whose ids are written short ("~/..."): the one asked for, else the one most of the nodes belong to.
 *  → { id, asked } (asked: true when it is the one module --module named), or null when no module stands out. */
function homeModule(result) {
  const count = new Map();
  for (const n of result.matched.concat(result.neighbours)) if (n && n.module) count.set(n.module, (count.get(n.module) || 0) + 1);
  if (Array.isArray(result.onlyModules) && result.onlyModules.length === 1 && count.has(result.onlyModules[0])) return { id: result.onlyModules[0], asked: true };
  let best = null;
  for (const [id, n] of count) if (n > 1 && (!best || n > count.get(best) || (n === count.get(best) && id < best))) best = id;
  return best === null ? null : { id: best, asked: false };
}

/** A search result as short text.
 *  o: { notes: bool, reach: bool, states: 'none' | 'short' | 'full', sources: bool, cut: number (0 = never) }.
 *  Give it a result searched with full: true, so that neighbours carry their reach and states too. */
function toLines(result, o) {
  const opt = Object.assign({ notes: false, reach: false, states: 'none', sources: false, cut: DEFAULT_CUT }, o || {});
  const homeChoice = homeModule(result);
  const home = homeChoice ? homeChoice.id : null;
  const sid = (id) => (home && typeof id === 'string' && id.startsWith(home + '/') ? '~/' + id.slice(home.length + 1) : String(id));
  const text = (t) => cutText(t, opt.cut);
  const name = (t) => cutText(t, 0); // a name is what tells two nodes apart, often by its last words: never cut
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const out = [];

  /* every link that touches a match, filed under the node (or module) it starts from. A link between two
   * neighbours says nothing about what was asked for: it is counted, not printed (the JSON form has it). */
  const listed = result.matched.map((n) => ({ n, near: false })).concat(result.neighbours.map((n) => ({ n, near: true })));
  const isMatch = new Set(result.matched.map((n) => n.id));
  const linksFrom = new Map();
  const seen = new Set();
  const moduleLinks = [];
  for (const m of Object.values(result.modules)) for (const l of m.links || []) moduleLinks.push(l);
  let betweenNeighbours = 0;
  moduleLinks.concat(result.links).forEach((l, i) => {
    if (!l || typeof l.from !== 'string') return;
    if (i >= moduleLinks.length && !isMatch.has(l.from) && !isMatch.has(l.to)) { betweenNeighbours++; return; }
    const key = JSON.stringify([l.from, l.type, l.to === undefined ? null : l.to, l.as || null, l.note || null, l.file || null]);
    if (seen.has(key)) return;
    seen.add(key);
    if (!linksFrom.has(l.from)) linksFrom.set(l.from, []);
    linksFrom.get(l.from).push(l);
  });
  let anyUnresolved = false;
  let linkCount = 0;
  const under = (id) => {
    const mine = (linksFrom.get(id) || []).map((l, i) => ({ l, i }))
      .sort((a, b) => (LINES_LINK_ORDER[a.l.type] ?? 8) - (LINES_LINK_ORDER[b.l.type] ?? 8) || a.i - b.i).map((x) => x.l);
    linksFrom.delete(id);
    /* links of one type that say the same thing (or, without --notes, anything) share a line: "uses-part a, b, c" */
    const rows = new Map();
    for (const l of mine) {
      linkCount++;
      const said = [];
      if (l.type === 'expires-after') said.push(typeof l.days === 'number' ? plural(l.days, 'day') : 'no fixed number of days');
      if (opt.notes && l.as) said.push(text(l.as));
      if (opt.notes && l.note) said.push(text(l.note));
      if (l.unresolved === true) { said.push('unresolved'); anyUnresolved = true; }
      if (opt.sources) said.push(sourceText(l.source));
      const key = l.type + '\u0000' + said.join(' | ');
      if (!rows.has(key)) rows.set(key, { type: l.type, to: [], said });
      if (l.to !== undefined && l.to !== null && !rows.get(key).to.includes(sid(l.to))) rows.get(key).to.push(sid(l.to));
    }
    for (const row of rows.values()) out.push('  ' + [row.type + (row.to.length ? ' ' + row.to.join(', ') : '')].concat(row.said).join(' | '));
  };

  /* header */
  const c = result.counts;
  const whole = !result.terms.length;
  const asked = [whole ? `whole module ${(result.onlyModules || []).join(', ')}` : `"${result.q}"`];
  if (!whole && result.onlyModules) asked.push(`module ${result.onlyModules.join(', ')}`);
  if (result.types) asked.push(`types ${result.types.join(', ')}`);
  asked.push(`depth ${result.depth}`, result.all ? 'no limit' : `limit ${result.limit}`);
  out.push('map-search: ' + asked.join(' | '));
  const tally = (n, shownCount, one, many) => `${plural(n, one, many)}, ${shownCount === n ? (n ? 'all shown' : 'none') : shownCount + ' shown'}`;
  const countsAt = out.length;
  out.push('');
  if (result.truncated) {
    const cutParts = [];
    if (result.leftOut.matched) cutParts.push(plural(result.leftOut.matched, whole ? 'node' : 'match', whole ? 'nodes' : 'matches'));
    if (result.leftOut.neighbours) cutParts.push(plural(result.leftOut.neighbours, 'neighbour'));
    out.push(`CUT by --limit ${result.limit}: ${cutParts.join(' and ')} not shown. To see them: a higher --limit, a narrower --q, --types, or "--module <id> --all" for one whole module.`);
  }
  if (result.notFound.length) out.push(`nothing matched: ${result.notFound.map((t) => `"${t}"`).join(', ')}${result.types ? ` (among ${result.types.join(', ')} nodes)` : ''}`);
  if (result.unknownModules) out.push(`not a module of the map: ${result.unknownModules.join(', ')}`);
  if (result.index !== 'product-map/index.json') out.push('index: ' + result.index);
  const legendAt = out.length;
  out.push('', '');

  /* modules */
  const moduleIds = Object.keys(result.modules);
  if (moduleIds.length) {
    out.push('', `MODULES (${moduleIds.length})  id | name | area | confirmed by a designer or not | built | open questions`);
    for (const id of moduleIds) {
      const m = result.modules[id];
      const row = [id, name(m.name), m.area ? `area ${m.area}` : 'no area', m.confirmed === true ? 'confirmed' : m.confirmed === false ? 'not confirmed' : 'file not readable'];
      row.push(m.builtFrom ? `built ${m.builtFrom.date || 'on an unknown date'} from ${plural(m.builtFrom.files, 'file')}` : 'built: not recorded');
      row.push(plural(m.openQuestions, 'open question'));
      out.push(row.join(' | '));
      under(id);
    }
  }

  /* nodes, by type */
  const mark = (e) => (e.near ? '+ ' : '');
  const src = (n) => (opt.sources ? [sourceText(n.source)] : []);
  const stateLines = (n) => {
    if (opt.states === 'none') return;
    if (!n.states || typeof n.states !== 'object') { out.push('  states: not recorded'); return; }
    if (opt.states === 'short') { out.push('  states: ' + stateIds(n.states).map((id) => `${id}:${stateWord(n.states[id])}`).join(' ')); return; }
    for (const id of stateIds(n.states)) {
      const entry = n.states[id];
      const word = stateWord(entry);
      const row = [`state ${id}: ${word}`];
      /* the "not applicable:" / "not checked:" opening is already said by the word */
      const how = entry && entry.how !== undefined ? String(entry.how).replace(/^\s*not (applicable|checked)\s*[:,.\-\u2013\u2014]?\s*/i, '') : '';
      if (how) row.push(text(how));
      if (opt.sources && entry) row.push(sourceText(entry.source));
      out.push('  ' + row.join(' | '));
    }
  };
  /* --reach: the steps that lead to a screen, as the map wrote them. One line, never cut, and what follows the
   * word "reach" is a JSON list, so it can be pasted as it is into a list of actions. */
  const reachLine = (n) => {
    if (!opt.reach || !Array.isArray(n.reach) || !n.reach.length) return;
    out.push('  reach [ ' + n.reach.map((step) => JSON.stringify(step === undefined ? null : step)).join(', ') + ' ]');
  };
  const section = (title, columns, entries, line) => {
    if (!entries.length) return;
    out.push('', `${title} (${entries.length})  ${columns}`);
    for (const e of entries) {
      out.push(mark(e) + line(e.n).concat(src(e.n)).join(' | '));
      if (e.n.type === 'screen') { reachLine(e.n); stateLines(e.n); }
      under(e.n.id);
    }
  };
  const real = listed.filter((e) => e.n && !e.n.global && !e.n.missing);
  section('SCREENS', 'id | name | kind | route | reach', real.filter((e) => e.n.type === 'screen'), (n) => {
    const row = [sid(n.id), name(n.name), n.kind || '-', n.route || '-'];
    const steps = Array.isArray(n.reach) ? n.reach.length : null;
    if (n.kind !== 'page' || steps) row.push(steps ? `reach ${plural(steps, 'step')}` : 'reach not recorded');
    return row;
  });
  section('DATA', 'id | name | origin | shape', real.filter((e) => e.n.type === 'data'), (n) => [sid(n.id), name(n.name), n.origin || '-', n.shape ? text(n.shape) : '-']);
  section('PARTS', 'id | name | library part or home-made', real.filter((e) => e.n.type === 'part'), (n) => [sid(n.id), name(n.name), n.library ? `library ${n.library}` : n.homeMade === true ? 'home-made' : '-']);
  section('OTHER', 'id | name | type', real.filter((e) => !lib.NODE_TYPES.includes(e.n.type)), (n) => [sid(n.id), name(n.name), n.type || 'no type']);
  const globals = listed.filter((e) => e.n && e.n.global);
  if (globals.length) out.push('', `PERSONAS AND STATES AMONG THE NEIGHBOURS (${globals.length})  ${globals.map((e) => e.n.id).join(', ')}`);
  const missing = listed.filter((e) => e.n && e.n.missing);
  if (missing.length) out.push('', `NOT IN THE MAP (${missing.length})  a link names them, no module file has them yet: ${missing.map((e) => sid(e.n.id)).join(', ')}`);
  /* links that start at something not listed above (it should not happen; nothing is dropped silently) */
  for (const id of [...linksFrom.keys()]) { out.push(sid(id)); under(id); }

  /* the two header lines that depend on what was printed */
  out[countsAt] = [tally(c.matched, c.matchedShown, whole ? 'node' : 'match', whole ? 'nodes' : 'matches'), tally(c.neighbours, c.neighboursShown, 'neighbour'), plural(linkCount, 'link'), `read ${plural(result.filesRead.length, 'module file')}`].join(' | ');
  const legend = [];
  if (home) legend.push(`~/ = ${home}/${homeChoice.asked ? '' : ' (the module most of these nodes belong to)'}`);
  if (result.neighbours.length) legend.push('+ = a neighbour (linked to a match, not a match itself)');
  legend.push('indented = the links that start at the node above');
  if (opt.reach) legend.push('reach [ ] = the steps that lead to the screen above, as the map recorded them (never cut)');
  if (opt.cut) legend.push(`… = cut at ${opt.cut} characters (--cut 0 shows the whole text)`);
  if (anyUnresolved) legend.push('unresolved = the map could not match the far end: a lead to confirm, not a fact');
  if (opt.states !== 'none') legend.push('states: yes = handled, no = not handled, n/a = cannot happen on this screen, not-checked = the map could not confirm it (check it yourself)');
  out[legendAt] = legend.join(' | ');
  const hidden = [];
  if (!opt.notes) hidden.push('what each link says (--notes)');
  if (opt.states === 'none') hidden.push("each screen's states (--states)");
  else if (opt.states === 'short') hidden.push('how each state is handled (--states full)');
  if (!opt.sources) hidden.push('where each fact comes from (--sources)');
  if (!opt.reach) hidden.push("each screen's reach steps (--reach)");
  hidden.push(`keywords${betweenNeighbours ? ` and ${plural(betweenNeighbours, 'link')} between two neighbours` : ''} (the same search without --lines)`);
  out[legendAt + 1] = 'not shown: ' + hidden.join(', ');
  const length = out.reduce((sum, line) => sum + line.length + 1, 0);
  if (length > LONG_TEXT) {
    out.splice(countsAt + 1, 0, `LONG: about ${Math.round(length / 1000)},000 characters. To read it in parts: one kind at a time (--types screen, then --types data, then --types part), or a narrower search (--q "<words>"${result.onlyModules ? ' with the same --module' : ''}).`);
  }
  return out.join('\n') + '\n';
}

/* Prints the result with one node, one link and one module per line. It is the same JSON as the indented form at
 * about half the size, which matters because a reader pays for every line of a search. --pretty gives the indented form. */
function printResult(result) {
  const rowKeys = new Set(['matched', 'neighbours', 'links']);
  const out = ['{'];
  const keys = Object.keys(result);
  keys.forEach((k, i) => {
    const v = result[k];
    const comma = i < keys.length - 1 ? ',' : '';
    if (rowKeys.has(k) && Array.isArray(v) && v.length) {
      out.push(`  ${JSON.stringify(k)}: [`);
      v.forEach((row, j) => out.push('    ' + JSON.stringify(row) + (j < v.length - 1 ? ',' : '')));
      out.push('  ]' + comma);
    } else if (k === 'modules' && v && typeof v === 'object' && Object.keys(v).length) {
      const ids = Object.keys(v);
      out.push(`  ${JSON.stringify(k)}: {`);
      ids.forEach((id, j) => out.push('    ' + JSON.stringify(id) + ': ' + JSON.stringify(v[id]) + (j < ids.length - 1 ? ',' : '')));
      out.push('  }' + comma);
    } else out.push(`  ${JSON.stringify(k)}: ${JSON.stringify(v)}${comma}`);
  });
  out.push('}');
  process.stdout.write(out.join('\n') + '\n');
}

/* ── command line ───────────────────────────────────────────────────────────────────────────────────── */
function listArg(value) {
  return value === undefined || value === true ? [] : String(value).split(',').map((t) => t.trim()).filter(Boolean);
}

/** --types screen,data,part (the plural is taken too). */
function typesArg(value) {
  if (value === undefined) return [];
  const out = [];
  for (const raw of listArg(value)) {
    const t = lib.NODE_TYPES.includes(raw.toLowerCase()) ? raw.toLowerCase() : raw.toLowerCase().replace(/s$/, '');
    if (!lib.NODE_TYPES.includes(t)) throw lib.problem(`--types takes ${lib.NODE_TYPES.join(', ')}, separated by commas; got "${raw}"`);
    if (!out.includes(t)) out.push(t);
  }
  if (!out.length) throw lib.problem(`--types needs at least one of ${lib.NODE_TYPES.join(', ')}`);
  return out;
}

/** --states [short|full|none]: alone it means short. Not given: none with --lines, full without. */
function statesArg(value, lines) {
  if (value === undefined) return lines ? 'none' : 'full';
  if (value === true) return 'short';
  const v = String(value).toLowerCase();
  if (!['short', 'full', 'none'].includes(v)) throw lib.problem(`--states takes short, full or none; got "${value}"`);
  return v;
}

/** --sources [none]: alone it means "show them". Not given: left out with --lines, kept without. */
function sourcesArg(value, lines) {
  if (value === undefined) return !lines;
  if (value === true) return true;
  const v = String(value).toLowerCase();
  if (['none', 'no', 'off'].includes(v)) return false;
  if (['all', 'yes', 'on'].includes(v)) return true;
  throw lib.problem(`--sources takes nothing (show them) or "none" (leave them out); got "${value}"`);
}

if (require.main === module) {
  lib.run(() => {
    const args = lib.parseArgs();
    const pack = lib.resolvePack(args);
    const all = args.all === true;
    const lines = args.lines === true;
    const modules = listArg(args.module);
    const hasQuery = args.q !== undefined && args.q !== true;
    const terms = hasQuery ? listArg(args.q) : [];
    if (hasQuery && !terms.length) throw lib.problem('--q has no term in it');
    if (!hasQuery && !all) throw lib.problem('Missing --q "<one or more terms, separated by commas>". To list one whole module instead: --module <id> --all');
    if (!hasQuery && !modules.length) throw lib.problem('--all without --q needs --module <id>: it lists every node of that module. The whole map is never returned in one go.');
    const states = statesArg(args.states, lines);
    const sources = sourcesArg(args.sources, lines);
    const result = search(pack, {
      q: hasQuery ? String(args.q) : null, terms, modules,
      types: typesArg(args.types),
      depth: lib.intArg(args.depth, 1, 'depth', 0),
      limit: lib.intArg(args.limit, 25, 'limit', 1),
      all,
      /* the short text shows the same fields for a match and a neighbour, so it asks for both whole */
      full: lines ? true : args.full === true, brief: lines ? false : args.brief === true,
    });
    if (modules.length) result.onlyModules = modules;
    if (lines) { process.stdout.write(toLines(result, { notes: args.notes === true, reach: args.reach === true, states, sources, cut: lib.intArg(args.cut, DEFAULT_CUT, 'cut', 0) })); return; }
    const slimmed = slim(result, { states, sources });
    if (args.pretty === true) lib.print(slimmed); else printResult(slimmed);
  });
}

module.exports = { search, slim, toLines, stateWord, shortStates };
