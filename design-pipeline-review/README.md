# Design pipeline review

Two reviewers for the **review stage** of a design pipeline. They run inside Claude Code.

| Reviewer | Command | What it answers |
|---|---|---|
| **Design reviewer** | `/pipeline-design-review` | Is this feature consistent with our approved work, is every state covered, does any flow break? |
| **Data reviewer** | `/pipeline-data-review` | Do the feature and its data hold together across the product? |

Both check **one feature of a running product** against **that product's own approved work**, inside **one hour**,
and show every flag **on a screenshot of where it appears**. They only flag. They never change the product.

## Install

In Claude Code, one line at a time:

```
/plugin marketplace add https://github.com/Pranjalg1605/pranjal-skills
```

```
/plugin install design-pipeline-review@pranjal-skills
```

Then restart Claude Code. Both reviewers come together.

## The idea

- **The reviewers are generic.** They know how to review. They know nothing about any product.
- **Each product writes a pack**: a folder of plain files holding what that product has approved. The pack stays with
  the product and is never part of this project.

```
        product pack (stays with the product)
        module register · product map · approved patterns
        state checklist · design system rules · decision log
                           │ read by
            ┌──────────────┴──────────────┐
            ▼                             ▼
     Design reviewer               Data reviewer
            └──────────────┬──────────────┘
                           ▼
            Review page: flags on screenshots
                           ▼
            Designer's rulings → decision log
```

## What each reviewer checks

**Design reviewer**

| Check | Flags when |
|---|---|
| Consistency | The same job is done differently from the standard, with no recorded reason |
| States | First-time, power user, empty, loading, error, data at scale, expired data or restricted access is missing |
| Flow | A journey cannot be completed |
| Persona fit | A persona sees something that does not exist for it |
| Coverage | Something in the design that was handed over is missing, with no decision |
| Design system use | A hand-typed value, or a home-made copy of a library part |

**Data reviewer**

| Check | Flags when |
|---|---|
| Same data | *Removed there too?* · *Missing here* · *Does not match* · *Separate copy* · *Could appear elsewhere* |
| Persona | *Wrong persona*: data is shown to a persona it does not exist for |
| Input point | *No input point*: data is shown, and nothing in the product lets anyone enter it |
| Possible system data | *Ask developer*: the data looks system-made and may come from the server. A question is never asked twice |
| Scale and expiry | *At scale* · *After expiry*: the data breaks with thousands, or is still shown as live after it has ended |

## What the review page shows

- **The worst flag first.** Each reviewer writes its flags in order of harm and the page keeps that order.
- **What this change caused, apart from what was already there.** A gap that is the same in the design that was
  handed over is still flagged, in its own group, so old gaps never bury new ones.
- **Every flag on a screenshot**, with the approved example or the connected place beside it.
- **One gap, one card.** When both reviewers flag the same gap, the page shows one card that keeps both write-ups,
  shows the better-marked of their pictures, and stands where the worse of the two flags would have stood.
- **A ruling on every flag**, kept by the page and handed back as one file.

## What the standard is, in order

1. A behaviour a designer has ruled the **new standard**.
2. **Approved** modules.
3. **Design ready** modules, only where nothing above covers the job (a softer flag: two unapproved ways, choose one).

A designer rules on every flag: **fix it**, **keep as an exception**, **make it the new standard**, or **ask a developer**.
Every ruling is recorded and read at the start of the next review:

| Earlier ruling | In the next review |
|---|---|
| Fix it | Still there: flagged again with the label *Not fixed yet*, saying when it was ruled. Gone: nothing |
| Keep as an exception | Not raised again under the check it was allowed for |
| Make it the new standard | It is the standard. The older modules go on a catch-up list |
| Ask a developer | Never asked twice. The answer, once recorded, is used |

## Personas, roles and states do not multiply

| Pass | Checked as | What is checked |
|---|---|---|
| 1. Base | The persona that sees the most | Every screen, every state |
| 2. Differences | Each other persona | Only what the product map marks as different |
| 3. Restricted | One limited role | One read-only or no-access check per screen |

## Start a pack for your product

1. Open Claude Code in your product's folder and run `/pipeline-design-review`. With no pack there yet, it offers to
   start one from the empty pack files that come with it, as a folder named `review-pack` beside your product.
2. Fill the files in the order the pack's own `README.md` gives; `BUILDING-THE-PACK.md` beside it gives the steps.
   The **product map** is the main effort: build it once, module by module, and have a designer confirm each module.
3. Run `/pipeline-design-review` again and name a feature.

## What comes with it

Each reviewer is a folder under `skills/` that holds everything it needs.

| In each reviewer's folder | What it is |
|---|---|
| `SKILL.md` | The reviewer's instructions |
| `engine/` | Its tools: what changed between two copies and what the changed lines say, map search, pattern and module lookup, the personas, screenshots (each with a checking copy that has its boxes drawn on it), the hour's clock, the hand-typed-values scan, checking and finishing the findings, the review page and a look at it, rulings, their history and developer answers |
| `templates/pack/` | Empty pack files |
| `CONTRACT.md` | The exact shape of every file |

## What it needs

- **Node.js 18 or newer.** The tools use nothing else of their own.
- **Your product running on your own computer**, with its source in a folder.
- **A browser the tools can drive, for the screenshots:** Playwright, installed where the tools can load it, or the
  product's own browser file named in the pack's `open.json`.

Nothing runs by itself: the reviewers work only when you start one. Nothing is sent anywhere.

## Limits

- The reviewers cannot see the server side of a product. Data that may come from it is tagged for a developer, never judged.
- A persona difference the product map does not record will be missed. A designer confirms the map's persona links.
- A wrong map gives wrong flags that look confident. Build it carefully; reviews keep it current.
- Checking every role against every action is not part of this version.
