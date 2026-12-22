/* Three jobs.
 *
 * 0. Which tools are switched on: one add-on carries the rulers and Alt inspecting, and each shows only while its
 *    skill is installed. The skills' setup.cjs writes features.json into this folder; a page asks as it loads.
 *
 * 1. A newer build in this folder: when the files here are replaced, the add-on restarts itself, so nobody has to
 *    press a reload button. It looks once a minute, when the browser starts, when a local page loads and when the
 *    add-on's small window opens.
 * 2. A newer version published: a few times a day it asks the address in update.json which version is the latest
 *    and, when that is newer than the one running, puts NEW on the add-on's icon. The small window then shows the
 *    one line that fetches it. Nothing about the person or their work is sent; it is a plain read of a public page. */
const BUILD = "ruler-new-build";
const NEWS = "ruler-newer-version";
const laterThan = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 4; i += 1) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
const local = async (file) => (await fetch(chrome.runtime.getURL(file), { cache: "no-store" })).json();

async function check() {
  try {
    const built = await local("built.json");
    const onDisk = await local("manifest.json");
    const running = chrome.runtime.getManifest().version;
    /* restart only when the folder holds one whole newer build: never in the middle of a copy */
    if (built.version && built.version === onDisk.version && built.version !== running) chrome.runtime.reload();
  } catch { /* mid-copy or unreadable: the next look tries again */ }
}

async function news() {
  try {
    const update = await local("update.json");
    if (!update.check) return;
    const latest = await (await fetch(update.check, { cache: "no-store" })).json();
    const out = !!latest.addonVersion && laterThan(latest.addonVersion, chrome.runtime.getManifest().version);
    chrome.action.setBadgeBackgroundColor({ color: "#0B6BCB" });
    chrome.action.setBadgeText({ text: out ? "NEW" : "" });
  } catch { /* offline, or nothing published yet: say nothing */ }
}

chrome.alarms.get(BUILD, (alarm) => { if (!alarm) chrome.alarms.create(BUILD, { periodInMinutes: 1 }); });
chrome.alarms.get(NEWS, (alarm) => { if (!alarm) chrome.alarms.create(NEWS, { periodInMinutes: 360 }); });
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === BUILD) check(); if (alarm.name === NEWS) news(); });
chrome.runtime.onStartup.addListener(() => { check(); news(); });
chrome.runtime.onInstalled.addListener(news);
/* no file (a copy loaded straight from the skill's own folder) or an unreadable one: both tools */
async function tools() {
  try { const f = await local("features.json"); return { ruler: f.ruler !== false, inspect: f.inspect !== false }; }
  catch { return { ruler: true, inspect: true }; }
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.to !== "ruler-worker") return undefined;
  check();
  if (msg.ask !== "tools") return undefined;
  tools().then(reply);
  return true;  // the answer comes a moment later
});
check();
