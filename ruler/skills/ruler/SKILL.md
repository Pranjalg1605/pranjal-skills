---
name: ruler
description: A measuring tool over any product you run on your own computer (localhost). Rulers and guides with Shift + R; hold Alt for a part's size, spacing, radius, colour names and its states (Default / Hover / Active / Focused / Disabled). It is a small browser add-on that this skill sets up from a folder on your computer, so it works on every localhost page and nothing is added to the product's files. Use when someone runs /ruler, asks to set the ruler or measuring tool up, says Shift + R or Alt measuring is missing or not working, or has just updated this skill.
---

# /ruler — rulers and measuring over any product you run locally

A design tool's rulers, guides and measuring, laid over the real running product, so alignment, spacing and colours
can be checked on the real thing. It comes as a small browser add-on. This skill puts the add-on in a folder on the
person's computer, tells them how to load it once, and keeps it current after every update of the skill.

Nothing is installed from a store, nothing is sent anywhere, and no product's files are touched. The add-on only
runs on pages whose address starts with `localhost`.

The person may be a designer who does not read code. Speak plainly: "the add-on", "the rulers", "the card".

## Every time /ruler runs: start here

Run this in this skill's base directory, and read what it prints:

```
node setup.cjs
```

| It prints | What to do |
|---|---|
| `COPY: first copy` and `LOADED IN A BROWSER: not confirmed yet` | Give the one-time steps below, with the `ADD-ON FOLDER` it printed. |
| `COPY: updated from version …` | Tell them: the tool was updated to the new version; the add-on restarts itself within a minute; then reload the page they are measuring. Nothing to press. |
| `COPY: already current` and loaded | Tell them it is set up and current, and show the keys. |
| `COPY: already current`, loaded `not confirmed yet` | Ask whether Shift + R works on a local page. If yes, record it (below). If no, give the one-time steps. |
| `NO ADD-ON TO COPY` | The skill's folder is incomplete: update or reinstall the skill. |

When they say it works, record it so the steps are not repeated: `node setup.cjs --loaded "Chrome"` (or the browser
they named).

## The one-time steps (theirs to do, about a minute)

Say these as a numbered list, with the real folder from `ADD-ON FOLDER`:

1. In Chrome, type `chrome://extensions` in the address bar and press Enter. (Edge: `edge://extensions`. Brave and
   Arc work the same way.)
2. Switch on **Developer mode**, top right of that page, and leave it on. The browser switches off every add-on
   loaded from a folder the moment Developer mode goes off.
3. Press **Load unpacked** and choose the add-on folder.
   Windows: paste the folder's path into the folder window's address bar, then Select Folder.
   Mac: press Cmd + Shift + G in the folder window, paste the path, press Enter, then Select.
4. Reload any localhost page that was already open. Shift + R and Alt now work there.
5. Optional: the puzzle-piece button in the toolbar, then the pin beside "Ruler and Measure", keeps its icon in view.

Never do these steps for them by driving their browser, and never change their browser's settings.

## The keys

| Key | What happens |
|---|---|
| Shift + R | Rulers on or off. Switching off clears the guides. |
| Drag from a ruler | Pulls out a guide. Click it (turns blue), Backspace or Delete removes it; double-click the corner square clears all. |
| Alt + hover | The part under the pointer: its size, its spacing to the box it sits in, and a card with radius and colours (palette name + hex). |
| Alt + click | Fixes the part. Hover another for the distance between the two. Letting go of Alt keeps it on screen for a screenshot. |
| Alt + H | Keeps measuring on with no key held. Alt + H or Esc lets go. |
| Alt + Up / Down | Steps out to the surrounding box, and back in. |
| Left / Right, or the tabs on the card | Switches the state shown: Default, Hover, Active, Focused, Disabled. |
| Click a colour row on a fixed card | Copies "Name #HEX". |
| Esc | Clears what is on screen. |

On a Mac, Alt is the Option key.

The two switches (Ruler, Measure) are in the add-on's own small window: a click on its icon in the browser's toolbar.
Measure is on unless switched off; Ruler is off until asked. Both are remembered per product address.

## Getting updates

Nothing to do once the switch below is on. The tool is changed in one place and arrives here through updates of
this skill. Each time Claude Code starts, the skill quietly refreshes the add-on's folder, and the loaded add-on
restarts itself within a minute. Then reload the page being measured.

For the skill itself to update without being asked, the library it was installed from needs auto-update switched
on, once: type `/plugin`, open the **Marketplaces** tab, choose the library, and turn auto-update on. A new version
is then fetched in the background and used from the next time Claude Code starts. With the switch off, update the
library by hand from that same tab.

If the add-on still shows an old version, run `/ruler` once: `setup.cjs` does the same refresh and says what it did.

The version at the bottom of the add-on's small window (year.month.day.minute) says which build the browser is
running. `node setup.cjs --status` says which build the folder holds.

Do not edit the files in `addon/` or in the add-on's folder: the next update replaces them. A wish or a fault goes
to whoever shared the skill with you.

## Proving it on a product

When they ask whether it works on a product, or say it does not:

1. Find the product's local address: a dev server already running. Ask only if none can be found. Never start a
   second copy of a server that is already up.
2. From the product's folder: `node "<this skill's base directory>/check.cjs" <address> --out "<a scratch folder>"`
3. Open `rulers.png` and `measure.png` and LOOK at them. Report what the lines say and what the pictures show.

The check needs Playwright in the product's folder. If it prints NO BROWSER DRIVER, say so and ask them to try
Shift + R on the page themselves instead. A page that needs signing in shows its sign-in page: say that, and never
type credentials. The check uses a throwaway browser: it proves the add-on, not their own browser.

## A product that carries its own copy

A product can have the tool built in. It then sets `data-ruler-built-in` on its `<html>` element while its copy runs,
and the add-on stands down on that page (its small window says so). Use that product's own switches there.

## What it cannot do

- **Only localhost pages.** Not a file opened from disk, not a deployed site.
- **Not inside an embedded frame.** In Storybook, open the story in its own tab.
- **Colour names are Tailwind 3.4's**, plus one extra step, Zinc 925. A colour outside that palette reads
  "Off palette, near …" with the nearest step; the hex is always exact.
- **A state painted by a script** (a menu row highlighted by code) shows only as it stands; states drawn by the
  page's styles are all read.
- **Chrome, Edge and other Chromium browsers only.**

## When it does not work

| What they see | Likely cause | What to do |
|---|---|---|
| Nothing on any product | Not loaded, or switched off on its card | The one-time steps; check the card's own on/off switch at `chrome://extensions` |
| Nothing on a page that was already open | The page predates the load or an update | Reload the page (the add-on's window says this too) |
| Old behaviour after an update | The skill has not updated yet, or Claude Code has not been restarted since it did | Check auto-update is on for the library (`/plugin`, Marketplaces tab); restart Claude Code; run `/ruler`; reload the page |
| Shift + R does nothing | The cursor is in a text field, or the product uses the same key | Click an empty spot first; otherwise use the Ruler switch in the add-on's window |
| Rulers but no Alt measuring | Measure is switched off in the add-on's window | Switch it on |
| "This product carries its own copy" | The product has the tool built in | Use that product's own switches |
| "Load unpacked" says the folder has no manifest | The wrong folder was chosen | Choose the folder named `addon` that `setup.cjs` printed |
| The add-on shows as Off and its switch is greyed out | Developer mode was switched off | Switch Developer mode on again at `chrome://extensions`; the add-on comes back |
| The browser warns about developer-mode add-ons at start-up | Normal for an add-on loaded from a folder | Dismiss it; the add-on stays on |
