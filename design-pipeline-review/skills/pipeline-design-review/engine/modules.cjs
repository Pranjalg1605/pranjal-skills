'use strict';
/* modules: look up the module register without opening the whole file.
 *
 * The register lists every module of the product: its area, how far its design has come (its status), which designer
 * owns it, and where each of those was learned. A reviewer needs the first few for many modules and the long
 * "where it was learned" texts for almost none, so this tool prints one short line per module and keeps the long
 * texts for --id.
 *
 *   node modules.cjs --pack <pack>                                  every module, one line each
 *   node modules.cjs --pack <pack> --id members                     that module in full (several: --id members,api-keys)
 *   node modules.cjs --pack <pack> --status approved,design-ready   only modules with one of these statuses
 *   node modules.cjs --pack <pack> --area "People"                  only modules in that area
 *   node modules.cjs --pack <pack> --designer Asha                  only that designer's modules (several: Asha,Ben)
 *
 * The filters may be used together; a module must pass all of them. Area and designer ignore upper and lower case.
 * --json prints the same result as JSON.
 *
 * Text output:
 *   a header line   how many modules by status, how many have no designer, how many have a map file
 *   a column line   id | name | area | status | designer | map file | map confirmed
 *   the modules     one line each, in the register's own order. "map file" is yes when
 *                   product-map/modules/<id>.json is in the pack. "map confirmed" is yes when that file says
 *                   "confirmed": true (a designer has read the map and agreed with it). No designer reads "none".
 *
 * The long statusSource and designerSource texts are never in the list. --id prints every field the register holds
 * for the module, those texts included, and where its map stands. The filters are not used with --id.
 *
 * module-register.json must be there and must parse; if not, the tool says so in one plain line and exits with 1.
 * An id given to --id that the register does not have: the closest ids are named. When none of the ids exists the
 * tool exits with 1. This tool only reads. It changes no file.
 */
const lib = require('./lib.cjs');

const FLAGS = ['pack', 'id', 'status', 'area', 'designer', 'json'];
const NO_STATUS = 'no status';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const oneLine = (v) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim());
const commaList = (v) => String(v).split(',').map((s) => s.trim()).filter(Boolean);
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const fold = (v) => oneLine(v).toLowerCase();
const yesNo = (v) => (v ? 'yes' : 'no');
const statusOf = (m) => (isText(m.status) ? m.status.trim() : NO_STATUS);
const designerOf = (m) => (isText(m.designer) ? m.designer.trim() : null);

/** The register's modules, which must be there. Returns { modules, problems }. */
function loadRegister(pack) {
  const file = lib.packFile(pack, 'module-register.json');
  const read = lib.tryReadJson(file);
  if (!read.exists) throw lib.problem('This pack has no module-register.json, so there are no modules to look up. Expected it at: ' + lib.toPosix(file));
  if (!read.ok) throw lib.problem(read.error);
  if (!isObject(read.value) || !Array.isArray(read.value.modules)) throw lib.problem('module-register.json has no "modules" list, so there are no modules to look up: ' + lib.toPosix(file));
  const modules = read.value.modules.filter((m) => isObject(m) && isText(m.id));
  const skipped = read.value.modules.length - modules.length;
  const problems = skipped ? [count(skipped, 'entry', 'entries') + ' in module-register.json ' + (skipped === 1 ? 'has' : 'have') + ' no id and ' + (skipped === 1 ? 'is' : 'are') + ' not listed.'] : [];
  return { modules, problems };
}

/** The ids nearest to one that was not found, best first, five at most. */
function closestIds(asked, modules) {
  const a = String(asked).toLowerCase();
  const aWords = new Set(lib.wordsOf(a).map(lib.stem));
  const scored = [];
  for (const m of modules) {
    const b = m.id.toLowerCase();
    let score = 0;
    for (const w of new Set(lib.wordsOf(b + ' ' + oneLine(m.name)).map(lib.stem))) if (aWords.has(w)) score += 3;
    if (a && (b.includes(a) || a.includes(b))) score += 4;
    let same = 0;
    while (same < a.length && same < b.length && a[same] === b[same]) same++;
    if (same >= 3) score += same;
    if (score >= 3) scored.push({ id: m.id, score });
  }
  return scored.sort((x, y) => y.score - x.score || x.id.length - y.id.length || (x.id < y.id ? -1 : 1)).slice(0, 5).map((s) => s.id);
}

/** opts: { ids[] | null, statuses[] | null, area | null, designers[] | null }. Returns the result both printers use. */
function lookup(pack, opts) {
  const loaded = loadRegister(pack);
  const modules = loaded.modules;
  const problems = loaded.problems.slice();

  const mapFiles = new Map(lib.listModuleFiles(pack).map((f) => [f.id, f]));
  const mapCache = new Map();
  /* where a module's map stands; the map file is opened only for the modules that are shown */
  const mapOf = (id) => {
    if (mapCache.has(id)) return mapCache.get(id);
    const f = mapFiles.get(id);
    let out = { file: null, exists: false, confirmed: false };
    if (f) {
      const read = lib.tryReadJson(f.abs);
      if (!read.ok || !isObject(read.value)) problems.push(f.file + ' could not be read, so it counts as not confirmed.');
      out = { file: f.file, exists: true, confirmed: !!(read.ok && isObject(read.value) && read.value.confirmed === true) };
    }
    mapCache.set(id, out);
    return out;
  };

  const tally = {};
  for (const m of modules) tally[statusOf(m)] = (tally[statusOf(m)] || 0) + 1;
  const byStatus = {};
  for (const s of lib.MODULE_STATUSES) byStatus[s] = tally[s] || 0;
  for (const s of Object.keys(tally).sort()) if (!(s in byStatus)) byStatus[s] = tally[s];
  const counts = {
    modules: modules.length, byStatus,
    noDesigner: modules.filter((m) => !designerOf(m)).length,
    withMapFile: modules.filter((m) => mapFiles.has(m.id)).length,
  };

  /* --id: those modules whole */
  if (opts.ids) {
    const found = [];
    const notFound = [];
    for (const id of opts.ids) {
      let hit = modules.filter((m) => m.id === id);
      if (!hit.length) hit = modules.filter((m) => m.id.toLowerCase() === id.toLowerCase());
      if (!hit.length) { notFound.push({ id, closest: closestIds(id, modules) }); continue; }
      for (const m of hit) if (!found.includes(m)) found.push(m);
    }
    if (!found.length) {
      const lines = notFound.map((n) => 'The register has no module with the id "' + n.id + '".' + (n.closest.length ? ' Closest: ' + n.closest.join(', ') + '.' : ''));
      throw lib.problem(lines.join('\n') + '\nList every module by leaving --id out.');
    }
    const whole = found.map((m) => {
      const map = mapOf(m.id);
      return Object.assign({}, m, { hasMapFile: map.exists, mapConfirmed: map.confirmed, mapFileInPack: map.file });
    });
    return { mode: 'full', counts, shown: whole.length, modules: whole, notFound, problems };
  }

  /* the list */
  const present = new Set(Object.keys(byStatus));
  if (opts.statuses) for (const s of opts.statuses) if (!present.has(s)) throw lib.problem('--status takes ' + lib.MODULE_STATUSES.join(', ') + ' (commas for several); got "' + s + '"');
  const area = opts.area ? fold(opts.area) : null;
  const designers = opts.designers ? opts.designers.map(fold) : null;
  const chosen = modules.filter((m) => {
    if (opts.statuses && !opts.statuses.includes(statusOf(m))) return false;
    if (area !== null && fold(m.area) !== area) return false;
    if (designers && !(designerOf(m) && designers.includes(fold(designerOf(m))))) return false;
    return true;
  });
  const rows = chosen.map((m) => {
    const map = mapOf(m.id);
    return { id: m.id, name: isText(m.name) ? oneLine(m.name) : null, area: isText(m.area) ? oneLine(m.area) : null, status: statusOf(m), designer: designerOf(m), hasMapFile: map.exists, mapConfirmed: map.confirmed };
  });
  const result = {
    mode: 'list', counts,
    filter: { status: opts.statuses || null, area: opts.area || null, designer: opts.designers || null },
    shown: rows.length, modules: rows, problems,
  };
  /* a filter word the register does not have at all: name what it does have, so a slip is seen at once */
  const uniq = (values) => [...new Set(values.filter(Boolean))].sort();
  if (area !== null && !modules.some((m) => fold(m.area) === area)) result.areasInRegister = uniq(modules.map((m) => (isText(m.area) ? oneLine(m.area) : null)));
  if (designers && designers.some((d) => !modules.some((m) => designerOf(m) && fold(designerOf(m)) === d))) result.designersInRegister = uniq(modules.map(designerOf));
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
    return keys.map((k) => k + ': ' + (v[k] !== null && typeof v[k] === 'object' ? JSON.stringify(v[k]) : oneLine(v[k]))).join('; ');
  }
  return oneLine(v);
}

const COLUMNS = 'id | name | area | status | designer | map file | map confirmed';
const moduleLine = (m) => [m.id, oneLine(m.name) || 'no name', oneLine(m.area) || 'no area', m.status || statusOf(m), designerOf(m) || 'none', yesNo(m.hasMapFile), yesNo(m.mapConfirmed)].join(' | ');

function headerLine(counts) {
  return count(counts.modules, 'module') + ' in the register: ' + Object.keys(counts.byStatus).map((s) => s + ' ' + counts.byStatus[s]).join(', ') + '. '
    + counts.noDesigner + (counts.noDesigner === 1 ? ' has' : ' have') + ' no designer. ' + counts.withMapFile + (counts.withMapFile === 1 ? ' has' : ' have') + ' a map file.';
}

function renderList(r) {
  const lines = [headerLine(r.counts)];
  const asked = [];
  if (r.filter.status) asked.push('status ' + r.filter.status.join(' or '));
  if (r.filter.area) asked.push('area ' + oneLine(r.filter.area));
  if (r.filter.designer) asked.push('designer ' + r.filter.designer.join(' or '));
  if (asked.length) lines.push('Showing ' + r.shown + ' of ' + r.counts.modules + ': ' + asked.join(', ') + '.');
  if (r.shown) {
    lines.push('', COLUMNS);
    for (const m of r.modules) lines.push(moduleLine(m));
  } else lines.push('', asked.length ? 'No module matches.' : 'The register lists no module.');
  if (r.areasInRegister) lines.push('No module is in the area "' + oneLine(r.filter.area) + '". Areas in the register: ' + (r.areasInRegister.length ? r.areasInRegister.join(', ') : 'none') + '.');
  if (r.designersInRegister) lines.push('Designers in the register: ' + (r.designersInRegister.length ? r.designersInRegister.join(', ') : 'none') + '.');
  for (const p of r.problems) lines.push('Problem: ' + p);
  return lines.join('\n') + '\n';
}

function renderFull(r) {
  const lines = [COLUMNS];
  for (const m of r.modules) {
    lines.push('', moduleLine(m));
    for (const k of Object.keys(m)) {
      if (['id', 'name', 'area', 'status', 'designer', 'hasMapFile', 'mapConfirmed', 'mapFileInPack'].includes(k)) continue;
      lines.push('  ' + k + ': ' + show(m[k]));
    }
    lines.push('  map: ' + (m.hasMapFile ? m.mapFileInPack + ' is in the pack, ' + (m.mapConfirmed ? 'confirmed by a designer' : 'not confirmed yet') : 'no map file in the pack for this module'));
  }
  if (r.notFound.length) {
    lines.push('');
    for (const n of r.notFound) lines.push('The register has no module with the id "' + n.id + '".' + (n.closest.length ? ' Closest: ' + n.closest.join(', ') + '.' : ''));
  }
  if (r.notUsed && r.notUsed.length) lines.push('', '--id shows whole modules, so ' + r.notUsed.join(', ') + (r.notUsed.length === 1 ? ' was' : ' were') + ' not used.');
  for (const p of r.problems) lines.push('Problem: ' + p);
  return lines.join('\n') + '\n';
}

/* ── command line ───────────────────────────────────────────────────────────────────────────────────── */
function checkArgs(args) {
  const unknown = Object.keys(args).filter((k) => k !== '_' && !FLAGS.includes(k));
  if (unknown.length) throw lib.problem('Unknown flag --' + unknown[0] + '. This tool takes ' + FLAGS.map((f) => '--' + f).join(', ') + '.');
  if (args._.length) throw lib.problem('Did not understand "' + args._.join(' ') + '". A value with spaces needs quotes: --area "Two Words".');
}

if (require.main === module) {
  lib.run(() => {
    const args = lib.parseArgs();
    checkArgs(args);
    const pack = lib.resolvePack(args);
    const opts = { ids: null, statuses: null, area: null, designers: null };
    if (args.id !== undefined) {
      opts.ids = args.id === true ? [] : commaList(args.id);
      if (!opts.ids.length) throw lib.problem('--id needs one or more module ids, for example --id members');
    }
    if (args.status !== undefined) {
      opts.statuses = args.status === true ? [] : commaList(args.status);
      if (!opts.statuses.length) throw lib.problem('--status needs one or more of ' + lib.MODULE_STATUSES.join(', '));
    }
    if (args.area !== undefined) {
      if (args.area === true || !oneLine(args.area)) throw lib.problem('--area needs the name of an area, in quotes when it has spaces');
      opts.area = String(args.area);
    }
    if (args.designer !== undefined) {
      opts.designers = args.designer === true ? [] : commaList(args.designer);
      if (!opts.designers.length) throw lib.problem('--designer needs a designer\'s name');
    }
    const result = lookup(pack, opts);
    if (result.mode === 'full') result.notUsed = ['status', 'area', 'designer'].filter((k) => args[k] !== undefined).map((k) => '--' + k);
    if (args.json !== undefined) { lib.print(result); return; }
    process.stdout.write(result.mode === 'full' ? renderFull(result) : renderList(result));
  });
}

module.exports = { lookup, closestIds, renderList, renderFull };
