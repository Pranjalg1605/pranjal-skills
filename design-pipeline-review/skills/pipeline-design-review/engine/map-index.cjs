'use strict';
/* map-index: reads every module file of the product map and writes product-map/index.json.
 *
 *   node map-index.cjs --pack <pack>            write the index, print a summary
 *   node map-index.cjs --pack <pack> --dry      print the summary only, write nothing
 *
 * The index is what lets a review open only the part of the map it needs. It holds, per the contract:
 *   built, modules {id: {file, name, area, nodes, links}}, nodes {id: {module, type, name, file}},
 *   keywords {word: [node ids]}, unresolved [links marked unresolved], problems [texts]
 * and three additions the search needs (a reader that does not know them can ignore them):
 *   files {file: {module, mtimeMs, size}}   every module file read, so a search can tell the index is out of date
 *   globals                      the persona and state nodes the links use (they live in no module file)
 *   linkFiles {id: [module ids]} the OTHER module files that hold a link touching this id, so a search can find a
 *                                link written from the far side without opening every file
 *
 * Problems reported: a module file that does not parse or names another module, duplicate ids, a node filed under
 * the wrong module, an unknown link type, a link to or from an id that does not exist and is not marked unresolved,
 * a persona that is not one of the product's, and entered data that no entered-in link accounts for.
 * This script reports; it never repairs a module file.
 */
const fs = require('fs');
const lib = require('./lib.cjs');

/** The persona nodes this product has, from pack.json (base + others, without the "-admin" ending). null = cannot tell. */
function productPersonas(pack) {
  const read = lib.tryReadJson(lib.packFile(pack, 'pack.json'));
  if (!read.ok || !read.value) return null;
  const keys = [read.value.basePersona].concat(Array.isArray(read.value.otherPersonas) ? read.value.otherPersonas : []).filter((k) => typeof k === 'string' && k);
  if (!keys.length) return null;
  return keys.map((k) => 'persona/' + k.replace(/-admin$/, ''));
}

function build(pack) {
  const files = lib.listModuleFiles(pack);
  const problems = [];
  const modules = {};
  const nodes = {};
  const loaded = []; // { id, file, data }
  const fileInfo = {}; // file -> { module, mtimeMs, size }: what the index was built from
  const seenAt = new Map(); // node id -> [files]

  for (const f of files) {
    const stat = fs.statSync(f.abs);
    fileInfo[f.file] = { module: null, mtimeMs: Math.round(stat.mtimeMs), size: stat.size };
    const read = lib.tryReadJson(f.abs);
    if (!read.ok) { problems.push(`${f.file}: does not parse as JSON, so it is left out of the index (${read.error})`); continue; }
    const data = read.value;
    if (!data || typeof data !== 'object' || Array.isArray(data)) { problems.push(`${f.file}: is not a module object, so it is left out of the index`); continue; }
    let id = data.module;
    if (typeof id !== 'string' || !id) { problems.push(`${f.file}: has no "module" id; indexed under its file name "${f.id}"`); id = f.id; }
    else if (id !== f.id) problems.push(`${f.file}: says module "${id}" but the file is named "${f.id}.json"; the two must match`);
    if (modules[id]) { problems.push(`Duplicate module "${id}": ${modules[id].file} and ${f.file}; the second is left out of the index`); continue; }
    fileInfo[f.file].module = id;
    const nodeList = Array.isArray(data.nodes) ? data.nodes : [];
    const linkList = Array.isArray(data.links) ? data.links : [];
    if (!Array.isArray(data.nodes)) problems.push(`${f.file}: "nodes" is not a list`);
    if (!Array.isArray(data.links)) problems.push(`${f.file}: "links" is not a list`);
    modules[id] = { file: f.file, name: typeof data.name === 'string' ? data.name : id, area: typeof data.area === 'string' ? data.area : null, nodes: nodeList.length, links: linkList.length };
    loaded.push({ id, file: f.file, data, nodeList, linkList });

    nodeList.forEach((n, i) => {
      if (!n || typeof n !== 'object' || typeof n.id !== 'string' || !n.id) { problems.push(`${f.file}: node ${i} has no id`); return; }
      if (!seenAt.has(n.id)) seenAt.set(n.id, []);
      seenAt.get(n.id).push(f.file);
      if (!n.id.startsWith(id + '/')) problems.push(`${f.file}: node "${n.id}" is not under its module; its id must start with "${id}/"`);
      else if (n.type && n.id.split('/')[1] !== n.type) problems.push(`${f.file}: node "${n.id}" says type "${n.type}" but its id says "${n.id.split('/')[1]}"`);
      if (!nodes[n.id]) nodes[n.id] = { module: id, type: n.type || null, name: typeof n.name === 'string' ? n.name : n.id, file: f.file };
    });
  }

  for (const [id, where] of seenAt) {
    if (where.length < 2) continue;
    const places = [...new Set(where)];
    problems.push(`Duplicate id "${id}": ${places.length === 1 ? `${where.length} times in ${places[0]}` : 'in ' + places.join(' and ')}. An id names one thing; the first is the one indexed.`);
  }

  /* keywords: lower-cased words from each node's name and keywords */
  const keywords = {};
  for (const m of loaded) {
    const done = new Set();
    for (const n of m.nodeList) {
      if (!n || typeof n.id !== 'string' || done.has(n.id) || !nodes[n.id] || nodes[n.id].file !== m.file) continue;
      done.add(n.id);
      for (const w of new Set(lib.nodeWords(n))) {
        if (lib.STOP_WORDS.has(w)) continue;
        if (!Object.prototype.hasOwnProperty.call(keywords, w)) keywords[w] = [];
        keywords[w].push(n.id);
      }
    }
  }
  const sortedKeywords = {};
  for (const w of Object.keys(keywords).sort()) sortedKeywords[w] = keywords[w].sort();

  /* links: unknown ends, unresolved marks, which other file touches which id, entered-in coverage */
  const personas = productPersonas(pack);
  const known = (id) => typeof id === 'string' && (Object.prototype.hasOwnProperty.call(nodes, id) || Object.prototype.hasOwnProperty.call(modules, id) || lib.isGlobalNode(id));
  const ownerOf = (id) => (nodes[id] ? nodes[id].module : modules[id] ? id : null);
  const unresolved = [];
  const globals = {};
  const linkFiles = {};
  const enteredIn = new Set();
  const touch = (id, moduleId) => {
    if (typeof id !== 'string' || !id) return;
    if (lib.isGlobalNode(id)) { if (!globals[id]) globals[id] = { type: id.split('/')[0], links: 0 }; globals[id].links++; }
    if (ownerOf(id) === moduleId) return; // its own file: a search opens that one anyway
    if (!linkFiles[id]) linkFiles[id] = [];
    if (!linkFiles[id].includes(moduleId)) linkFiles[id].push(moduleId);
  };

  for (const m of loaded) {
    m.linkList.forEach((l, i) => {
      const at = `${m.file}, link ${i}`;
      if (!l || typeof l !== 'object') { problems.push(`${at}: is not a link object`); return; }
      const arrow = `${l.from} --${l.type}--> ${l.type === 'expires-after' && l.to === undefined ? (typeof l.days === 'number' ? `${l.days} days` : 'no fixed number of days') : l.to}`;
      if (!lib.LINK_TYPES.includes(l.type)) problems.push(`${at}: unknown link type "${l.type}" (${arrow}). The types are ${lib.LINK_TYPES.join(', ')}.`);
      const ends = [['from', l.from]];
      if (!(l.type === 'expires-after' && l.to === undefined)) ends.push(['to', l.to]);
      const missing = [];
      for (const [side, id] of ends) {
        if (typeof id !== 'string' || !id) { problems.push(`${at}: has no "${side}" (${arrow})`); continue; }
        if (lib.isPersonaNode(id) && personas && !personas.includes(id)) problems.push(`${at}: "${id}" is not one of this product's personas (${personas.join(', ')}) (${arrow})`);
        if (!known(id)) missing.push(id);
        touch(id, m.id);
      }
      if (l.unresolved === true) unresolved.push(Object.assign({}, l, { module: m.id, file: m.file, index: i, missing, settled: missing.length === 0 }));
      else for (const id of missing) problems.push(`Link to an unknown id "${id}": ${arrow} (${at}). If another module will own it, mark the link "unresolved": true; otherwise fix the id.`);
      if (l.type === 'entered-in' && typeof l.from === 'string') enteredIn.add(l.from);
    });
  }

  for (const m of loaded) {
    const done = new Set();
    for (const n of m.nodeList) {
      if (!n || typeof n.id !== 'string' || done.has(n.id)) continue;
      done.add(n.id);
      if (n.type === 'data' && n.origin === 'entered' && !enteredIn.has(n.id)) {
        problems.push(`Entered data with no entered-in link: "${n.id}" (${m.file}). Say where a person types or picks it, or set its origin to sample-only or unknown and note it under "open".`);
      }
    }
  }

  const sortedLinkFiles = {};
  for (const id of Object.keys(linkFiles).sort()) sortedLinkFiles[id] = linkFiles[id].sort();
  const sortedGlobals = {};
  for (const id of Object.keys(globals).sort()) sortedGlobals[id] = globals[id];

  const index = { built: lib.nowIso(), modules, nodes, keywords: sortedKeywords, unresolved, problems, globals: sortedGlobals, linkFiles: sortedLinkFiles, files: fileInfo };
  return { index, loaded };
}

/** Why the written index no longer matches the module files on disk (one added, removed or changed); null when it does. */
function isStale(pack, index) {
  if (!index || typeof index !== 'object' || !index.modules || !index.nodes || !index.keywords) return 'the index is not in the expected shape';
  if (!index.files || typeof index.files !== 'object') return 'the index does not record which files it was built from';
  const left = new Set(Object.keys(index.files));
  for (const f of lib.listModuleFiles(pack)) {
    const was = index.files[f.file];
    if (!was) return `${f.file} was added after the index was built`;
    const stat = fs.statSync(f.abs);
    if (was.mtimeMs !== Math.round(stat.mtimeMs) || was.size !== stat.size) return `${f.file} changed after the index was built`;
    left.delete(f.file);
  }
  if (left.size) return `${[...left][0]} is in the index but no longer on disk`;
  return null;
}

function summary(index, written) {
  return {
    written,
    built: index.built,
    modules: Object.keys(index.modules).length,
    nodes: Object.keys(index.nodes).length,
    keywords: Object.keys(index.keywords).length,
    links: Object.values(index.modules).reduce((n, m) => n + m.links, 0),
    unresolvedCount: index.unresolved.length,
    unresolvedSettled: index.unresolved.filter((l) => l.settled).length,
    problemCount: index.problems.length,
    problems: index.problems,
    unresolved: index.unresolved.map((l) => ({ from: l.from, type: l.type, to: l.to, file: l.file, missing: l.missing, settled: l.settled })),
  };
}

if (require.main === module) {
  lib.run(() => {
    const args = lib.parseArgs();
    const pack = lib.resolvePack(args);
    const { index } = build(pack);
    let written = null;
    if (!args.dry) {
      const file = lib.packFile(pack, 'product-map', 'index.json');
      lib.writeJson(pack, file, index);
      written = 'product-map/index.json';
    }
    lib.print(summary(index, written));
  });
}

module.exports = { build, isStale, productPersonas };
