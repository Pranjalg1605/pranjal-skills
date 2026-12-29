'use strict';
/* pack: checks a product pack against the shapes in the contract.
 *
 *   node pack.cjs check --pack <pack> [--no-runs]
 *   node pack.cjs personas --pack <pack> [--json]
 *
 * personas  prints, as short text, the personas a review opens the product as: one line each,
 *             id | label | its part in a review | note
 *           "its part" is base (pass 1), other (pass 2), restricted (pass 3), or extra (in open.json, not named by
 *           pack.json). The note is open.json's own, whole: it says, for one, when a persona changes nothing on
 *           some screens. Then the themes. These ids are the only persona names a picture or a flag may use.
 *
 * check
 *           prints { ok, problems[], missing[], notes[], checked[] }:
 *   problems  a file that exists and does not follow its shape (each text starts with the file it is about)
 *   missing   a file the contract names that is not written yet. Not an error: a pack is built up over time.
 *   notes     things worth knowing that break no rule
 *   checked   the files that were read
 * Exit code 0 when ok, 1 when there are problems (the report is still printed on stdout).
 *
 * What it checks: pack.json, open.json, module-register.json, state-checklist.json, approved-patterns.json,
 * design-system.json (the contract gives it no shape: it is only read), every module file of the map, the map as a
 * whole (the same problems map-index reports), product-map/index.json (is it current?), standards.json,
 * exceptions.json, decision-log.jsonl, parts-to-build.json, catch-up.json, and in each run folder input.json,
 * clock.json, shots.json and rulings.json. The two findings files of a run belong to findings.cjs.
 *
 * Source paths are checked against the product source when pack.json names it: the file must exist and the line
 * must be inside it.
 */
const fs = require('fs');
const path = require('path');
const lib = require('./lib.cjs');
const mapIndex = require('./map-index.cjs');

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isArr = Array.isArray;
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v).getTime());
const isTime = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(new Date(v).getTime());
const list = (a) => a.map((x) => `"${x}"`).join(', ');

function check(pack, opts) {
  const problems = [];
  const missing = [];
  const notes = [];
  const checked = [];
  const P = (file) => (where, text) => problems.push(`${file}: ${where ? where + ': ' : ''}${text}`);

  /** Reads one pack file. Returns its value, or undefined when it is missing or does not parse (both recorded). */
  const open = (rel, optional) => {
    const read = lib.tryReadJson(lib.packFile(pack, ...rel.split('/')));
    if (!read.exists) { if (!optional) missing.push(rel); return undefined; }
    checked.push(rel);
    if (!read.ok) { problems.push(`${rel}: is not valid JSON (${read.error.replace(/^.* is not valid JSON: /, '')})`); return undefined; }
    return read.value;
  };

  /* ── pack.json ── */
  const packJson = open('pack.json');
  let designers = null, personaKeys = null, themes = null;
  if (packJson !== undefined) {
    const p = P('pack.json');
    if (!isObj(packJson)) p('', 'must be an object');
    else {
      if (!isStr(packJson.product)) p('product', 'must be the product\'s name');
      if (typeof packJson.packVersion !== 'number') p('packVersion', 'must be a number');
      const root = packJson.source && packJson.source.root;
      if (!isStr(root)) p('source.root', 'must be the absolute path of the product source');
      else if (!path.isAbsolute(root)) p('source.root', 'must be an absolute path');
      else if (!fs.existsSync(root)) p('source.root', `the folder does not exist: ${root}`);
      if (!isArr(packJson.designers) || !packJson.designers.every(isStr)) p('designers', 'must be a list of names');
      else designers = packJson.designers;
      if (!isStr(packJson.basePersona)) p('basePersona', 'must be a persona key');
      if (!isArr(packJson.otherPersonas) || !packJson.otherPersonas.every(isStr)) p('otherPersonas', 'must be a list of persona keys');
      if (!isStr(packJson.restrictedPersona)) p('restrictedPersona', 'must be a persona key');
      if (!isArr(packJson.themes) || !packJson.themes.length || !packJson.themes.every(isStr)) p('themes', 'must be a list of at least one theme name');
      else themes = packJson.themes;
      if (isStr(packJson.basePersona) && isArr(packJson.otherPersonas) && isStr(packJson.restrictedPersona)) {
        personaKeys = [packJson.basePersona].concat(packJson.otherPersonas.filter(isStr), [packJson.restrictedPersona]);
        if (new Set(personaKeys).size !== personaKeys.length) p('', 'the same persona key is used twice across basePersona, otherPersonas and restrictedPersona');
      }
    }
  }
  const rootInfo = lib.resolveRoot(pack);
  const root = rootInfo.root;
  if (!root && packJson !== undefined) notes.push(`Source paths were not checked against the product source: ${rootInfo.why}.`);

  /* a source list: [{ file (relative to the product source), line }] */
  const lineCounts = new Map();
  const linesOf = (rel) => {
    if (lineCounts.has(rel)) return lineCounts.get(rel);
    let n = null;
    try {
      const abs = path.resolve(root, rel);
      const stat = fs.statSync(abs);
      n = stat.isDirectory() ? 'folder' : stat.size > 8 * 1024 * 1024 ? Infinity : fs.readFileSync(abs, 'utf8').split('\n').length;
    } catch (e) { n = null; }
    lineCounts.set(rel, n);
    return n;
  };
  const checkSource = (p, where, source, { required, allowFolder, notOnDisk } = {}) => {
    if (source === undefined || source === null) { if (required) p(where, 'has no "source" (a file and a line in the product source); no source, no claim'); return; }
    if (!isArr(source)) { p(where, '"source" must be a list of { file, line }'); return; }
    if (required && !source.length) p(where, '"source" is empty; no source, no claim');
    source.forEach((s, i) => {
      const at = `${where} source[${i}]`;
      if (!isObj(s)) { p(at, 'must be { file, line }'); return; }
      const why = lib.relativePathProblem(s.file);
      if (why) { p(at, `"file" ${why} (${JSON.stringify(s.file)})`); return; }
      if (s.line !== undefined && s.line !== null && !(Number.isInteger(s.line) && s.line >= 1)) p(at, `"line" must be a whole number from 1 (${JSON.stringify(s.line)})`);
      if (s.line === undefined || s.line === null) p(at, 'has no "line"');
      if (!root || notOnDisk) return;
      const n = linesOf(s.file);
      if (n === null) p(at, `the file is not in the product source: ${s.file}`);
      else if (n === 'folder') { if (!allowFolder) p(at, `names a folder, not a file: ${s.file}`); }
      else if (Number.isInteger(s.line) && s.line > n) p(at, `line ${s.line} is past the end of ${s.file} (${n} lines)`);
    });
  };
  const checkPaths = (p, where, paths, { mayBeAbsolute } = {}) => {
    if (!isArr(paths)) { p(where, 'must be a list of paths'); return; }
    paths.forEach((f, i) => {
      if (mayBeAbsolute && isStr(f) && path.isAbsolute(f)) { if (!fs.existsSync(f)) p(`${where}[${i}]`, `does not exist: ${f}`); return; }
      const why = lib.relativePathProblem(f);
      if (why) p(`${where}[${i}]`, `${why} (${JSON.stringify(f)})`);
      else if (root && linesOf(f) === null) p(`${where}[${i}]`, `is not in the product source: ${f}`);
    });
  };

  /* ── open.json ── */
  const openJson = open('open.json');
  if (openJson !== undefined) {
    const p = P('open.json');
    if (!isObj(openJson)) p('', 'must be an object');
    else {
      if (!isStr(openJson.baseUrl) || !/^https?:\/\/[^/\s]+/.test(openJson.baseUrl)) p('baseUrl', 'must be an http(s) address');
      if (openJson.browserModule !== undefined && openJson.browserModule !== null) {
        const why = lib.relativePathProblem(openJson.browserModule);
        if (why) p('browserModule', `${why}`);
        else if (root && !fs.existsSync(path.resolve(root, openJson.browserModule))) p('browserModule', `is not in the product source: ${openJson.browserModule}`);
      }
      const v = openJson.viewport;
      if (!isObj(v) || !(v.width > 0) || !(v.height > 0)) p('viewport', 'must be { width, height } in pixels');
      if (openJson.saves !== undefined && openJson.saves !== 'browser-only' && openJson.saves !== 'server') p('saves', 'must be "browser-only" (what a person saves stays in the browser, so a clean browser undoes it) or "server"; left out means "server"');
      for (const text of lib.actionListProblems(openJson.signIn, 'signIn')) p('', text);
      if (openJson.ready !== undefined) for (const text of lib.actionListProblems(openJson.ready, 'ready')) p('', text);
      if (!isObj(openJson.themes)) p('themes', 'must be an object: one action list per theme');
      else {
        for (const [k, actions] of Object.entries(openJson.themes)) for (const text of lib.actionListProblems(actions, `themes.${k}`)) p('', text);
        for (const t of themes || []) if (!Object.prototype.hasOwnProperty.call(openJson.themes, t)) p('themes', `has no "${t}", which pack.json lists as a theme`);
      }
      if (!isObj(openJson.personas)) p('personas', 'must be an object: one entry per persona key');
      else {
        for (const [k, entry] of Object.entries(openJson.personas)) {
          if (!isObj(entry)) { p(`personas.${k}`, 'must be { label, enter }'); continue; }
          if (!isStr(entry.label)) p(`personas.${k}.label`, 'must be a plain name');
          for (const text of lib.actionListProblems(entry.enter, `personas.${k}.enter`)) p('', text);
        }
        for (const k of personaKeys || []) if (!Object.prototype.hasOwnProperty.call(openJson.personas, k)) p('personas', `has no "${k}", which pack.json names as a persona`);
        const extra = Object.keys(openJson.personas).filter((k) => personaKeys && !personaKeys.includes(k));
        if (extra.length) notes.push(`open.json has persona recipes that pack.json does not name: ${list(extra)}. They can be used in a shot; the reviews' three passes do not use them.`);
      }
      const s = openJson.settle;
      if (!isObj(s)) p('settle', 'must be { waitMs, hide }');
      else {
        if (!(typeof s.waitMs === 'number' && s.waitMs >= 0)) p('settle.waitMs', 'must be a number of milliseconds');
        if (!isArr(s.hide) || !s.hide.every(isStr)) p('settle.hide', 'must be a list of css selectors');
      }
      if (openJson.apply !== undefined) {
        const a = openJson.apply;
        if (!isObj(a)) p('apply', 'must be { theme, persona }');
        else for (const k of ['theme', 'persona']) if (a[k] !== undefined && a[k] !== 'once' && a[k] !== 'every-page') p(`apply.${k}`, 'must be "once" or "every-page"');
      }
    }
  }

  /* ── state-checklist.json ── */
  const states = open('state-checklist.json');
  if (states !== undefined) {
    const p = P('state-checklist.json');
    if (!isObj(states) || !isArr(states.states)) p('', 'must be { "states": [ ... ] }');
    else {
      const seen = new Set();
      states.states.forEach((s, i) => {
        const at = `states[${i}]${isObj(s) && isStr(s.id) ? ` (${s.id})` : ''}`;
        if (!isObj(s)) { p(at, 'must be an object'); return; }
        if (!lib.STATE_IDS.includes(s.id)) p(at, `"id" must be one of ${lib.STATE_IDS.join(', ')}`);
        else if (seen.has(s.id)) p(at, 'this state is listed twice'); else seen.add(s.id);
        if (!isStr(s.name)) p(at, 'has no "name"');
        if (!isStr(s.meaning)) p(at, 'has no "meaning"');
        if (typeof s.variesByPersona !== 'boolean') p(at, '"variesByPersona" must be true or false');
        if (!isArr(s.lookFor) || !s.lookFor.every(isStr)) p(at, '"lookFor" must be a list of texts');
        if (!isStr(s.flagWhen)) p(at, 'has no "flagWhen"');
      });
      const absent = lib.STATE_IDS.filter((id) => !seen.has(id));
      if (absent.length) p('states', `these states are not on the list: ${absent.join(', ')}`);
    }
  }

  /* ── the map: every module file, then the map as a whole ── */
  const moduleFiles = lib.listModuleFiles(pack);
  const moduleIds = new Set();
  if (!moduleFiles.length) missing.push('product-map/modules/<module>.json (no module of the map is written yet)');
  for (const f of moduleFiles) {
    const data = open(f.file);
    if (data === undefined) continue;
    const p = P(f.file);
    if (!isObj(data)) { p('', 'must be an object'); continue; }
    if (!isStr(data.module) || !lib.KEBAB.test(data.module)) p('module', 'must be a kebab-case id');
    else { moduleIds.add(data.module); if (data.module !== f.id) p('module', `says "${data.module}" but the file is named "${f.id}.json"`); }
    const mid = isStr(data.module) ? data.module : f.id;
    let notApplicable = 0;
    if (!isStr(data.name)) p('name', 'is missing');
    if (!isStr(data.area)) p('area', 'is missing');
    if (!isObj(data.builtFrom)) p('builtFrom', 'must be { date, files }');
    else { if (!isDate(data.builtFrom.date)) p('builtFrom.date', 'must be a date like 2026-01-31'); checkPaths(p, 'builtFrom.files', data.builtFrom.files); }
    if (typeof data.confirmed !== 'boolean') p('confirmed', 'must be true or false');
    if (data.open !== undefined && (!isArr(data.open) || !data.open.every(isStr))) p('open', 'must be a list of plain questions');
    if (data.open === undefined) p('open', 'is missing (use [] when there is no open question)');

    (isArr(data.nodes) ? data.nodes : []).forEach((n, i) => {
      const at = `node ${isObj(n) && isStr(n.id) ? `"${n.id}"` : i}`;
      if (!isObj(n)) { p(at, 'must be an object'); return; }
      if (!isStr(n.id)) { p(at, 'has no "id"'); return; }
      const parts = n.id.split('/');
      if (parts.length !== 3 || parts[0] !== mid || !lib.NODE_TYPES.includes(parts[1]) || !lib.KEBAB.test(parts[2])) p(at, `the id must be "${mid}/<screen|data|part>/<kebab-case-name>"`);
      if (!lib.NODE_TYPES.includes(n.type)) p(at, `"type" must be one of ${lib.NODE_TYPES.join(', ')}`);
      else if (parts[1] !== n.type) p(at, `says type "${n.type}" but its id says "${parts[1]}"`);
      if (!isStr(n.name)) p(at, 'has no "name"');
      if (!isArr(n.keywords) || !n.keywords.every(isStr)) p(at, '"keywords" must be a list of words or phrases');
      checkSource(p, at, n.source, { required: true });
      if (n.type === 'screen') {
        if (!lib.SCREEN_KINDS.includes(n.kind)) p(at, `"kind" must be one of ${lib.SCREEN_KINDS.join(', ')}`);
        if (!(isStr(n.route) && n.route.startsWith('/'))) p(at, '"route" must be the page address the screen is reached from, starting with "/"');
        for (const text of lib.actionListProblems(n.reach, 'reach')) p(at, text);
        if (!isObj(n.states)) p(at, '"states" is missing: record every state, with "handled": null and "not checked: <why>" for one that could not be confirmed');
        else {
          for (const [sid, st] of Object.entries(n.states)) {
            const sat = `${at} state "${sid}"`;
            if (!lib.STATE_IDS.includes(sid)) { p(sat, `is not a state on the list (${lib.STATE_IDS.join(', ')})`); continue; }
            if (!isObj(st)) { p(sat, 'must be { handled, how, source }'); continue; }
            if (st.handled !== true && st.handled !== false && st.handled !== null) p(sat, '"handled" must be true, false or null');
            if (!isStr(st.how)) p(sat, 'has no "how"');
            else if (st.handled === null && /^not applicable/i.test(st.how.trim())) notApplicable++;
            else if (st.handled === null && !/^not checked/i.test(st.how.trim())) p(sat, 'is "handled": null, so "how" must begin "not checked: " and say why (or "not applicable: " when the state cannot happen on this screen)');
            checkSource(p, sat, st.source, { required: st.handled === true });
            if (st.source === undefined) p(sat, 'has no "source" (use [] when nothing in the source shows it)');
          }
          const absent = lib.STATE_IDS.filter((sid) => !Object.prototype.hasOwnProperty.call(n.states, sid));
          if (absent.length) p(at, `these states are not recorded: ${absent.join(', ')}`);
        }
      } else if (n.type === 'data') {
        if (!lib.ORIGINS.includes(n.origin)) p(at, `"origin" must be one of ${lib.ORIGINS.join(', ')}`);
        if (!isStr(n.shape)) p(at, 'has no "shape" (what kind of value it is)');
      } else if (n.type === 'part') {
        if (!(n.library === null || isStr(n.library))) p(at, '"library" must be the library part\'s name, or null');
        if (typeof n.homeMade !== 'boolean') p(at, '"homeMade" must be true or false');
      }
    });
    if (!isArr(data.nodes)) p('nodes', 'must be a list');

    const SOURCED = ['shown-in', 'entered-in', 'exists-for', 'hidden-for', 'expires-after'];
    let unsourced = 0;
    let noDays = 0;
    (isArr(data.links) ? data.links : []).forEach((l, i) => {
      const at = `link ${i}${isObj(l) ? ` (${l.from} --${l.type}--> ${l.to === undefined ? (typeof l.days === 'number' ? l.days + ' days' : 'no fixed number of days') : l.to})` : ''}`;
      if (!isObj(l)) { p(at, 'must be an object'); return; }
      if (!lib.LINK_TYPES.includes(l.type)) { p(at, `"type" must be one of ${lib.LINK_TYPES.join(', ')}`); return; }
      if (!isStr(l.from)) p(at, 'has no "from"');
      if (l.type === 'expires-after') {
        if (l.days === null || l.days === undefined) { if (isStr(l.note)) noDays++; else p(at, 'has no "days"; where the source gives no fixed number, write "days": null and say in "note" what ends it'); }
        else if (!(typeof l.days === 'number' && l.days > 0)) p(at, '"days" must be a number above 0, or null with a "note"');
      }
      else if (!isStr(l.to)) p(at, 'has no "to"');
      if (l.type === 'exists-for' || l.type === 'hidden-for') {
        if (isStr(l.to) && !lib.isPersonaNode(l.to)) p(at, '"to" must be a persona, written "persona/<name>"');
        if (isStr(l.from) && l.from.includes('/') && !['screen', 'data'].includes(l.from.split('/')[1])) p(at, '"from" must be a module, a screen or a piece of data');
      }
      if (l.type === 'shown-in' || l.type === 'entered-in') {
        if (isStr(l.from) && l.from.split('/')[1] !== 'data') p(at, '"from" must be a piece of data (<module>/data/<name>)');
        if (isStr(l.to) && l.to.split('/')[1] !== 'screen') p(at, '"to" must be a screen (<module>/screen/<name>)');
      }
      if (l.type === 'uses-part' && isStr(l.to) && l.to.split('/')[1] !== 'part') p(at, '"to" must be a part (<module>/part/<name>)');
      if (l.type === 'opens' && isStr(l.to) && l.to.split('/')[1] !== 'screen') p(at, '"to" must be a screen');
      for (const k of ['as', 'note']) if (l[k] !== undefined && typeof l[k] !== 'string') p(at, `"${k}" must be a text`);
      if (l.unresolved !== undefined && typeof l.unresolved !== 'boolean') p(at, '"unresolved" must be true or false');
      if (SOURCED.includes(l.type)) checkSource(p, at, l.source, { required: l.unresolved !== true });
      else { checkSource(p, at, l.source, {}); if (l.source === undefined && l.unresolved !== true) unsourced++; }
    });
    if (!isArr(data.links)) p('links', 'must be a list');
    if (notApplicable) notes.push(`${f.file}: ${notApplicable} state(s) are recorded as "handled": null with "not applicable: ...". The contract only names "not checked: ..." for null; these were accepted as "this state cannot happen on this screen".`);
    if (noDays) notes.push(`${f.file}: ${noDays} expires-after link(s) give no number of days ("days": null, or none, with a note saying what ends the item). The contract shows a number; these were accepted.`);
    if (unsourced) notes.push(`${f.file}: ${unsourced} link(s) of type opens, uses-part or same-as carry no source. The contract's examples allow that; a source still makes the claim checkable.`);
  }
  let built = null;
  if (moduleFiles.length) {
    built = mapIndex.build(pack).index;
    /* the per-file problems above already cover a file that does not parse or is misnamed; keep the map-wide ones */
    for (const text of built.problems) if (/^(Duplicate|Link to an unknown id|Entered data)/.test(text) || /is not one of this product's personas/.test(text)) problems.push(`product-map: ${text}`);
    if (built.unresolved.length) {
      const settled = built.unresolved.filter((l) => l.settled).length;
      notes.push(`The map has ${built.unresolved.length} link(s) marked unresolved${settled ? `; ${settled} of them now point at ids that exist and can lose the mark` : ''}.`);
    }
  }
  const indexJson = open('product-map/index.json', !moduleFiles.length);
  if (indexJson !== undefined) {
    const p = P('product-map/index.json');
    const keys = ['built', 'modules', 'nodes', 'keywords', 'unresolved', 'problems'];
    const absent = isObj(indexJson) ? keys.filter((k) => indexJson[k] === undefined) : keys;
    if (absent.length) p('', `is missing ${absent.join(', ')}; it is written by map-index, never by hand`);
    else { const stale = mapIndex.isStale(pack, indexJson); if (stale) p('', `is out of date (${stale}); run map-index again`); }
  }

  /* ── module-register.json ── */
  const register = open('module-register.json');
  const registerIds = new Set();
  if (register !== undefined) {
    const p = P('module-register.json');
    if (!isObj(register) || !isArr(register.modules)) p('', 'must be { "modules": [ ... ] }');
    else register.modules.forEach((m, i) => {
      const at = `modules[${i}]${isObj(m) && isStr(m.id) ? ` (${m.id})` : ''}`;
      if (!isObj(m)) { p(at, 'must be an object'); return; }
      if (!isStr(m.id) || !lib.KEBAB.test(m.id)) p(at, '"id" must be kebab-case');
      else if (registerIds.has(m.id)) p(at, 'this module is listed twice'); else registerIds.add(m.id);
      if (!isStr(m.name)) p(at, 'has no "name"');
      if (!isStr(m.area)) p(at, 'has no "area"');
      if (!lib.MODULE_STATUSES.includes(m.status)) p(at, `"status" must be one of ${lib.MODULE_STATUSES.join(', ')}`);
      if (m.status !== 'not-stated' && !isStr(m.statusSource)) p(at, 'has a status but no "statusSource" (who said it and when)');
      if (m.designer !== null && !isStr(m.designer)) p(at, '"designer" must be a name or null');
      else if (m.designer !== null && designers && !designers.includes(m.designer)) p(at, `"designer" is "${m.designer}", who is not one of pack.json's designers (${designers.join(', ')})`);
      if (m.designer !== null && m.designer !== undefined && !isObj(m.designerSource)) p(at, 'names a designer but has no "designerSource" (where the name comes from); a designer is never guessed');
      if (m.designer === null && !isArr(m.candidates)) p(at, 'has no designer, so "candidates" must list what was found (or be [])');
      if (m.candidates !== undefined && !isArr(m.candidates)) p(at, '"candidates" must be a list');
      if (!isArr(m.routes) || !m.routes.every((r) => isStr(r) && r.startsWith('/'))) p(at, '"routes" must be a list of page addresses starting with "/"');
      if (!isArr(m.source)) p(at, '"source" must be a list of paths in the product source');
      else m.source.forEach((f, j) => {
        const why = lib.relativePathProblem(f);
        if (why) p(`${at} source[${j}]`, `${why} (${JSON.stringify(f)})`);
        else if (root && linesOf(f) === null) p(`${at} source[${j}]`, `is not in the product source: ${f}`);
      });
      if (!isStr(m.mapFile) || lib.relativePathProblem(m.mapFile)) p(at, '"mapFile" must be a path inside the pack, like product-map/modules/<id>.json');
      else {
        if (isStr(m.id) && m.mapFile !== `product-map/modules/${m.id}.json`) p(at, `"mapFile" should be product-map/modules/${m.id}.json`);
        if (!fs.existsSync(lib.packFile(pack, ...m.mapFile.split('/')))) missing.push(`${m.mapFile} (named by the register for "${m.id}")`);
      }
    });
    const unlisted = [...moduleIds].filter((id) => !registerIds.has(id));
    if (unlisted.length && isObj(register) && isArr(register.modules)) p('', `the map has module file(s) the register does not list: ${unlisted.join(', ')}`);
  }

  /* ── approved-patterns.json ── */
  const patterns = open('approved-patterns.json');
  const patternIds = new Set();
  const strayScreens = new Map(); // a screen id an example names that the map does not have
  if (patterns !== undefined) {
    const p = P('approved-patterns.json');
    if (!isObj(patterns) || !isArr(patterns.patterns)) p('', 'must be { "patterns": [ ... ] }');
    else patterns.patterns.forEach((t, i) => {
      const at = `patterns[${i}]${isObj(t) && isStr(t.id) ? ` (${t.id})` : ''}`;
      if (!isObj(t)) { p(at, 'must be an object'); return; }
      if (!isStr(t.id) || !/^P-[a-z0-9]+(-[a-z0-9]+)*$/.test(t.id)) p(at, '"id" must look like P-row-click-preview');
      else if (patternIds.has(t.id)) p(at, 'this id is used twice'); else patternIds.add(t.id);
      if (!isStr(t.job)) p(at, 'has no "job"');
      if (!isStr(t.standard)) p(at, 'has no "standard"');
      if (t.numbers !== undefined && !isObj(t.numbers)) p(at, '"numbers" must be an object');
      if (!isArr(t.keywords) || !t.keywords.every(isStr)) p(at, '"keywords" must be a list of words or phrases');
      if (!isArr(t.examples)) p(at, '"examples" must be a list');
      else t.examples.forEach((ex, j) => {
        const eat = `${at} examples[${j}]`;
        if (!isObj(ex)) { p(eat, 'must be an object'); return; }
        if (!isStr(ex.module)) p(eat, 'has no "module"');
        if (ex.screen !== undefined && ex.screen !== null && !isStr(ex.screen)) p(eat, '"screen" must be a screen id or null');
        if (ex.route !== undefined && ex.route !== null && !(isStr(ex.route) && ex.route.startsWith('/'))) p(eat, '"route" must start with "/"');
        if (ex.selector !== undefined && ex.selector !== null && !isStr(ex.selector)) p(eat, '"selector" must be a css selector or null');
        if (ex.in !== undefined && ex.in !== null && !isStr(ex.in)) p(eat, '"in" must be a sentence saying where the example is, or left out');
        /* an example that says it is "in" a reviewed design is not in the product yet: its line is not looked up there */
        checkSource(p, eat, ex.source, { required: true, notOnDisk: isStr(ex.in) });
        if (built && isStr(ex.screen) && !built.nodes[ex.screen]) {
          if (!strayScreens.has(ex.screen)) strayScreens.set(ex.screen, { examples: 0, patterns: new Set() });
          const st = strayScreens.get(ex.screen); st.examples++; if (isStr(t.id)) st.patterns.add(t.id);
        }
      });
      if (t.status === 'approved' && isArr(t.examples) && !t.examples.length && !(isArr(t.rule) && t.rule.length)) p(at, 'is approved but has neither an example nor a rule behind it');
      if (!isArr(t.rule) || !t.rule.every(isStr)) p(at, '"rule" must be a list of texts (use [] when none)');
      if (!lib.PATTERN_STATUSES.includes(t.status)) p(at, `"status" must be one of ${lib.PATTERN_STATUSES.join(', ')}`);
      if (t.since !== null && !isDate(t.since)) p(at, '"since" must be a date like 2026-01-31, or null when the date is not known');
    });
  }

  if (strayScreens.size) {
    const later = [];
    for (const [screen, st] of strayScreens) {
      const mod = screen.split('/')[0];
      if (built.modules[mod]) {
        const has = Object.keys(built.nodes).filter((id) => id.startsWith(mod + '/screen/')).map((id) => id.split('/')[2]);
        problems.push(`approved-patterns.json: ${st.examples} example(s) in ${st.patterns.size} pattern(s) name the screen "${screen}", which ${built.modules[mod].file} does not have. Its screens are: ${has.join(', ')}. One of the two files must change so the ids match.`);
      } else later.push(`${screen} (${st.examples})`);
    }
    if (later.length) notes.push(`approved-patterns.json: examples name screens of modules whose map file is not written yet, so they could not be checked: ${later.join(', ')}.`);
  }

  /* ── design-system.json: the contract names it and gives it no shape ── */
  const ds = open('design-system.json');
  if (ds !== undefined) notes.push('design-system.json: the contract gives this file no shape, so it was only checked to be valid JSON.');

  /* ── what reviews write over time ── */
  const standards = open('standards.json');
  if (standards !== undefined) {
    const p = P('standards.json');
    if (!isObj(standards) || !isArr(standards.standards)) p('', 'must be { "standards": [ ... ] }');
    else standards.standards.forEach((s, i) => {
      const at = `standards[${i}]${isObj(s) && isStr(s.id) ? ` (${s.id})` : ''}`;
      if (!isObj(s)) { p(at, 'must be an object'); return; }
      if (!isStr(s.id) || !/^S-\d+$/.test(s.id)) p(at, '"id" must look like S-001');
      if (!isStr(s.patternId)) p(at, 'has no "patternId"');
      if (s.replaces !== undefined && s.replaces !== null && !isStr(s.replaces)) p(at, '"replaces" must be a pattern id or null');
      if (patterns !== undefined && patternIds.size) for (const k of ['patternId', 'replaces']) if (isStr(s[k]) && !patternIds.has(s[k])) p(at, `"${k}" names "${s[k]}", which approved-patterns.json does not have`);
      if (!isStr(s.behaviour)) p(at, 'has no "behaviour"');
      if (!isStr(s.ruledBy)) p(at, 'has no "ruledBy"');
      if (!isTime(s.date)) p(at, '"date" must be a date');
      if (s.fromFlag !== undefined && s.fromFlag !== null && !isStr(s.fromFlag)) p(at, '"fromFlag" must be "<run>/<flag id>"');
    });
  }
  const exceptions = open('exceptions.json');
  if (exceptions !== undefined) {
    const p = P('exceptions.json');
    if (!isObj(exceptions) || !isArr(exceptions.exceptions)) p('', 'must be { "exceptions": [ ... ] }');
    else exceptions.exceptions.forEach((e, i) => {
      const at = `exceptions[${i}]${isObj(e) && isStr(e.id) ? ` (${e.id})` : ''}`;
      if (!isObj(e)) { p(at, 'must be an object'); return; }
      if (!isStr(e.id) || !/^E-\d+$/.test(e.id)) p(at, '"id" must look like E-001');
      for (const k of ['module', 'check', 'match', 'reason', 'ruledBy']) if (!isStr(e[k])) p(at, `has no "${k}"`);
      if (e.screen !== undefined && e.screen !== null && !isStr(e.screen)) p(at, '"screen" must be a screen id or null');
      if (!isTime(e.date)) p(at, '"date" must be a date');
    });
  }
  const logFile = lib.packFile(pack, 'decision-log.jsonl');
  if (!fs.existsSync(logFile)) missing.push('decision-log.jsonl');
  else {
    checked.push('decision-log.jsonl');
    const p = P('decision-log.jsonl');
    fs.readFileSync(logFile, 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) return;
      let row;
      try { row = JSON.parse(line); } catch (e) { p(`line ${i + 1}`, 'is not valid JSON'); return; }
      if (!isObj(row)) { p(`line ${i + 1}`, 'must be an object'); return; }
      if (!isTime(row.date)) p(`line ${i + 1}`, '"date" must be a date');
      if (row.kind === 'process') { for (const k of ['change', 'why']) if (!isStr(row[k])) p(`line ${i + 1}`, `a process entry needs "${k}"`); return; }
      if (row.kind === 'answer') { for (const k of ['run', 'flagId', 'answer']) if (!isStr(row[k])) p(`line ${i + 1}`, `a developer's answer needs "${k}"`); return; }
      for (const k of ['run', 'flagId', 'module', 'title', 'by']) if (!isStr(row[k])) p(`line ${i + 1}`, `has no "${k}"`);
      if (!lib.RULINGS.includes(row.ruling)) p(`line ${i + 1}`, `"ruling" must be one of ${lib.RULINGS.join(', ')}`);
      if (typeof row.reason !== 'string') p(`line ${i + 1}`, '"reason" must be a text (it may be empty)');
    });
  }
  const parts = open('parts-to-build.json');
  if (parts !== undefined) {
    const p = P('parts-to-build.json');
    if (!isObj(parts) || !isArr(parts.parts)) p('', 'must be { "parts": [ ... ] }');
    else parts.parts.forEach((t, i) => {
      const at = `parts[${i}]${isObj(t) && isStr(t.id) ? ` (${t.id})` : ''}`;
      if (!isObj(t)) { p(at, 'must be an object'); return; }
      for (const k of ['id', 'name', 'what']) if (!isStr(t[k])) p(at, `has no "${k}"`);
      if (!isArr(t.seenIn)) p(at, '"seenIn" must be a list');
      if (!isTime(t.firstSeen)) p(at, '"firstSeen" must be a date');
      if (!isStr(t.run)) p(at, 'has no "run"');
    });
  }
  const catchUp = open('catch-up.json');
  if (catchUp !== undefined) {
    const p = P('catch-up.json');
    if (!isObj(catchUp) || !isArr(catchUp.items)) p('', 'must be { "items": [ ... ] }');
    else catchUp.items.forEach((t, i) => {
      const at = `items[${i}]${isObj(t) && isStr(t.id) ? ` (${t.id})` : ''}`;
      if (!isObj(t)) { p(at, 'must be an object'); return; }
      for (const k of ['id', 'module', 'outdatedPattern', 'newStandard']) if (!isStr(t[k])) p(at, `has no "${k}"`);
      if (t.designer !== null && !isStr(t.designer)) p(at, '"designer" must be a name or null');
      if (!isTime(t.since)) p(at, '"since" must be a date');
    });
  }

  /* ── runs ── */
  const reviews = lib.packFile(pack, 'reviews');
  const runs = !opts.noRuns && fs.existsSync(reviews) ? fs.readdirSync(reviews, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : [];
  for (const run of runs) {
    const base = `reviews/${run}`;
    const input = open(`${base}/input.json`, true);
    if (input !== undefined) {
      const p = P(`${base}/input.json`);
      if (!isObj(input)) p('', 'must be an object');
      else {
        if (input.runId !== run) p('runId', `says "${input.runId}" but the folder is "${run}"`);
        for (const k of ['feature', 'requestedBy']) if (!isStr(input[k])) p(k, 'is missing');
        if (typeof input.context !== 'string') p('context', 'must be a text (the designer\'s words)');
        if (!isArr(input.modules) || !input.modules.every(isStr)) p('modules', 'must be a list of module ids');
        if (!isTime(input.startedAt)) p('startedAt', 'must be a time');
        const side = (name, v, optional) => {
          if (v === null && optional) return;
          if (!isObj(v)) { p(name, `must be { baseUrl, routes, source }${optional ? ' or null' : ''}`); return; }
          if (!(v.baseUrl === null || (isStr(v.baseUrl) && /^https?:\/\//.test(v.baseUrl)))) p(`${name}.baseUrl`, 'must be an http(s) address, or null for the pack\'s own');
          if (!isArr(v.routes) || !v.routes.every((r) => isStr(r) && r.startsWith('/'))) p(`${name}.routes`, 'must be a list of page addresses starting with "/"');
          checkPaths(p, `${name}.source`, v.source, { mayBeAbsolute: true });
        };
        side('ours', input.ours, false);
        side('given', input.given === undefined ? null : input.given, true);
      }
    }
    const clock = open(`${base}/clock.json`, true);
    if (clock !== undefined) {
      const p = P(`${base}/clock.json`);
      if (!isObj(clock) || !isTime(clock.startedAt)) p('', 'must hold "startedAt"; it is written by clock.cjs');
      else if (clock.marks !== undefined && (!isArr(clock.marks) || !clock.marks.every((m) => isObj(m) && isStr(m.step) && isTime(m.at)))) p('marks', 'must be a list of { step, at, minute }');
    }
    const shots = open(`${base}/shots.json`, true);
    if (shots !== undefined) {
      const p = P(`${base}/shots.json`);
      if (!isObj(shots) || !isObj(shots.shots)) p('', 'must be { "shots": { id: { ... } } }; it is written by capture.cjs');
      else for (const [id, s] of Object.entries(shots.shots)) {
        if (!isObj(s)) { p(id, 'must be an object'); continue; }
        if (s.file !== null && !(isStr(s.file) && !lib.relativePathProblem(s.file))) p(id, '"file" must be a path inside the run folder, or null');
        else if (s.file && !fs.existsSync(lib.packFile(pack, 'reviews', run, ...s.file.split('/')))) p(id, `the picture is not there: ${s.file}`);
        if (s.file && !(s.width > 0 && s.height > 0)) p(id, 'has a picture but no width and height');
        if (!isArr(s.boxes)) p(id, '"boxes" must be a list');
        else s.boxes.forEach((b, j) => {
          if (!isObj(b) || !isStr(String(b.label === undefined ? '' : b.label)) || typeof b.found !== 'boolean') { p(`${id} boxes[${j}]`, 'must be { label, found, ... }'); return; }
          if (b.found && ![b.x, b.y, b.w, b.h].every((n) => typeof n === 'number')) p(`${id} box "${b.label}"`, 'is found but has no x, y, w, h');
          if (b.found && s.width > 0 && (b.x < 0 || b.y < 0 || b.x + b.w > s.width || b.y + b.h > s.height)) p(`${id} box "${b.label}"`, 'lies outside its picture');
        });
        if (!(s.error === null || typeof s.error === 'string')) p(id, '"error" must be a text or null');
      }
    }
    const rulings = open(`${base}/rulings.json`, true);
    if (rulings !== undefined) {
      const p = P(`${base}/rulings.json`);
      if (!isObj(rulings) || !isArr(rulings.rulings)) p('', 'must be { runId, rulings: [ ... ] }');
      else {
        if (rulings.runId !== run) p('runId', `says "${rulings.runId}" but the folder is "${run}"`);
        rulings.rulings.forEach((r, i) => {
          if (!isObj(r) || !isStr(r.flagId)) { p(`rulings[${i}]`, 'has no "flagId"'); return; }
          if (!lib.RULINGS.includes(r.ruling)) p(`rulings[${i}] (${r.flagId})`, `"ruling" must be one of ${lib.RULINGS.join(', ')}`);
        });
      }
    }
    for (const f of ['findings-design.json', 'findings-data.json']) if (fs.existsSync(lib.packFile(pack, 'reviews', run, f))) notes.push(`${base}/${f}: not checked here; run findings.cjs check for this run.`);
  }

  return { ok: problems.length === 0, problems, missing, notes, checked };
}

/** The personas of a pack: who a review opens the product as. Reads pack.json and open.json, writes nothing. */
function personas(pack) {
  const read = (name) => { try { return JSON.parse(fs.readFileSync(lib.packFile(pack, name), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return null; } };
  const packJson = read('pack.json');
  const openJson = read('open.json');
  if (!isObj(packJson)) throw lib.problem('pack.json is missing or cannot be read, so the personas are not known.');
  const opened = openJson && isObj(openJson.personas) ? openJson.personas : {};
  const partOf = (id) => (id === packJson.basePersona ? 'base (pass 1)'
    : (isArr(packJson.otherPersonas) ? packJson.otherPersonas : []).includes(id) ? 'other (pass 2)'
      : id === packJson.restrictedPersona ? 'restricted (pass 3)' : 'extra');
  const ids = [];
  const add = (id) => { if (isStr(id) && !ids.includes(id)) ids.push(id); };
  add(packJson.basePersona);
  (isArr(packJson.otherPersonas) ? packJson.otherPersonas : []).forEach(add);
  add(packJson.restrictedPersona);
  Object.keys(opened).forEach(add);
  return {
    ok: true,
    personas: ids.map((id) => ({
      id,
      label: isObj(opened[id]) && isStr(opened[id].label) ? opened[id].label : null,
      part: partOf(id),
      canBeOpened: isObj(opened[id]),
      note: isObj(opened[id]) && isStr(opened[id].note) ? opened[id].note : null,
    })),
    themes: isArr(packJson.themes) && packJson.themes.length ? packJson.themes : (openJson && isObj(openJson.themes) ? Object.keys(openJson.themes) : []),
    openJson: openJson ? 'read' : 'missing or unreadable: no persona can be opened for a picture',
  };
}

function personasText(r) {
  const one = (v) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  const out = ['Personas: ' + r.personas.length + '. These ids are the only persona names a picture or a flag may use.'];
  if (r.openJson !== 'read') out.push('Problem: open.json is ' + r.openJson + '.');
  out.push('id | label | its part in a review | note');
  r.personas.forEach((p) => out.push([p.id, one(p.label) || '(no label)', p.part + (p.canBeOpened ? '' : ', NOT in open.json: cannot be opened for a picture'), one(p.note) || '(no note)'].join(' | ')));
  out.push('Themes: ' + (r.themes.length ? r.themes.join(', ') : '(none named)'));
  return out.join('\n') + '\n';
}

if (require.main === module) {
  lib.run(() => {
    const args = lib.parseArgs();
    if (args._[0] === 'personas') {
      const result = personas(lib.resolvePack(args));
      if (args.json !== undefined) lib.print(result); else process.stdout.write(personasText(result));
      return;
    }
    if (args._[0] !== 'check') throw lib.problem('Say what to do: node pack.cjs check --pack <pack>   or   node pack.cjs personas --pack <pack>');
    const pack = lib.resolvePack(args);
    const report = check(pack, { noRuns: args['no-runs'] === true });
    lib.print(Object.assign({ ok: report.ok, counts: { problems: report.problems.length, missing: report.missing.length, notes: report.notes.length, checked: report.checked.length } }, report));
    if (!report.ok) { process.stderr.write(`${report.problems.length} problem(s) in the pack; see "problems" in the report.\n`); process.exitCode = 1; }
  });
}

module.exports = { check, personas };
