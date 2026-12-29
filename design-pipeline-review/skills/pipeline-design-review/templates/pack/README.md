# The product pack: starting files

A *pack* is everything the reviewers know about one product. The reviewers themselves know nothing about any
product: they read the pack. Copy this folder next to your product, fill it in, and the same two reviewers
work for you.

The exact shape of every file is in `CONTRACT.md`, which ships beside the reviewers. This page says what each
file is for and who fills it.

---

## Files you fill in once

| File | What it is for | Who fills it |
|---|---|---|
| `pack.json` | The product's name, where its source lives, who the designers are, which personas and themes exist. The only file that names the product's folder. | You, once. Change `source.root` when the product moves. |
| `open.json` | How to open the running product: its address, how to sign in, how to switch theme, how to become each persona. | You, once. Every step is a plain action (go to, click, fill, wait). |
| `module-register.json` | Every module, its status (approved, design-ready, in-process) and its designer. | You, module by module. A designer's name is taken from who raised the module's first pull request, and is left empty when that is not known. Never guessed. |
| `state-checklist.json` | The states every module must handle. | Comes filled with the eight states every product shares. Edit the wording, and add what to look for in your product. Keep the eight ids. |
| `design-system.json` | Where your design system lives and what counts as leaving it: the library's package name, where the named values are kept, and what the scan should count as hand-typed. | You, once. The scan settings come filled with sensible defaults. |

---

## Files that grow as the product is read

| File | What it is for | Who fills it |
|---|---|---|
| `product-map/modules/<module>.json` | The map: one file per module, listing its screens, its data, its parts and how they connect. | The reviewers' map step writes it from the source. A designer confirms each module once (`"confirmed": true`). |
| `product-map/module.example.json` | An empty module file to copy. | Copy it into `modules/`, name it after the module's id, and fill it. It sits outside `modules/` so it is never counted as a real module. |
| `product-map/index.json` | A quick look-up built from the module files. | Made by the engine (`map-index.cjs`). Never written by hand, so no starting file is given. |
| `approved-patterns.json` | The standard, job by job: how approved modules open an item, confirm a delete, filter a table. | Gathered from the approved modules and from recorded rulings. A ruling of "make it the new standard" adds to it by itself. |

---

## Files the reviews write

Leave these as they are. The engine adds to them; a person only reads them.

| File | What it is for | Who fills it |
|---|---|---|
| `decision-log.jsonl` | Every ruling with its date and reason, one per line. Also a developer's answer to each "ask a developer" ruling, and why the review process itself was changed. | `rulings.cjs`: `apply` after a designer rules on a review page, `answer` when a developer answers. |
| `exceptions.json` | Flags a designer chose to keep, each with its reason, so they are not raised again. | `rulings.cjs` |
| `standards.json` | Behaviours a designer ruled the new standard. | `rulings.cjs`. One named person then fills `confirmedBy`. |
| `catch-up.json` | Modules still doing something the old way after the standard moved, each with its designer, for the next revamp. | `rulings.cjs` |
| `parts-to-build.json` | Reusable parts found in designs that the library does not have yet. | `rulings.cjs`, from what the reviewers found. |
| `OPEN-QUESTIONS.md` | Every question the map still has for a designer, module by module. | `map-open.cjs --md OPEN-QUESTIONS.md`. Built again whenever the map changes; never edited by hand. |
| `reviews/<run>/` | One folder per review: what was asked, the clock, both reviewers' findings, the screenshots, the review page, the rulings. | The reviewers and the engine. |

---

## Three rules that keep a pack healthy

- **Paths are written from the product's root.** `src/features/users/UsersPage.jsx`, never a path on one computer. Only `pack.json` names the folder.
- **No source, no claim.** Every fact in the map points at the file and line it came from.
- **Never guess.** An unknown designer is left empty. A state nobody could confirm is recorded as not checked.
