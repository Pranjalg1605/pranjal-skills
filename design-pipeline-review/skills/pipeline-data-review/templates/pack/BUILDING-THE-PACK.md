# Building a pack, step by step

A review takes an hour because the pack already knows the product. **Building the pack is not part of that hour.**
It is done once, properly, module by module, and kept current by the reviews afterwards.

`ENGINE` is the `engine` folder that ships beside the reviewers. `PACK` is your `review-pack` folder. `ROOT` is the
product's source folder (`pack.json` → `source.root`). **ROOT is read-only throughout: nothing here edits the product.**

Do the steps in this order. Steps 3, 4 and 5 do not depend on each other and can be done at the same time by
different people or helpers, as long as **each one writes only its own file**.

| Step | You get | Rough effort |
|---|---|---|
| 1. `pack.json`, `design-system.json`, `state-checklist.json` | The basics | Minutes |
| 2. `open.json` | The product can be opened as each persona, in each theme | Under an hour, mostly trying it |
| 3. `module-register.json` | Every module, its status, its designer | About an hour |
| 4. `approved-patterns.json` | The standard, by job | One to two hours |
| 5. `product-map/modules/*.json` | The map | The main effort: 30 to 60 minutes per module |
| 6. Join the map | Links between modules settled | Minutes |
| 7. A designer confirms | Trust | A read-through per module |

---

## 1. The basics

- **`pack.json`** — the product's name, `source.root`, the designers' names, the persona keys and the themes.
  `basePersona` is the persona that **sees the most**; every screen and state is checked as that one.
- **`design-system.json`** — the library's package name, where named values live, what the scan counts as hand-typed.
  Try it: `node ENGINE/scan-values.cjs --pack PACK --source <one module's folder>` and read a few hits. Too noisy means
  the allowed list is too short; silent means the properties list is wrong.
- **`state-checklist.json`** — keep the eight ids. Rewrite `lookFor` in your product's own terms.

## 2. `open.json`: opening the product

Work it out by reading the product's source and **trying each recipe**:

1. **Signing in**: the fewest actions that get a fresh browser past the sign-in page.
2. **Themes**: how light and dark are switched (a stored setting, an attribute on the page, a control).
3. **Personas**: the clicks that turn the product into each persona. Find out whether the choice survives a page
   load; if it does not, set `apply.persona` to `"every-page"`.
4. **The restricted persona**: pick the role that takes the most away **on the screens you will review**. If no role
   changes those screens at all, say so in that persona's `note`: the reviewers then settle that pass from the source.
5. **`ready`**: if pages show a placeholder before the real content, add a wait that only the real content satisfies.
6. **`settle.hide`**: anything only your team sees (a debug bar, a version switcher) must not be in a picture.

**Prove it:** capture two pages as every persona in both themes
(`node ENGINE/capture.cjs --pack PACK --run _selftest --steps <steps.json>`) and **look at the pictures**. Each persona
must visibly be itself, each theme right, team-only overlays gone, and a box drawn on a heading must sit on that heading.

## 3. `module-register.json`

- **One entry per module**: every row of the navigation, plus every page with an address and no row.
- **Status** is `approved`, `design-ready` or `in-process` **only when the design lead has said so**. Everything else is
  `not-stated`, with your suggestion kept apart in `suggestedStatus` / `suggestedWhy`. A suggestion is never the status.
- **Designer** is whoever raised the pull request for the module. Take it from the repository's history. If two
  designers both built it, or the first build was not a designer's, leave it `null` and put what you found in
  `candidates`. **A wrong name tags the wrong person in every review. Never guess.**

## 4. `approved-patterns.json`: the standard, by job

A pattern is **one job a screen does, and the approved way to do it**: open one item from a table, show a table with
nothing in it, confirm a delete, pick several values, show several notices.

- **Sources, in order of authority:** the design lead's recorded rulings (newest wins) → the written rulebook, settled
  rules only → the approved modules' real code, for the examples.
- Write `standard` as one or two plain sentences a designer can read. Put measurable values in `numbers`.
  Give 4 to 10 `keywords` people would search by.
- Give each pattern at least one `example` from an approved module, **with the file and line opened and checked**.
  A ruling with no live example yet is still a pattern: `"examples": []` and a `note` saying so.
- **Leave out pure foundation values** (the palette, the type scale, the spacing scale): the scan checks those.
- **Where two sources disagree and nothing settles it, leave the pattern out** and list the disagreement for the lead.
  A standard that is a guess is worse than no standard.

## 5. The map: one module at a time

The map is what lets a review look up "where else does this appear" in seconds. A wrong map gives wrong flags that
look confident, so **depth matters more than speed, and nothing is written without a source line.**

For each module, write `product-map/modules/<module>.json` (copy `product-map/module.example.json`):

1. **Read every file of the module in full**, plus the shared files that decide what is shown (the persona or
   permission context, the module's data files, shared parts that render data).
2. **Screens**: every page, drawer, dialog, tab, wizard step and action menu. Fill `reach` (the clicks from the
   route to that screen, by visible text) only when you are sure. An empty `reach` on a non-page screen means
   "not recorded yet".
3. **Data**: every table column, fact, form field, number on a card, filter subject and badge is a data node.
   Set `origin`: `entered` (a person types or picks it somewhere), `system` (the product makes it), `derived`
   (worked out from other data shown), `sample-only` (fixed sample content that nothing sets), `unknown`.
   Every `entered` node needs an `entered-in` link. **If you cannot find where it is entered, it is not `entered`.**
4. **States**: for every screen, all eight state ids, from how the screen is built. `handled: true / false`, or
   `null` with `"not applicable: <why>"` (cannot happen here) or `"not checked: <why>"` (could not confirm).
5. **Personas**: every place the screen asks who is looking becomes an `exists-for` or `hidden-for` link with a
   plain note.
6. **Expiry**: anything that expires or is removed over time becomes `expires-after`.
7. **Other modules**: search the WHOLE source, not only the module's folder, for where this module's data appears
   elsewhere, and where this module shows other modules' data. Write those links with the id you expect and
   `"unresolved": true`. This step is the one that pays off most in reviews; do not rush it.
8. **Parts**: library parts versus parts shared across the product versus parts built in the module.
9. **`open`**: plain questions for the designer wherever the source did not settle something.

**Prove each file before moving on** (a short script is enough): it parses; ids are unique and shaped
`<module>/<type>/<slug>`; only the eight link types; every link end exists, is a persona or state, or is marked
unresolved; every `entered` data node has an `entered-in`; every cited file exists and every cited line is inside it.
Then spot-check twenty citations by opening the line: the words you expect must be on it.

## 6. Join the map

```
node ENGINE/map-resolve.cjs --pack PACK                      what is still unresolved, with the closest real ids
node ENGINE/map-resolve.cjs --pack PACK --rename renames.json --apply
node ENGINE/map-index.cjs   --pack PACK
node ENGINE/pack.cjs check  --pack PACK
```

- `map-resolve` clears the mark on every link whose two ends now exist, and lists the rest with candidates.
  **It never picks a candidate by itself.** Put the ones you are sure of in `renames.json` (`{ "expected/id": "real/id" }`).
- What stays unresolved points at modules not mapped yet, or at something nobody recorded. That is fine: the reviewers
  treat an unresolved link as a lead to confirm, never as a fact.
- `pack.cjs check` must report no problems before the first review.

## 7. A designer confirms each module once

Hand each module's designer three things from its map file: the persona links (`exists-for` / `hidden-for`), the
`origin` of each data node, and the `open` questions. When they agree, set `"confirmed": true`.

`node ENGINE/map-open.cjs --pack PACK --md OPEN-QUESTIONS.md` gathers every module's open questions into one
readable list, with each module's designer beside it. Build it again whenever the map changes.
A persona difference the map does not record will be missed by every review, so this read-through is not optional.

---

## Keeping it current

- **Every review** ends with `mapUpdates`: apply them to the module files and run `map-index` again.
- **A module becomes approved**: set its status in the register, and add its patterns to `approved-patterns.json`.
- **The product's folder moves**: change `pack.json` → `source.root`. Nothing else names it.
- **A new module**: step 5 for that module, then step 6.
