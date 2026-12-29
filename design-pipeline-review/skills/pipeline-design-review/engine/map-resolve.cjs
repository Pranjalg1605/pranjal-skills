#!/usr/bin/env node
/* map-resolve.cjs — settles links between modules after the map's module files were written apart.
 *
 * Each module's map is built by itself, so a link to another module's data or screen is written with the id its author
 * EXPECTED and marked "unresolved": true. This tool:
 *   1. applies a rename list (expected id → real id), when given;
 *   2. clears the mark on every link whose two ends now exist;
 *   3. lists what is still unresolved, each with the closest real ids in the target module, for a person to settle.
 *
 *   node map-resolve.cjs --pack <PACK>                       report only, changes nothing
 *   node map-resolve.cjs --pack <PACK> --apply               clear the marks that can be cleared
 *   node map-resolve.cjs --pack <PACK> --rename <file.json> --apply     { "expected/id": "real/id", ... } first
 *
 * Prints JSON: { files, links, renamed, cleared, still: [{ file, type, from, to, missing, candidates: [id...] }], byModule }
 * It never invents a link and never picks a candidate by itself.
 */
const fs = require('fs');
const path = require('path');

function args() {
  const out = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith('--')) out[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
  }
  return out;
}
function fail(msg) { process.stderr.write('map-resolve: ' + msg + '\n'); process.exit(1); }

const opt = args();
if (!opt.pack) fail('--pack <folder> is required');
const PACK = path.resolve(opt.pack);
const dir = path.join(PACK, 'product-map', 'modules');
if (!fs.existsSync(dir)) fail('no product-map/modules folder in ' + PACK);

const rename = opt.rename ? JSON.parse(fs.readFileSync(path.resolve(opt.rename), 'utf8')) : {};
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
const maps = files.map((f) => ({ file: f, json: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }));

const nodes = new Map(); // id → { module, type, name, keywords }
const moduleIds = new Set();
for (const m of maps) {
  moduleIds.add(m.json.module);
  for (const n of m.json.nodes || []) nodes.set(n.id, { module: m.json.module, type: n.type, name: n.name || '', keywords: n.keywords || [] });
}
const isGlobal = (id) => /^(persona|state)\//.test(id);
const exists = (id) => nodes.has(id) || moduleIds.has(id) || isGlobal(id);

const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 1).map((w) => w.replace(/s$/, ''));
function candidatesFor(id) {
  const [mod, type, ...rest] = id.split('/');
  const want = new Set(words(rest.join(' ')));
  const scored = [];
  for (const [nid, n] of nodes) {
    if (n.module !== mod) continue;
    if (type && n.type !== type) continue;
    const have = new Set([...words(nid.split('/').slice(2).join(' ')), ...words(n.name), ...n.keywords.flatMap(words)]);
    let score = 0;
    for (const w of want) if (have.has(w)) score++;
    if (score) scored.push([score / Math.max(1, want.size), nid]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1])).slice(0, 4).map((s) => s[1]);
}

let renamed = 0;
let cleared = 0;
let links = 0;
const still = [];
const byModule = {};
for (const m of maps) {
  let changed = false;
  for (const l of m.json.links || []) {
    links++;
    for (const end of ['from', 'to']) {
      if (l[end] && rename[l[end]]) { l[end] = rename[l[end]]; renamed++; changed = true; }
    }
    if (!l.unresolved) continue;
    const missing = ['from', 'to'].filter((end) => l[end] && !exists(l[end])).map((end) => l[end]);
    if (!missing.length) { delete l.unresolved; cleared++; changed = true; continue; }
    for (const id of missing) {
      const mod = id.split('/')[0];
      byModule[mod] = (byModule[mod] || 0) + 1;
      still.push({ file: m.file, type: l.type, from: l.from, to: l.to, missing: id, moduleBuilt: moduleIds.has(mod), candidates: moduleIds.has(mod) ? candidatesFor(id) : [] });
    }
  }
  if (changed && opt.apply) fs.writeFileSync(path.join(dir, m.file), JSON.stringify(m.json, null, 2) + '\n');
}

process.stdout.write(JSON.stringify({
  applied: !!opt.apply,
  files: files.length,
  links,
  renamed,
  cleared,
  stillUnresolved: still.length,
  byModule,
  still,
}, null, 2) + '\n');
