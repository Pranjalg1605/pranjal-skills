#!/usr/bin/env node
/* Puts the add-on in a folder that never moves, and keeps it current.
 *
 * The browser loads the add-on from one folder and remembers that folder. So the add-on is copied to a home that
 * stays put:   <your home folder>/.ruler-tool/addon
 * Run this again to update: it replaces the copy, and a browser that has it loaded restarts the add-on by itself
 * within a minute. Nothing here goes online or touches any project.
 *
 *   (no words)          copy or refresh the add-on, then say where it is and what to do next
 *   --steps             also print the four one-time steps for loading it into a browser
 *   --status            only say; change nothing
 *   --loaded "Chrome"   record that it has been loaded into that browser, so the steps are not shown again
 *   --quiet             copy or refresh, print nothing, never fail. This is what the skill runs by itself each time
 *                       Claude Code starts (hooks/hooks.json), so the add-on follows every update of the skill.
 *
 * RULER_HOME moves the home folder; RULER_SOURCE names another add-on folder to copy from (both for testing). */
const fs = require("fs");
const os = require("os");
const path = require("path");

const HOME = process.env.RULER_HOME || path.join(os.homedir(), ".ruler-tool");
const FROM = process.env.RULER_SOURCE || path.join(__dirname, "addon");
const TO = path.join(HOME, "addon");
const STATE = path.join(HOME, "state.json");
const args = process.argv.slice(2);
const json = (file) => { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return null; } };

/* run by itself at start-up: whatever goes wrong, say nothing and never hold Claude Code up */
const quiet = args.includes("--quiet");
if (quiet) process.on("uncaughtException", () => process.exit(0));

const fresh = json(path.join(FROM, "built.json"));
if (!fresh || !fresh.version) { if (quiet) process.exit(0); console.error("NO ADD-ON TO COPY: " + path.join(FROM, "built.json") + " is missing or unreadable. This copy is incomplete: fetch it again."); process.exit(1); }
const have = json(path.join(TO, "built.json"));
const update = json(path.join(FROM, "update.json")) || {};

let copy = "nothing changed (--status)";
if (!args.includes("--status")) {
  if (have && have.version === fresh.version && have.stamp === fresh.stamp) copy = "already current";
  else {
    fs.mkdirSync(TO, { recursive: true });
    const files = fs.readdirSync(FROM).filter((f) => fs.statSync(path.join(FROM, f)).isFile());
    /* built.json goes LAST: a loaded add-on restarts on it only once the folder holds the whole new build */
    for (const f of files.filter((n) => n !== "built.json")) fs.copyFileSync(path.join(FROM, f), path.join(TO, f));
    for (const f of fs.readdirSync(TO)) if (!files.includes(f)) fs.rmSync(path.join(TO, f), { force: true });
    fs.copyFileSync(path.join(FROM, "built.json"), path.join(TO, "built.json"));
    copy = have ? "updated from version " + have.version : "first copy";
  }
}
if (quiet) process.exit(0);

const at = args.indexOf("--loaded");
if (at !== -1) {
  const browser = args[at + 1] && !args[at + 1].startsWith("--") ? args[at + 1] : "a browser";
  fs.mkdirSync(HOME, { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify({ loaded: new Date().toISOString().slice(0, 10), browser }, null, 2) + "\n");
}
const state = json(STATE);
const loaded = !!(state && state.loaded);
const mac = process.platform === "darwin";

const say = (line = "") => console.log(line);
say("Ruler and Measure");
say("");
say("ADD-ON FOLDER: " + TO);
say("VERSION: " + fresh.version);
say("COPY: " + copy);
say("LOADED IN A BROWSER: " + (loaded ? "yes, since " + state.loaded + " (" + state.browser + ")" : "not confirmed yet"));
say("");
if (copy.startsWith("updated")) {
  say("NEXT: nothing to press. A browser that has the add-on loaded restarts it within a minute.");
  say("      Then reload the page you are measuring.");
}
if (copy === "already current" && !args.includes("--steps")) say("NEXT: nothing to do, this is the latest copy.");
if (args.includes("--steps") || (copy === "first copy" && !loaded)) {
  say("NEXT: load it into your browser, once (about a minute):");
  say("  1. Open  chrome://extensions   (Edge:  edge://extensions)");
  say("  2. Switch on Developer mode, top right, and leave it on");
  say("  3. Press \"Load unpacked\" and choose the folder above");
  say(mac ? "     (in the folder window press Cmd + Shift + G, paste the path, Enter, then Select)" : "     (paste the path into the folder window's address bar, then Select Folder)");
  say("  4. Reload your localhost page");
  say("");
  say("  Shift + R  rulers on or off          Alt + hover  size, spacing, colours");
  say("  Alt + click  fix a part              Esc  clear");
  say("  The add-on's icon in the toolbar opens its switches and the full list of keys.");
} else if (!loaded && !copy.startsWith("nothing")) {
  say("Not loaded into your browser yet? Add  --steps  to this line to see the four clicks.");
}
if (update.command) { say(""); say("TO UPDATE LATER: run this again:  " + update.command); }
