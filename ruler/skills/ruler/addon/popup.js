/* The add-on's small window: a switch for each tool whose skill is installed, and the list of keys. It only talks
 * to the tool on the tab in front (ruler.js answers messages marked to: "ruler-tool"). */
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/;
const el = (id) => document.getElementById(id);
const switches = { ruler: el("ruler"), measure: el("measure") };
let tabId = null;

const send = (extra) => new Promise((done) => {
  if (tabId === null) { done(null); return; }
  chrome.tabs.sendMessage(tabId, { to: "ruler-tool", ...extra }, (answer) => { void chrome.runtime.lastError; done(answer || null); });
});
const say = (text) => { el("note").textContent = text; el("note").hidden = !text; };

/* Only the tools whose skills are installed are shown: features.json in this folder, written by each skill's
 * setup.cjs. No file (a copy loaded straight from the skill's own folder) means both. */
let can = { ruler: true, inspect: true };
const NONE = "No tool is switched on. Install the ruler or the inspect skill, then start Claude Code once.";
const fit = () => {
  for (const node of document.querySelectorAll("[data-tool]")) node.hidden = !can[node.dataset.tool];
  const missing = Object.keys(can).filter((tool) => !can[tool]);
  el("more").hidden = missing.length !== 1;
  if (missing.length === 1) el("more").textContent = missing[0] === "ruler" ? "Rulers and guides come with the ruler skill." : "Size, spacing and colours with Alt come with the inspect skill.";
  if (missing.length === 2) say(NONE);
};
const fitted = (async () => {
  try { const f = await (await fetch("features.json", { cache: "no-store" })).json(); can = { ruler: f.ruler !== false, inspect: f.inspect !== false }; } catch { /* no file: both */ }
  fit();
})();
const show = (state) => {
  const usable = !!state && !state.builtIn;
  for (const [name, button] of Object.entries(switches)) {
    button.disabled = !usable;
    button.setAttribute("aria-checked", String(!!state && !!state[name] && usable));
  }
};

for (const [name, button] of Object.entries(switches)) {
  button.addEventListener("click", async () => {
    const next = button.getAttribute("aria-checked") !== "true";
    const state = await send({ set: name, on: next });
    if (state) show(state);
  });
}

el("version").textContent = "Version " + chrome.runtime.getManifest().version;
/* a newer build waiting in the folder is picked up now (worker.js restarts the add-on; this window then closes) */
try { chrome.runtime.sendMessage({ to: "ruler-worker" }, () => { void chrome.runtime.lastError; }); } catch { /* no worker: nothing to ask */ }

/* a newer version published: read the public address in update.json and, when it is ahead of the one running,
 * show the one line that fetches it. Offline, or nothing published yet: the panel simply stays hidden. */
const laterThan = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 4; i += 1) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
(async () => {
  try {
    const update = await (await fetch("update.json", { cache: "no-store" })).json();
    if (!update.check) return;
    const latest = await (await fetch(update.check, { cache: "no-store" })).json();
    const out = !!latest.addonVersion && laterThan(latest.addonVersion, chrome.runtime.getManifest().version);
    chrome.action.setBadgeBackgroundColor({ color: "#0B6BCB" });
    chrome.action.setBadgeText({ text: out ? "NEW" : "" });
    if (!out) return;
    el("news-line").textContent = update.command;
    el("news").hidden = false;
  } catch { /* nothing to say */ }
})();
el("news-copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(el("news-line").textContent); el("news-copy").textContent = "Copied"; setTimeout(() => { el("news-copy").textContent = "Copy"; }, 2000); } catch { /* the line can still be selected by hand */ }
});

chrome.tabs.query({ active: true, currentWindow: true }, async ([tab]) => {
  tabId = tab ? tab.id : null;
  const state = await send({});
  show(state);
  await fitted;
  if (!can.ruler && !can.inspect) return;  // the note already says so
  if (state && state.builtIn) { say("This product carries its own copy of the tool. Use its own Ruler and Measure switches on this page."); return; }
  if (state) { say(""); return; }
  let host = null;
  try { host = new URL(tab.url).hostname; } catch { /* no address to read: a browser page */ }
  say(host !== null && LOCAL.test(host)
    ? "Reload this page once. It was open before the add-on was loaded or updated."
    : "The tool runs only on pages served from this computer (localhost).");
});
