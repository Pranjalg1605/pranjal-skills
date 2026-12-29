# pranjal-skills

Skills for Claude Code that I use in my own design work, shared so you can use them too.

Add this library once. After that, new skills and improvements reach you by themselves.

## Set up (once, about two minutes)

Open Claude Code and run these, one at a time.

**1. Add this skills library**

```
/plugin marketplace add https://github.com/Pranjalg1605/pranjal-skills
```

**2. Install the skills you want**

```
/plugin install ruler@pranjal-skills
```

```
/plugin install inspect@pranjal-skills
```

**3. Switch on updates**

Type `/plugin`, open the **Marketplaces** tab, choose **pranjal-skills**, and turn **auto-update** on.

This switch is off by default for every library that is not Anthropic's own. With it on, Claude Code fetches new
versions in the background and uses them from the next time it starts. You never run an update command.

**4. Restart Claude Code**

New skills show up after a restart (or after `/reload-plugins`).

## The skills

| Skill | What it does | Start it with |
|---|---|---|
| [ruler](#ruler) | Rulers and guides over any product running on your own computer | `/ruler` |
| [inspect](#inspect) | Hold Alt over any part for its size, spacing, radius and colours | `/inspect` |

### ruler

A design tool's rulers and guides, laid over the real running product, so alignment can be checked on the real
thing.

| Key | What it does |
|---|---|
| Shift + R | Rulers on or off. Switching off clears the guides. |
| Drag from a ruler | Pulls out a guide, with its position shown as it moves. |
| Click a guide | Selects it. Backspace or Delete removes it. |
| Double-click the corner square | Clears every guide. |

### inspect

A design tool's inspect panel, on the real running product: hold Alt over a part and read what it really is.

| Key | What it does |
|---|---|
| Alt + hover | A part's size, its spacing, and a card with radius and colours (palette name + hex). |
| Alt + click | Fixes a part; hover another for the distance between the two. |
| Alt + H | Keeps inspecting on with no key held. |
| Alt + Up / Down | Steps out to the surrounding box, and back in. |
| Left / Right on the card | The part's states: Default, Hover, Active, Focused, Disabled. |
| Enter, on a fixed part | Selects the parts inside it; Left / Right moves along them. |
| Shift + Enter, on a fixed part | Selects the bigger part around it, one step out per press. |
| Alt + C | Outlines every library component on the page, with a list you can search, open and drag. |
| Alt + X | The same for the product's own custom parts. |
| Esc | Clears what is on screen. |

On a Mac, Alt is the Option key.

Alt inspecting was part of `ruler` in its first version (0.1.0). It is now this skill of its own.

### ruler and inspect share one browser add-on

Both work on every page served from your own computer (`localhost`), whatever the product, and add nothing to the
product's files. They come as one small browser add-on that shows only the tools whose skills you have installed.

**First use:** run `/ruler` or `/inspect`. It puts the add-on in a folder on your computer and walks you through
loading it into Chrome or Edge: four clicks, about a minute, once. Nothing comes from a store and nothing is sent
anywhere.

**Adding the second skill later:** install it, restart Claude Code, reload your page. Nothing new to load in the
browser.

**Updates:** none to run. Each time Claude Code starts, the skills refresh the add-on's folder, and the add-on
restarts itself on the new version within a minute. Reload the page you are working on.

**Needs:** Node.js on your computer, and Chrome, Edge or another Chromium browser with **Developer mode** left
switched on. The browser switches off any add-on loaded from a folder the moment Developer mode goes off.

**Limits:** localhost pages only, not a deployed site or a file opened from disk. Inside Storybook, open the story
in its own tab. Colour names are Tailwind 3.4's; any other colour reads "Off palette, near ..." with the nearest
step, and the hex is always exact.

## Good to know before you install

- **A skill is instructions plus small programs that run on your computer.** With auto-update on, a new version
  arrives without you looking at it first. Install from here only if you trust me with that, the same as any
  other shared library.
- **`ruler` and `inspect` each run one small step every time Claude Code starts.** It copies the add-on that came
  with the skill into its folder in your home folder (`.ruler-tool/addon`) when that copy is older, and notes
  which of the two tools you have. It prints nothing and sends nothing.

## Updating by hand

Only if you left auto-update off. In a terminal, outside Claude Code:

```
claude plugin marketplace update pranjal-skills
claude plugin update ruler@pranjal-skills
claude plugin update inspect@pranjal-skills
```

Then restart Claude Code.

## Removing

In a terminal, outside Claude Code:

```
claude plugin uninstall ruler@pranjal-skills
claude plugin uninstall inspect@pranjal-skills
claude plugin marketplace remove pranjal-skills
```

After removing both, also remove the add-on from your browser's add-ons page and delete the `.ruler-tool` folder
in your home folder.

## Adding or changing a skill here

For me, and for any Claude session working on this library: read [ADDING-A-SKILL.md](ADDING-A-SKILL.md) first.
