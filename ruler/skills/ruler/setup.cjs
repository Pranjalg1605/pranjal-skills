#!/usr/bin/env node
/* Puts the add-on in a folder that never moves, keeps it current, and switches this skill's tool on in it.
 *
 * One browser add-on carries two tools: the rulers (the "ruler" skill) and Alt inspecting (the "inspect" skill).
 * Each skill ships this same file and the same add-on. The browser loads the add-on from one folder and remembers
 * that folder, so the add-on is copied to a home that stays put:   <your home folder>/.ruler-tool/addon
 * A tool shows in the browser only while its skill is installed: this file keeps a note per skill, and writes
 * features.json into the add-on's folder from those notes. Nothing here goes online or touches any project.
 *
 *   --tool ruler|inspect  which skill is running this; its tool is switched on
 *   (nothing else)        copy or refresh the add-on, then say where it is and what to do next
 *   --steps               also print the four one-time steps for loading it into a browser
 *   --status              only say; change nothing
 *   --loaded "Chrome"     record that it has been loaded into that browser, so the steps are not shown again
 *   --quiet               copy or refresh, print nothing, never fail. This is what each skill runs by itself every
 *                         time Claude Code starts (hooks/hooks.json), so the add-on follows every update.
 *
 * RULER_HOME moves the home folder; RULER_SOURCE names another add-on folder to copy from (both for testing). */
const fs = require("fs");
const os = require("os");
const path = require("path");

const TOOLS = { ruler: "Ruler", inspect: "Inspect" };
const HOME = process.env.RULER_HOME || path.join(os.homedir(), ".ruler-tool");
const FROM = process.env.RULER_SOURCE || path.join(__dirname, "addon");
const TO = path.join(HOME, "addon");
const NOTES = path.join(HOME, "tools");
const STATE = path.join(HOME, "state.json");
const args = process.argv.slice(2);
const json = (file) => { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return null; } };
const valueOf = (flag) => { const at = args.indexOf(flag); return at !== -1 && args[at + 1] && !args[at + 1].startsWith("--") ? args[at + 1] : null; };
const laterThan = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 4; i += 1) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

/* run by itself at start-up: whatever goes wrong, say nothing and never hold Claude Code up */
const quiet = args.includes("--quiet");
if (quiet) process.on("uncaughtException", () => process.exit(0));
const looking = args.includes("--status");
const tool = valueOf("--tool");
if (tool && !TOOLS[tool]) { if (quiet) process.exit(0); console.error("UNKNOWN TOOL: --tool takes ruler or inspect"); process.exit(1); }

const fresh = json(path.join(FROM, "built.json"));
if (!fresh || !fresh.version) { if (quiet) process.exit(0); console.error("NO ADD-ON TO COPY: " + path.join(FROM, "built.json") + " is missing or unreadable. This copy is incomplete: fetch it again."); process.exit(1); }
const have = json(path.join(TO, "built.json"));
const update = json(path.join(FROM, "update.json")) || {};

/* ── which tools are switched on: one note per installed skill ──
 * A note names the folder its skill runs from. A skill that has been removed leaves a note whose folder is gone,
 * and that note is dropped here. No notes at all (the add-on used without the skills) means both tools. */
if (tool && !looking) {
  fs.mkdirSync(NOTES, { recursive: true });
  fs.writeFileSync(path.join(NOTES, tool + ".json"), JSON.stringify({ root: __dirname, version: fresh.version, seen: new Date().toISOString() }, null, 2) + "\n");
}
const on = {};
let notes = 0;
for (const name of Object.keys(TOOLS)) {
  const file = path.join(NOTES, name + ".json");
  const note = json(file);
  const there = !!note && !!note.root && fs.existsSync(path.join(note.root, "setup.cjs"));
  if (note && !there && !looking) fs.rmSync(file, { force: true });
  if (there) notes += 1;
  on[name] = there;
}
const features = notes ? JSON.stringify(on, null, 2) + "\n" : null;
const featuresFile = path.join(TO, "features.json");
const hadFeatures = fs.existsSync(featuresFile) ? fs.readFileSync(featuresFile, "utf8") : null;
const putFeatures = () => { if (features && features !== hadFeatures && fs.existsSync(TO)) fs.writeFileSync(featuresFile, features); };

/* ── the copy: the newer build wins ──
 * Two skills carry the add-on and may be a version apart for a moment; the older one never overwrites the newer. */
let copy = "nothing changed (--status)";
if (!looking) {
  const same = have && have.version === fresh.version && have.stamp === fresh.stamp;
  if (same) copy = "already current";
  else if (have && laterThan(have.version, fresh.version)) copy = "kept version " + have.version + ", which is newer than this skill's " + fresh.version;
  else {
    fs.mkdirSync(TO, { recursive: true });
    const files = fs.readdirSync(FROM).filter((f) => fs.statSync(path.join(FROM, f)).isFile());
    /* built.json goes LAST: a loaded add-on restarts on it only once the folder holds the whole new build */
    for (const f of files.filter((n) => n !== "built.json")) fs.copyFileSync(path.join(FROM, f), path.join(TO, f));
    for (const f of fs.readdirSync(TO)) if (!files.includes(f) && f !== "features.json") fs.rmSync(path.join(TO, f), { force: true });
    putFeatures();
    fs.copyFileSync(path.join(FROM, "built.json"), path.join(TO, "built.json"));
    copy = have ? "updated from version " + have.version : "first copy";
  }
  putFeatures();
}
if (quiet) process.exit(0);

if (args.includes("--loaded")) {
  fs.mkdirSync(HOME, { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify({ loaded: new Date().toISOString().slice(0, 10), browser: valueOf("--loaded") || "a browser" }, null, 2) + "\n");
}
const state = json(STATE);
const loaded = !!(state && state.loaded);
const mac = process.platform === "darwin";
const shown = notes ? Object.keys(TOOLS).filter((name) => on[name]) : Object.keys(TOOLS);
const before = (() => { try { return hadFeatures ? JSON.parse(hadFeatures) : null; } catch { return null; } })();
const justOn = !!tool && !looking && !!features && features !== hadFeatures && !!before && before[tool] === false;
const holds = have && copy.startsWith("kept") ? have.version : fresh.version;

const say = (line = "") => console.log(line);
say("Ruler and Inspect");
say("");
say("ADD-ON FOLDER: " + TO);
say("VERSION: " + holds);
say("COPY: " + copy);
say("TOOLS SWITCHED ON: " + shown.map((name) => TOOLS[name]).join(", ") + (notes ? "" : " (both: no skill has claimed the add-on)"));
say("LOADED IN A BROWSER: " + (loaded ? "yes, since " + state.loaded + " (" + state.browser + ")" : "not confirmed yet"));
say("");
if (copy.startsWith("updated")) {
  say("NEXT: nothing to press. A browser that has the add-on loaded restarts it within a minute.");
  say("      Then reload the page you are working on.");
} else if (justOn) {
  say("NEXT: reload the page you are working on. " + TOOLS[tool] + " is now switched on in the add-on;");
  say("      there is nothing new to load into the browser.");
} else if ((copy === "already current" || copy.startsWith("kept")) && !args.includes("--steps")) say("NEXT: nothing to do, this is the latest copy.");
if (args.includes("--steps") || (copy === "first copy" && !loaded)) {
  say("NEXT: load it into your browser, once (about a minute):");
  say("  1. Open  chrome://extensions   (Edge:  edge://extensions)");
  say("  2. Switch on Developer mode, top right, and leave it on");
  say("  3. Press \"Load unpacked\" and choose the folder above");
  say(mac ? "     (in the folder window press Cmd + Shift + G, paste the path, Enter, then Select)" : "     (paste the path into the folder window's address bar, then Select Folder)");
  say("  4. Reload your localhost page");
  say("");
  if (shown.includes("ruler")) say("  Shift + R  rulers on or off          Drag from a ruler  pulls out a guide");
  if (shown.includes("inspect")) say("  Alt + hover  size, spacing, colours  Alt + click  fix a part");
  say("  Esc  clear");
  say("  The add-on's icon in the toolbar opens its switches and the full list of keys.");
} else if (!loaded && !copy.startsWith("nothing")) {
  say("Not loaded into your browser yet? Add  --steps  to this line to see the four clicks.");
}
if (update.command) { say(""); say("TO UPDATE LATER: run this again:  " + update.command); }
