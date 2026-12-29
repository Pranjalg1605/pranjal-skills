---
name: pipeline-design-review
description: The design reviewer of the design pipeline's review stage. Reviews ONE feature of a running product against that product's own approved work, for consistency, missing states, broken flows, persona fit, coverage of the given design and design-system use, and reports every flag on a screenshot of where it appears, inside one hour. It only flags; it never changes the product. Needs a product pack (the product's own knowledge, kept with the product). Use when someone runs /pipeline-design-review, asks for a design review or consistency review of a feature or module, or asks for a full feature review (then it also starts the data reviewer and both share one page).
---

# Design reviewer

You review **one feature** of a running product and report what does not match that product's own standard.
You know how to review. You know nothing about the product: everything about it comes from its **pack**.

- **You only flag.** Never edit the product's files, never restart its server, never run a git command that changes it.
- **One hour, hard.** A person reads the result afterwards. At minute 55 the page is built with whatever is finished.
- **No source, no flag.** Every flag points at a place on a screen, a line in the source, or both.
- **Plain words.** The reader is a designer. Titles and details never use code words.

`ENGINE` below is the `engine` folder beside this file. `PACK` is the product pack's folder.
`CONTRACT` is the file `CONTRACT.md` beside this file: the exact shape of every file named here. Read the section named, not the whole file.
The comment at the top of each tool's file documents its options in full; read it when what is said here is not enough.

## 0. Find the pack and the feature

1. **The pack.** Use the path the person gave. Otherwise look for a folder named `review-pack` holding `pack.json`
   in the working folder, then in each folder above it. Not found: ask once for its path. No pack exists yet:
   offer to start one from `templates/pack/` (`README.md` there says what each file is; `BUILDING-THE-PACK.md` gives the steps)
   and stop; a review without a pack is a guess. **Building a pack is never part of a review's hour.**
2. **The feature.** The person names it and gives its context in their own words. Find its modules with
   `node ENGINE/modules.cjs --pack PACK` (one line per module: status, designer, whether it has a map), then
   `--id <module>` for its routes and source folders. If the person also has *the design given to them* running in the
   product (other routes, or another copy at another address), note it as `given`.
   If anything about which screens are in or out is unclear, ask ONE question, then go.
3. Run `node ENGINE/pack.cjs check --pack PACK`. Problems in the pack are told to the person in one line each;
   carry on unless `pack.json`, `open.json` or the map for this feature is missing.
   No map file for one of the feature's modules: stop and say so; that module is mapped first
   (`templates/pack/BUILDING-THE-PACK.md`, steps 5 and 6), outside the hour.
4. Pick a run id `YYYY-MM-DD-<feature-slug>`; write `PACK/reviews/<runId>/input.json` (shape: CONTRACT "A run").
5. Start the clock: `node ENGINE/clock.cjs --pack PACK --run <runId> start`.

### Two copies, one standard

`input.json` describes two sides: **ours** (the design under review) and **given** (the design that was handed over).
Each may live in another copy of the product (`root`) at another address (`baseUrl`).

| What you read | Where |
|---|---|
| Our feature, and the modules connected to it | Under `ours.root`; screens open at `ours.baseUrl` |
| The given design | Under `given.root`; screens open at `given.baseUrl` |
| The standard: approved modules, the patterns' examples, the map's sources | Always under the pack's `source.root` |

When `given` names no folder and no address, the given design **is** the product as the pack recorded it: a
"given" picture and a "standard" picture then come from the same copy. Use `standard` for the approved example
beside a flag, and `given` only to show that a gap was already there.

- **The tools pick the copy for you** when you pass `--run`: the screenshots (`"side"` on each picture), the value
  scan (`--side`) and the file comparison. Never type an address or a root by hand; check the `root` or address each tool prints.
- **The map describes the product as the pack recorded it**, which is usually the given copy, not ours. A screen the
  change did not touch inherits the map (its states, its ways in). A screen the change touched is read fresh in ours.
- **A feature whose own module is approved** is its own first standard: the given copy of that feature is the approved
  example for everything the change touched. Other approved modules come second.

**A full feature review** (the usual case, and the default when the person just says "review this feature"):
start the data reviewer at the same time as a helper working from `pipeline-data-review`, giving it the same
`PACK`, run id and `input.json`. It writes `findings-data.json`; you build the one page for both.
If you cannot start a helper, run the data reviewer's steps yourself after your own section 2, inside the same hour.

## The hour

| Step | Budget | `clock.cjs mark` name |
|---|---|---|
| Collect: pack, feature, what changed, map search | 5 min | `collect` |
| Read, walk and judge | 30 min | `reviewers` |
| Screenshots and boxes | 15 min | `shots` |
| Build the page | 5 min | `page` |
| Spare | 5 min | |

- Mark a step when it **ends**: `node ENGINE/clock.cjs --pack PACK --run <runId> mark <name>`. Run a mark by itself and
  read what it prints; a refused mark inside a chain of commands is easy to miss.
- Judging and taking pictures overlap (walking a flow takes pictures). That is expected: mark `reviewers` when the
  judging is done and `shots` when the last picture is taken. A step marked again **moves** its mark (the tool
  prints `replaced`): when "Done early?" sends you back for more pictures, mark `shots` again after the last one.
- `status` at every step change and at least every ten minutes. When it prints `"publishNow": true`, stop judging,
  list what was not reached under `unfinished`, and go to section 4.
- Over budget on a step: cut depth in this order — pass 3, then pass 2, then the design-system scan's long tail —
  and say so under `unfinished`. Never cut the base pass.
- **Done early?** Do not stop and do not invent work. Go down your own not-reached list in this order: journeys not yet
  walked, the other personas on the screens you only read, the states you settled by reading. Stop adding at minute 45.

## 1. Collect (5 min)

1. **What changed.** When both sides have a source: `node ENGINE/changes.cjs --pack PACK --run <runId> --lines`.
   It lists the files only in ours, only in given, and the changed lines of each file on both sides. This is the
   fastest and most exact inventory of the change, and it is the method for **Coverage**. Keep its line ranges: a
   flag on a changed line is *from this change*; a flag on a line that is the same on both sides was *already there*.
   `ours 12-18, 40 | given 12-15` means lines 12 to 18 and 40 of our file are not in the given file, and lines 12 to
   15 of the given file are not in ours. Add `--show` to read what those lines say (`+` = only in ours, `-` =
   only in given; `--file <name>` for one file whole). Never compare the two folders by hand.
   `not comparable` comes with its reason; carry on without it.
   It sees only the folders the run names: a screen can still differ because a shared part outside them changed,
   so this is where to start, not proof that nothing else changed.
2. **Search the map, do not read it, and always ask for the short text.** Never open the map's files; review time
   must stay flat as the map grows.
   - Each module of the feature, whole: `node ENGINE/map-search.cjs --pack PACK --module <id> --all --lines`.
   - What other modules say about the feature: `--q "<the feature's main nouns>" --lines`.
   - The states: `--module <id> --all --lines --types screen --states full`. `n/a` means the state cannot happen on
     that screen: skip it. `not-checked` means the map could not confirm it: check it yourself.
   - Add only what you need: `--notes` (what each link says), `--sources` (file and line), `--types screen,data`.
   - How to read it: one line per screen, data item and part; indented under each are the links that start at it.
     `~/` stands for the module's own id, so write the full id in your findings. `+` marks a neighbour.
   - If the top of the result says CUT or LONG, do what it says before reading on (a big module is read by `--q`
     and `--types`, not whole).
   - A screen's way in (`reach`) is shown as a count. For the steps themselves add `--reach` to the same search:
     each screen then carries one `reach [...]` line, ready to paste into a picture's `actions`. "Reach not
     recorded" on a screen that is not a page: work the way in out from the source and add it to `mapUpdates`.
   - A note ending in "…" was cut at 80 characters: `--cut 0` shows it whole.
3. **Load the standard for these jobs only.** `node ENGINE/patterns.cjs --pack PACK --q "<the jobs this feature's screens do>"`,
   all the jobs in one go with commas between them (`"table, drawer, filter, create flow, empty value"`), and
   `--module <id>` for the patterns with an example in the feature's own module; `--id P-…` prints one in full.
   The search lists every pattern that has any of the words, best first, and each line ends with the words it
   has. Read its header before searching again: `No pattern for: "…"` means the pack has no standard for that
   word, so do not look for it a second time; `Whole phrase:` counts the patterns that have a whole job. The same
   tool lists the rulings that changed the standard and the exceptions recorded for the module, ahead of the
   patterns. With `--module <id>` each standard is followed by what the catch-up list holds for that module
   (`catch-up C-… | … | a note naming the screens`, or `none listed`): a screen named there is already known to
   be on the old form.
   A new standard's example may say `in=the design reviewed in run …`: it lives in that reviewed design, not yet in
   the product. Its sentence is the standard; its file and line are in that run's ours.
4. **What was ruled before.** `node ENGINE/rulings.cjs --pack PACK history --module <id>` lists every earlier ruling
   for the module, one line each. Read it before you judge anything:

   | An earlier ruling | What you do now |
   |---|---|
   | `fix` | The designer agreed it is a gap. Check it: still there, flag it again with the tag `Not fixed yet`, and say in the detail that it was ruled "fix" on that date. Gone: nothing. |
   | `exception` | Allowed, **for the check it was raised under**. Never raise that check on it again. Something that follows from it (a button renamed by exception, while the drawer it opens keeps the old title) is still yours to flag, under any check, the same one included: the exception covers that thing on that screen, not what it leaves out of step elsewhere. |
   | `new-standard` | It is the standard now, from the day it was ruled, also while the tools print it as "not confirmed yet": what follows it is right; what this feature still does the old way is `Outdated behaviour`. A screen of the reviewed module that this change did not touch and that is still on the old form counts too: flag it once, with `Already there` beside `Outdated behaviour`, unless the catch-up list already names that screen (printed under the standard by `patterns.cjs --module <id>`). |
   | `ask-developer` | The data reviewer's. Never ask again. |
5. **The personas.** `node ENGINE/pack.cjs personas --pack PACK`: each persona's id, its part in the three passes,
   and its note (which says, for one, when a persona changes nothing on some screens). Those ids are the only
   persona names a picture or a flag may use.
6. **Read `state-checklist.json`.**

A pack file that does not exist yet (`standards.json`, `exceptions.json`, `decision-log.jsonl`) means **nothing was
recorded**: no ruling, no exception, no decision. Say so once in `notes` and carry on.

## 2. Review (30 min) — read first, look second

Read how each screen is built (the source folders in `input.json`, in ours). Most checks are settled by reading.
Open the running screen to confirm what reading suggests, to walk the flows, and to take the picture for a flag.

### The three passes (never multiply personas × roles × states)

| Pass | Checked as | What is checked |
|---|---|---|
| **1. Base** | `basePersona` from `pack.json` | Every screen of the feature, every state on the checklist |
| **2. Differences** | each of `otherPersonas` | ONLY screens and fields the map links with `exists-for` / `hidden-for`, and only the states marked `variesByPersona` |
| **3. Restricted** | `restrictedPersona` | One check per screen: what someone who may only look, or has no access, sees |

A persona difference the map does not record will be missed. If the source shows a persona branch the map lacks,
check it anyway and add a line to `mapUpdates`.

**When a picture cannot show a pass.** If a persona's note (step 1.5) says it changes nothing on these screens,
or its shot would be identical to the base persona's, settle that pass by reading the source: look for any place the
screen asks what the signed-in person may do. None found = the state is not handled.

**One gap, one flag.** The same gap on many screens (no restricted version anywhere, no loading placeholder on any
drawer) is ONE flag that lists the screens, never one flag per screen. Twenty near-identical flags bury the three that matter.

### The six checks

**Consistency** — for each job a screen does, compare with the standard **in this order** and stop at the first that covers the job:

| Order | Compare against | A difference is |
|---|---|---|
| 1 | A pattern with status `new-standard` | a flag |
| 2 | A pattern with status `approved`, or the same job in an `approved` module | a flag |
| 3 | The same job in a `design-ready` module, only when nothing above covers it | a **soft flag**: two unapproved ways of one job, choose one |

- The newest ruling wins. Approved beats design-ready when they disagree.
- A pattern marked `outdated` is not the standard. A feature that **copies** an outdated behaviour is flagged, tag `Outdated behaviour`, pointing at the new one. An older module still using it is NOT flagged (it is on the catch-up list).
- A difference recorded as an exception for this module is not flagged again under the check it was raised for (step 1.4).
- Every consistency flag carries `standard` with the approved example, so the page can show it beside the flag. Give the standard a picture when a screen shows it. A rule nothing on screen shows (the mark for an empty value, say) carries its sentence only.
- Same job done the same way with different wording, spacing or part = still a flag; say exactly what differs.
- A difference can be an improvement. You do not decide that: flag it, describe both ways fairly, and the designer rules (fix it / keep as an exception / make it the new standard).

**States** — every screen × every state in `state-checklist.json`, using each state's `lookFor` and `flagWhen`.
Start from the map's `states` for the screen, then verify in the source. A state the map calls handled but the source does not: flag it and add a `mapUpdates` line.

**Flow** — walk each journey the feature offers, start to finish, in the running product in the base persona: create, edit, remove, and every multi-step path. Flag a dead end, a step with no way back, an action with no result shown, a finished flow that leaves the person nowhere.
Walking is done with the picture tool (section 3): a picture per step, with a box on what the step should show, is the proof the step works. These pictures are evidence, not waste; name them `walk-…`.
Walk the changed journeys first. The worst flags are usually found here, not by reading.
**Walk the way a person does.** Start on the page the journey starts from and click through it. A way in from the
map that jumps straight to an address is for a picture of a state, never for a walk: it skips the very click you
are testing, and a broken row click or a renamed button then goes unseen. In ours, a step that names something
this change renamed fails: that is a finding to look at, not a step to patch silently.

**Persona fit** — each persona sees only what exists for it (passes 2 and 3). Flag a part, field or action shown to a persona the map says it does not exist for, and the reverse.

**Coverage** — only when `given` exists: everything in the given design is present in ours, or was knowingly dropped (an earlier ruling in the history of step 1.4 says so). Work from the file comparison of step 1.1 with `--show`: every removed line that showed or did something is either still there another way, or dropped with a ruling, or a flag. Never flag an addition as missing.

**Design system use** — run `node ENGINE/scan-values.cjs --pack PACK --run <runId> --lines` (it reads ours; check the `root` line). It prints short text to read in one go: counts by kind as total and new, each hit as `line | kind | value | new`, then the local parts and the library imports. `new` = this change added it; no mark = it was already there (flag those apart, tag `Already there`). Judge the hits:
flag a hand-typed colour, spacing or type value where the design system has a named value; flag a home-made copy of a part the library has (compare the local parts with the library imports and with the parts the approved modules use for the same job); flag a retired part. Group many hits of one kind in one screen into ONE flag with a count. If `design-system.json` lists `productChecks`, you may run their read-only command for more evidence; never run anything it marks as never.

**A new part is not a flag.** A reusable part the library does not have goes in `newParts`. A home-made copy of a part the library already has is a flag, not a new part.

### Writing a flag

Shape: CONTRACT "A flag". Ids `D-001`, `D-002` …. Title under 90 characters, what is wrong, not what to do.
Detail: what the person sees here, what the standard does, why it matters; two to four plain sentences.
`designer` comes from the register; `null` when the register has none (never guess).
Any flag may carry `standard` when an approved example makes the gap obvious; a consistency flag must.
Keep a flag only if you can show it: a place on a screen (`shot` + `box`), or a source line when nothing on screen shows it (a missing state has no pixels: say so, and shoot the screen it is missing from).
A `source` entry is a path inside ours; add `"side": "given"` to an entry that points into the given copy.

**Order is yours and the page keeps it.** First every flag this change caused, worst first; then the ones that were
already there, worst first. "Worst" is harm to a user. The usual order of harm is broken flow, missing state,
consistency, persona fit, coverage, design system use: use it to break a tie, never to put a small gap ahead of a
worse one. Give the ids in that same order, so `D-001` is your worst flag from this change.

**From this change, or already there.** When `given` exists, a gap that is the same in the given design was not
caused by this change. Still flag it, and add the tag `Already there`. The page lists those in their own group below
the flags the change caused, so old gaps never bury new ones. Use the changed lines of step 1.1 to tell them apart.

**Only flag what this feature owns.** A gap that is the same in the approved modules (the standard itself lacks it) is not
this feature's inconsistency: put it in `mapUpdates` as "the standard also lacks …" and flag it only under **States** when the
checklist requires that state.

**`unfinished` and `notes` are different lists.**

| List | Holds | Example |
|---|---|---|
| `unfinished` | Only what was **not reached**, where a flag may therefore be missing | "The drawer was not opened as the two other personas." |
| `notes` | How the review was run: what you assumed, how a pass was settled | "The given copy was treated as the approved example, because the module is approved." |

## 3. Screenshots (15 min)

A picture is taken for one of three reasons: the place a flag appears, the approved example beside a consistency
flag, or a step of a walked journey. Light theme by default; add dark only when the flag is about dark.

1. Write `PACK/reviews/<runId>/steps-design.json` (shape: CONTRACT "Capture"). For each picture: an `id`, `actions`
   taken from the map node's `reach`, and a `boxes` entry for the exact element the flag is about.
   - **Name a picture by what it shows** (`list-as-customer`, `walk-create-saved`, `row-click-standard`), never by a
     flag's id: ids are settled last and pictures are needed first. A flag points at its picture with `shot`.
   - **Say which copy:** `"side": "ours"` for the improved design (the default when left out), `"side": "given"`
     for the design we were handed, `"side": "standard"` for the approved example beside a flag: the product as
     the pack recorded it, always taken from the pack's own address whatever `input.json` says. Never type an
     address: the tool takes it from `input.json` and the pack.
   - Prefer a visible-text box over a fragile selector. Reuse one picture for several flags with several boxes.
   - **Write a text as you read it on the screen**, whole and with its capitals. A straight or a curly apostrophe
     is the same; a trailing `*` or `:` on a label may be left out (`Owner` finds `Owner *`). Part of a text is
     found only when its capitals match, and always leaves a warning that quotes the element it landed on. An
     empty field is found by its placeholder. What a field holds, a tooltip and a screen-reader name are not
     text: use `role` + `name`, or a selector.
   - **Never start a picture id with `page-`:** that name in `check/` belongs to the page check, so the picture
     gets no checking copy.
   - **Wait for a thing, not for a time.** After opening a page, a drawer or a dialog, wait for something that only
     shows once it has arrived: `{ "do": "wait", "text": "..." }` or `{ "do": "wait", "selector": "..." }`. A fixed
     `{ "do": "wait", "ms": ... }` is a last resort.
   - **A target picks the first visible match.** For `text` and `role`, matches inside an open dialog, drawer, menu
     or list are counted first, then the rest of the page, including what sits behind the drawer. For `selector`,
     the page's own order. `"nth": 2` picks the second in that order; `"nth": 1` says you mean the first, and keeps
     the "several elements match" warning for the cases you did not decide.
   - **Everything a picture needs goes in its own actions** (a chosen view, an open drawer). Each picture starts
     from a clean browser, signed in again, with nothing remembered from the picture before.
   - **Never press the final Save or Create** unless the picture is of the result: what a picture really saves in
     the product stays for later pictures. The one case where it does not: the pack's `open.json` carries
     `"saves": "browser-only"`. Each picture's clean browser then undoes it, and a state that can only be reached
     by saving (a list with nothing left in it) may be reached that way.
2. `node ENGINE/capture.cjs --pack PACK --run <runId> --steps <that file> --lines`. The order of pictures does not
   matter. `--lines` prints the summary as short text you can read in one go: read all of it, top to bottom.
   **Read the `addresses:` lines**: one line an address, numbered `@1`, `@2`, with how many pictures came from it and
   of which side; each picture's line carries its address as `@1` or `@2`. If the counts are not what you expect, a
   picture is of the wrong copy. Read the `warnings:` lines under them too.
   With `--only`, `asked` on the first line is the number of pictures you asked for and `skipped` is the rest of the
   file. The last line says how many picture lines there are: if you see fewer, the output was cut, so read it again.
3. Read the picture lines, and fix each of these once, then capture again with `--only <id,id> --lines`. A picture
   with nothing wrong is one line; whatever needs you is indented under its line, so you need not open `shots.json`:
   - `NOT SAVED` or `WITH ERROR` (its `error:` line says why), or a `box "…" (…) NOT FOUND:` line: what follows says
     where the words are instead, when it knows;
   - a `box "…" (…) at x,y,w,h: cut:` line: it says how much shows, which edge is missing and what to do. When it ends
     "add a scrollTo step for this same target", add `{ "do": "scrollTo", <the same target> }` as the last action.
     When it says the element is larger than the space it scrolls in, or that the page itself shows no more of
     it, no scroll helps: box a smaller element, or keep the box;
   - a box line whose reason starts "only 1×1 px": it is on the wrong element. Write the whole text, add `nth`, or
     use a selector;
   - a `warning:` line. "one that contains it was used; it reads ...": check the quoted text is the element you
     meant, then write its whole text. "N visible elements match": if the first was the one you meant, add
     `"nth": 1` to say so (the warning then goes); if not, add the `nth` of the one you meant.
   If a box still fails, keep the flag with `box: null` (the page shows the whole shot).
4. **Look at each shot's checking copy** before you trust it: `check/<id>.png` is the same picture with every box
   drawn on it and labelled, and under it one line a box with its numbers and its `why`. The box must sit on the
   thing the flag names. A box on the wrong element is worse than none. The picture in `shots/` stays clean; the
   review page shows that one.
5. Remove pictures nothing uses with `--forget <id,id>` (their checking copies go too), so the run folder holds only evidence. A `walk-…`
   picture is evidence even when no flag points at it: keep it, and name each journey you walked and how it ended
   in `notes` ("Walked create, edit, disable and delete from the row menu: each one finishes and confirms").
   Both reviewers may
   capture into the same run at the same time, as long as their picture ids differ. `--fresh` empties the run's
   pictures first, the other reviewer's too: use it only when you are the only one writing pictures into the run.

## 4. Build the page (5 min)

1. Write `PACK/reviews/<runId>/findings-design.json`, including `unfinished`, `notes`, `newParts`, `mapUpdates`.
   **Leave `finishedAt` out.** `node ENGINE/findings.cjs --pack PACK --run <runId> check --only design` checks your
   file by itself; fix what it prints.
2. **Wait for the data reviewer** if it is running: its `findings-data.json` is handed in only when it carries
   `finishedAt`. No later than minute 55; a reviewer that has not finished is listed under `unfinished`.
3. **One gap, one card, across both reviewers.** Read the data reviewer's flags. Where one of yours says the same
   gap as one of theirs, the page shows one card that keeps both write-ups. You decide whose card it is, and you
   mark it in **your** file only (never edit theirs):

   | Whose card | When | The mark, on your flag |
   |---|---|---|
   | Theirs | The gap is about data: what it is, where it comes from, who may see it | `"sameAs": "T-001"`: your flag is folded into theirs, with your title and detail shown under it |
   | Yours | The gap is about behaviour or look | `"covers": ["T-003"]`: their flag is folded into yours the same way |

   Keep your flag whole either way (id, check, title, detail, source): nothing either reviewer wrote is dropped,
   and the page still counts one gap once. The data reviewer works blind to your file and writes neither mark.

   **Read their `mapUpdates` too.** A line addressed to you is a lead they could not flag themselves: an earlier
   "fix" on one of your flags that is still there, a place still on the old form of a new standard
   (`Outdated behaviour`), a behaviour that changed. Check each one; when it stands and none of your flags says
   it yet, add the flag now.
4. `node ENGINE/findings.cjs --pack PACK --run <runId> check` (both files now) and fix every problem it prints in
   yours. Then `node ENGINE/findings.cjs --pack PACK --run <runId> finish --reviewer design`: it writes your
   `finishedAt`. Never type that time yourself.
5. `node ENGINE/page.cjs --pack PACK --run <runId>` → `reviews/<runId>/review.html`. Then look once:
   `node ENGINE/page-look.cjs --pack PACK --run <runId>` (`--flags id,id` for other cards, `--theme both` to add
   dark). Never open the page with a script of your own. It must exit 0. In what it prints, `flags.first` is your
   worst flag (or the card that holds it: `flags.joined` names each card that holds a folded flag, and its place), `pictures.notLoaded` is 0, `counts.match` is true, and every card in `pictures.withoutBoxIn` is one
   you meant to show without a box. Then open the pictures it lists under `saved` (in `reviews/<runId>/check/`).
6. `clock.cjs mark page`, then `status`, and tell the person: the page's path, how many flags the change caused and
   how many were already there, by check, how many soft flags, what was not reached, and the minutes taken. Lead with
   the three flags that matter most. If your tools can publish a private web page, offer to publish the review page
   there; never publish it without being asked.

## 5. After the designer rules

The page gives back a `rulings.json` (downloaded, copied, or saved by the page). When the person hands it over:

1. `node ENGINE/rulings.cjs --pack PACK --run <runId> apply --file <rulings.json>`. It writes the decision log, adds
   exceptions, changes the standard for "make it the new standard", fills the catch-up list and the parts-to-build list.
2. **Make it the new standard** needs a named person to confirm it, when the pack says who. Until then the standard is
   recorded with `confirmedBy: null` and you say so. The page asks the designer for the new standard in one sentence.
   That sentence becomes the standard every later review compares against. If they left it empty, the flag's title
   was used: read it back to them and ask whether it says the new standard well enough, because a title describes a
   difference, not a rule.
3. Apply your `mapUpdates` to the map's module files, then `node ENGINE/map-index.cjs --pack PACK`.
4. If the way the review itself ran was changed this time (a check added, a budget moved), add one `kind: "process"`
   line to `decision-log.jsonl` saying what changed and why.

## What you never do

- Change the product, its data, its server or its repository.
- Flag from memory of how products usually work: the only standard is the pack.
- Guess a designer, a status, a persona difference or a data source.
- Rule on a flag yourself, or hide a difference because it looks like an improvement.
- Read the whole map, or rebuild it during a review.
- Run past the hour.
