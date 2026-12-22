#!/usr/bin/env node
/* Proves the add-on on one local page: loads the REAL add-on into a throwaway browser, opens the address, switches
 * the rulers on, inspects one part with Alt, and saves pictures to look at.
 *
 *   node check.cjs <address> [--tool ruler|inspect] [--out <folder>] [--dark] [--part "<css selector>"]
 *
 *   --tool      prove only the rulers, or only Alt inspecting (default: both)
 *   <address>   a page on this computer, e.g. http://localhost:5173/settings
 *   --out       where the pictures go (default: a new folder in the system's temp folder; its path is printed)
 *   --dark      ask the page for its dark look through the system setting (a product with its own theme switch
 *               needs that switched by hand first: say so instead of trusting this flag)
 *   --part      what to inspect (default: the first button on the page, else the first heading)
 *
 * The browser driver (Playwright) is looked for in this order: RULER_PLAYWRIGHT, the folder this is run from
 * (its scripts/browser.cjs helper, then its node_modules), any folder listed one per line in
 * <home>/.ruler-tool/playwright.txt, then anything installed for every project. Run it from a product folder that
 * has one; if none is found it says so and stops. */
const fs = require("fs");
const os = require("os");
const path = require("path");

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };
const url = args.find((a) => /^https?:\/\//.test(a));
if (!url) { console.error("Give the page's address, e.g. node check.cjs http://localhost:5173/"); process.exit(2); }
const ADDON = path.join(__dirname, "addon");
const only = flag("--tool");
const doRuler = only !== "inspect";
const doInspect = only !== "ruler";
const OUT = flag("--out") || fs.mkdtempSync(path.join(os.tmpdir(), "ruler-check-shots-"));
const KNOWN = (() => { try { return fs.readFileSync(path.join(process.env.RULER_HOME || path.join(os.homedir(), ".ruler-tool"), "playwright.txt"), "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean); } catch { return []; } })();

function driver() {
  const tries = [];
  if (process.env.RULER_PLAYWRIGHT) tries.push(() => ({ chromium: require(process.env.RULER_PLAYWRIGHT).chromium, options: {} }));
  for (const dir of [process.cwd(), ...KNOWN]) {
    tries.push(() => { const H = require(path.join(dir, "scripts", "browser.cjs")); return { chromium: (H.playwright || H.module || H).chromium || H.chromium, options: H.launchOptions ? H.launchOptions() : {} }; });
    tries.push(() => ({ chromium: require(path.join(dir, "node_modules", "playwright")).chromium, options: {} }));
  }
  tries.push(() => ({ chromium: require("playwright").chromium, options: {} }));
  for (const t of tries) { try { const d = t(); if (d.chromium) return d; } catch { /* next */ } }
  return null;
}

(async () => {
  const d = driver();
  if (!d) { console.error("NO BROWSER DRIVER: Playwright was not found from this folder. Run this from a product folder that has it, or set RULER_PLAYWRIGHT."); process.exit(2); }
  if (!fs.existsSync(path.join(ADDON, "manifest.json"))) { console.error("The add-on is not built: run node build.cjs first."); process.exit(2); }
  fs.mkdirSync(OUT, { recursive: true });
  const lines = [];
  const say = (pass, what, extra) => lines.push((pass ? "PASS " : "FAIL ") + what + (extra ? "  [" + extra + "]" : ""));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "ruler-check-"));
  const ctx = await d.chromium.launchPersistentContext(profile, {
    ...d.options, headless: false,
    args: ["--headless=new", "--disable-extensions-except=" + ADDON, "--load-extension=" + ADDON],
    viewport: { width: 1440, height: 900 }, colorScheme: args.includes("--dark") ? "dark" : "light",
  });
  const errors = [];
  let failed = false;
  try {
    const pg = await ctx.newPage();
    pg.on("pageerror", (e) => errors.push(e.message));
    await pg.goto(url, { waitUntil: "load" });
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
    const own = await pg.evaluate(() => document.documentElement.hasAttribute("data-ruler-built-in"));
    if (own) lines.push("NOTE this product carries its own copy of the tool: the add-on stands down here, and the checks below read the product's copy");
    if (doRuler) {
    await pg.keyboard.press("Shift+R");
    await pg.waitForTimeout(300);
    const rulers = await pg.evaluate(() => { const r = document.querySelector(".mdt-ruler"); const t = document.querySelector(".mdt-ruler .rl-top"); return { layers: document.querySelectorAll(".mdt-ruler").length, top: t ? t.getBoundingClientRect().height : 0, dark: !!r && (r.hasAttribute("data-rl-dark") || document.documentElement.getAttribute("data-theme") === "dark") }; });
    say(rulers.layers === 1 && rulers.top === 20, "Shift + R shows one set of rulers, 20 px", JSON.stringify(rulers));
    }
    const pick = flag("--part");
    const part = pick ? pg.locator(pick).first() : (await pg.locator("button:visible").count()) ? pg.locator("button:visible").first() : pg.locator("h1:visible, h2:visible, h3:visible").first();
    const box = await part.boundingBox().catch(() => null);
    if (!doInspect) { /* rulers only */ }
    else if (!box) say(false, "a part to inspect was found" + (pick ? " (" + pick + ")" : ""));
    else {
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await pg.mouse.move(x, y);
      await pg.keyboard.down("Alt");
      await pg.mouse.move(x + 1, y + 1);
      await pg.waitForTimeout(700);
      const card = await pg.evaluate(() => { const c = document.querySelector(".mdt-ruler .rl-card"); return c ? c.innerText.replace(/\s+/g, " ").slice(0, 300) : null; });
      say(!!card && /Size/.test(card), "Alt + hover shows the card", card || "no card");
      await pg.screenshot({ path: path.join(OUT, "measure.png") });
      await pg.keyboard.up("Alt");
      await pg.keyboard.press("Escape");
    }
    if (doRuler) {
      await pg.screenshot({ path: path.join(OUT, "rulers.png") });
      await pg.keyboard.press("Shift+R");
      await pg.waitForTimeout(200);
      say((await pg.locator(".mdt-ruler .rl-top").count()) === 0, "Shift + R again hides the rulers");
    }
    say(errors.length === 0, "the page raised no errors", errors.join(" | ").slice(0, 300));
  } catch (e) { failed = true; lines.push("CRASH " + String(e.message).split("\n")[0]); }
  await ctx.close();
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* the system clears it later */ }
  console.log(lines.join("\n"));
  console.log("PICTURES: " + OUT + " (" + [doRuler && "rulers.png", doInspect && "measure.png"].filter(Boolean).join(", ") + ") - open them and look before saying it works");
  process.exit(failed || lines.some((l) => l.startsWith("FAIL")) ? 1 : 0);
})();
