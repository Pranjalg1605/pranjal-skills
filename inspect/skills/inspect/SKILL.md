---
name: inspect
description: Inspect any part of a product you run on your own computer (localhost). Hold Alt over a part for its size, its spacing to what surrounds it, its corner radius and its colours (palette name + hex), in each state (Default / Hover / Active / Focused / Disabled); Alt + click one part and hover another for the distance between them. It is a small browser add-on that this skill sets up from a folder on your computer, so it works on every localhost page and nothing is added to the product's files. Use when someone runs /inspect, asks to inspect or measure a part, its spacing or its colours on a running product, says Alt inspecting is missing or not working, or has just updated this skill.
---

# /inspect — size, spacing and colours of any part, on the running product

A design tool's inspect panel, laid over the real running product: hold Alt over a part and read its size, its
spacing, its radius and its colours, in every state. It comes as a small browser add-on. This skill puts the add-on
in a folder on the person's computer, tells them how to load it once, and keeps it current by itself.

Nothing is installed from a store, nothing is sent anywhere, and no product's files are touched. The add-on only
runs on pages whose address starts with `localhost`.

The person may be a designer who does not read code. Speak plainly: "the add-on", "the card", "the part".

## Every time /inspect runs: start here

Run this in this skill's base directory, and read what it prints:

```
node setup.cjs --tool inspect
```

| It prints | What to do |
|---|---|
| `COPY: first copy` and `LOADED IN A BROWSER: not confirmed yet` | Give the one-time steps below, with the `ADD-ON FOLDER` it printed. |
| `COPY: updated from version …` | Tell them the tool was updated; the add-on restarts itself within a minute; then reload the page they are working on. Nothing to press. |
| `NEXT: reload the page … Inspect is now switched on` | The add-on was already in their browser for another skill. Nothing to load: reload the page and Alt works. |
| `COPY: already current` (or `kept version …`) and loaded | Tell them it is set up and current, and show the keys. |
| `COPY: already current`, loaded `not confirmed yet` | Ask whether Alt + hover shows a card on a local page. If yes, record it (below). If no, give the one-time steps. |
| `NO ADD-ON TO COPY` | The skill's folder is incomplete: update or reinstall the skill. |

When they say it works, record it so the steps are not repeated: `node setup.cjs --tool inspect --loaded "Chrome"`
(or the browser they named).

## The one-time steps (theirs to do, about a minute)

Say these as a numbered list, with the real folder from `ADD-ON FOLDER`:

1. In Chrome, type `chrome://extensions` in the address bar and press Enter. (Edge: `edge://extensions`. Brave and
   Arc work the same way.)
2. Switch on **Developer mode**, top right of that page, and leave it on. The browser switches off every add-on
   loaded from a folder the moment Developer mode goes off.
3. Press **Load unpacked** and choose the add-on folder.
   Windows: paste the folder's path into the folder window's address bar, then Select Folder.
   Mac: press Cmd + Shift + G in the folder window, paste the path, press Enter, then Select.
4. Reload any localhost page that was already open. Alt now works there.
5. Optional: the puzzle-piece button in the toolbar, then the pin beside "Ruler and Inspect", keeps its icon in view.

Never do these steps for them by driving their browser, and never change their browser's settings.

## The keys

| Key | What happens |
|---|---|
| Alt + hover | The part under the pointer: its size, its spacing to the box it sits in, and a card with radius and colours (palette name + hex). |
| Alt + click | Fixes the part. Hover another for the distance between the two. Letting go of Alt keeps it on screen for a screenshot. |
| Alt + H | Keeps inspecting on with no key held. Alt + H or Esc lets go. |
| Alt + Up / Down | Steps out to the surrounding box, and back in. |
| Enter, on a fixed part | Selects the parts inside it, all outlined. Left / Right moves along them; Enter again goes further in. |
| Shift + Enter, on a fixed part | Selects the bigger part around it, one step out per press (after Enter, it first goes back out). |
| Left / Right, or the tabs on the card | Switches the state shown. Only states that look different from Default get a tab. |
| Alt + C | Outlines every library component on the page, with a list: search it, open a part to see what it draws inside, drag the list anywhere, hide the outlines. Alt + C again or Esc closes. |
| Alt + X | The same for the product's own custom parts. |
| Click a colour row on a fixed card | Copies "Name #HEX". |
| Esc | Clears what is on screen. |

On a Mac, Alt is the Option key.

The Inspect switch is in the add-on's own small window: a click on its icon in the browser's toolbar. Inspect is on
unless switched off, and that is remembered per product address.

## The other tool in the same add-on

The same add-on also carries the **Ruler**: Shift + R for rulers and guides. It shows only for people who have
installed the `ruler` skill from the same library. One add-on serves both: installing the second skill needs
nothing new in the browser. `TOOLS SWITCHED ON` in the output above says which are on.

## Getting updates

Nothing to do once the switch below is on. Each time Claude Code starts, the skill quietly refreshes the add-on's
folder, and the loaded add-on restarts itself within a minute. Then reload the page being worked on.

For the skill itself to update without being asked, the library it was installed from needs auto-update switched
on, once: type `/plugin`, open the **Marketplaces** tab, choose the library, and turn auto-update on. A new version
is then fetched in the background and used from the next time Claude Code starts. With the switch off, update the
library by hand from that same tab.

If the add-on still shows an old version, run `/inspect` once: `setup.cjs` does the same refresh and says what it
did. The version at the bottom of the add-on's small window (year.month.day.minute) says which build the browser
runs.

Do not edit the files in `addon/` or in the add-on's folder: the next update replaces them. A wish or a fault goes
to whoever shared the skill with you.

## Proving it on a product

When they ask whether it works on a product, or say it does not:

1. Find the product's local address: a dev server already running. Ask only if none can be found. Never start a
   second copy of a server that is already up.
2. From the product's folder:
   `node "<this skill's base directory>/check.cjs" <address> --tool inspect --out "<a scratch folder>"`
3. Open `measure.png` and LOOK at it. Report what the lines say and what the picture shows.

The check needs Playwright in the product's folder. If it prints NO BROWSER DRIVER, say so and ask them to try
Alt + hover on the page themselves instead. A page that needs signing in shows its sign-in page: say that, and
never type credentials. The check uses a throwaway browser: it proves the add-on, not their own browser.

## A product that carries its own copy

A product can have the tool built in. It then sets `data-ruler-built-in` on its `<html>` element while its copy
runs, and the add-on stands down on that page (its small window says so). Use that product's own switches there.

## What it cannot do

- **Only localhost pages.** Not a file opened from disk, not a deployed site.
- **Not inside an embedded frame.** In Storybook, open the story in its own tab.
- **Colour names are Tailwind 3.4's**, plus one extra step, Zinc 925. A colour outside that palette reads
  "Off palette, near …" with the nearest step; the hex is always exact.
- **A state painted by a script** (a menu row highlighted by code) shows only as it stands; states drawn by the
  page's styles are all read.
- **Alt + C and Alt + X need a React product running in development mode** (the usual local `npm run dev`). On
  anything else the list is empty; every other key still works.
- **Chrome, Edge and other Chromium browsers only.**
- **It needs Node.js** on the computer, for the set-up step.

## When it does not work

| What they see | Likely cause | What to do |
|---|---|---|
| Nothing on any product | Not loaded, or switched off on its card | The one-time steps; check the card's own on/off switch at `chrome://extensions` |
| Nothing on a page that was already open | The page predates the load or an update | Reload the page (the add-on's window says this too) |
| The add-on's window shows no Inspect switch | The add-on does not know this skill is installed yet | Run `/inspect` once, then reload the page |
| Alt does nothing, the switch is there | Inspect is switched off in the add-on's window | Switch it on |
| Old behaviour after an update | The skill has not updated yet, or Claude Code has not been restarted since it did | Check auto-update is on for the library (`/plugin`, Marketplaces tab); restart Claude Code; run `/inspect`; reload the page |
| "This product carries its own copy" | The product has the tool built in | Use that product's own switches |
| "Load unpacked" says the folder has no manifest | The wrong folder was chosen | Choose the folder named `addon` that `setup.cjs` printed |
| The add-on shows as Off and its switch is greyed out | Developer mode was switched off | Switch Developer mode on again at `chrome://extensions`; the add-on comes back |
| The browser warns about developer-mode add-ons at start-up | Normal for an add-on loaded from a folder | Dismiss it; the add-on stays on |
