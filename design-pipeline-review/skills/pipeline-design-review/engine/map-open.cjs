'use strict';
/* map-open: lists every question the map still has for a designer, module by module.
 *
 *   node map-open.cjs --pack <pack>                       print a summary as JSON
 *   node map-open.cjs --pack <pack> --module <id>         one module only
 *   node map-open.cjs --pack <pack> --md <file.md>        also write a readable list for the designers
 *
 * A map module is built from the product's source, so it holds what the product does, not what was meant.
 * Where the source did not settle something, the builder wrote a plain question into the module's "open" list.
 * A designer reads the questions for their module once, answers them, and sets "confirmed": true (see
 * BUILDING-THE-PACK.md, step 7). This tool only gathers the questions: it changes no module file.
 *
 * The file given to --md must be inside the pack. The designer of each module comes from module-register.json
 * (null when the register does not say).
 */
const fs = require('fs');
const path = require('path');
const lib = require('./lib.cjs');

function gather(pack, only) {
  const reg = lib.tryReadJson(lib.packFile(pack, 'module-register.json'));
  const register = new Map();
  if (reg.ok && reg.value && Array.isArray(reg.value.modules)) {
    for (const m of reg.value.modules) if (m && typeof m.id === 'string') register.set(m.id, m);
  }
  const modules = [];
  const problems = [];
  for (const f of lib.listModuleFiles(pack)) {
    if (only && f.id !== only) continue;
    const read = lib.tryReadJson(f.abs);
    if (!read.ok || !read.value || typeof read.value !== 'object') { problems.push(f.file + ' could not be read.'); continue; }
    const data = read.value;
    const r = register.get(f.id) || null;
    const open = Array.isArray(data.open) ? data.open.filter((q) => typeof q === 'string' && q.trim()).map((q) => q.trim()) : [];
    modules.push({
      id: f.id,
      name: typeof data.name === 'string' && data.name ? data.name : f.id,
      area: typeof data.area === 'string' ? data.area : null,
      file: f.file,
      confirmed: data.confirmed === true,
      designer: r && typeof r.designer === 'string' && r.designer ? r.designer : null,
      status: r && typeof r.status === 'string' ? r.status : null,
      open,
    });
  }
  if (only && !modules.length && !problems.length) throw lib.problem('The map has no module called "' + only + '".');
  return { modules, problems };
}

function markdown(modules, built) {
  const total = modules.reduce((n, m) => n + m.open.length, 0);
  const lines = [];
  lines.push('# Questions the map still has for a designer', '');
  lines.push('Built ' + built + '. ' + total + ' question' + (total === 1 ? '' : 's') + ' across ' + modules.length + ' module' + (modules.length === 1 ? '' : 's') + '.', '');
  lines.push('Each module of the map was read from the product itself, so it records what the product does today.');
  lines.push('Where the product did not settle something, the question is listed here. A designer answers the');
  lines.push('questions for their module once. After that the module is marked confirmed and reviews can trust it.', '');
  lines.push('This file is written by a tool. Answer in the module file or tell the person who keeps the pack;');
  lines.push('edits made here are lost the next time the list is built.', '');
  lines.push('| Module | Area | Designer | Status | Confirmed | Questions |', '|---|---|---|---|---|---|');
  for (const m of modules) {
    lines.push('| ' + [m.name, m.area || '-', m.designer || 'Not assigned', m.status || '-', m.confirmed ? 'Yes' : 'No', String(m.open.length)].join(' | ') + ' |');
  }
  for (const m of modules) {
    lines.push('', '---', '', '## ' + m.name, '');
    lines.push('Designer: ' + (m.designer || 'not assigned') + ' · ' + (m.confirmed ? 'confirmed' : 'not confirmed yet') + ' · `' + m.file + '`', '');
    if (!m.open.length) { lines.push('No open questions.'); continue; }
    m.open.forEach((q, i) => lines.push((i + 1) + '. ' + q.replace(/\s*\n\s*/g, ' ')));
  }
  return lines.join('\n') + '\n';
}

if (require.main === module) {
  lib.run(() => {
    const args = lib.parseArgs();
    const pack = lib.resolvePack(args);
    const only = typeof args.module === 'string' ? args.module : null;
    const { modules, problems } = gather(pack, only);
    let wrote = null;
    if (args.md) {
      if (args.md === true) throw lib.problem('--md needs a file name, for example --md OPEN-QUESTIONS.md');
      const file = path.resolve(pack, String(args.md));
      lib.assertInside(pack, file, 'The file for --md');
      lib.writeBytes(pack, file, Buffer.from(markdown(modules, lib.nowIso().slice(0, 10)), 'utf8'));
      wrote = lib.toPosix(path.relative(pack, file));
    }
    lib.print({
      ok: problems.length === 0,
      modules: modules.map((m) => ({ id: m.id, name: m.name, designer: m.designer, status: m.status, confirmed: m.confirmed, questions: m.open.length })),
      questions: modules.reduce((n, m) => n + m.open.length, 0),
      notConfirmed: modules.filter((m) => !m.confirmed).map((m) => m.id),
      wrote,
      problems,
    });
  });
}

module.exports = { gather, markdown };
