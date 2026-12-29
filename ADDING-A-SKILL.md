# Adding or changing a skill in this library

Read this whole file before touching anything here.

It is written for any Claude session, in any project, that Pranjal asks to "add this skill to my library" or
"update my shared skill", and for Pranjal himself.

## What this library is

- **One GitHub repository holding many skills**, in the form Claude Code calls a *plugin marketplace*. Colleagues
  add it once and install skills from it. With auto-update switched on at their end, changes reach them by
  themselves.
- **Address:** https://github.com/Pranjalg1605/pranjal-skills. This is Pranjal's **personal** GitHub account.
- **Usual local copy on his computer:** `G:\Claude Project\pranjal-skills`. If it is not there, ask him where it is
  before cloning. Never make a second copy beside one that already exists.

## Rules that never bend

1. **Personal account only.** Everything here is saved and sent as `Pranjalg1605`. Never as any other account,
   and never to any other repository.
2. **Nothing private goes in.** No employer or client name, no product or project name from his work, no
   colleague's name, no internal address or portal, no password, token or key, no email address, no path that
   holds a user name (`C:\Users\<name>\...`), no screenshot of unreleased work. This repository is readable by
   anyone.
3. **A skill that only makes sense inside one company's systems does not belong here.** Say so and stop.
4. **Nothing is pushed without his word in that message.** Build, check, show him what changed, then wait. An
   earlier "yes" does not cover a later push.
5. **A change reaches colleagues only when the skill's version number goes up.** Every change to a skill raises
   `version` in that skill's `plugin.json`. Forget it and nobody receives the change.
6. **The `ruler`, `inspect` and `design-pipeline-review` folders are generated.** Never edit them by hand (see
   "ruler and inspect" and "design-pipeline-review" below).
7. **Never switch the computer's signed-in GitHub account.** Other work on this computer depends on the account
   that is active. Use the one-command form under "Saving and sending".

## How the library is laid out

```
pranjal-skills/
  .claude-plugin/marketplace.json     the index: one entry per skill
  README.md                           what colleagues read: set-up, then one section per skill
  ADDING-A-SKILL.md                   this file
  <skill-name>/
    .claude-plugin/plugin.json        the skill's name, version, description, author
    skills/<skill-name>/SKILL.md      the skill itself, with any files it needs beside it
    hooks/hooks.json                  only when the skill must run something by itself
```

The skill's name is the same in four places: the folder, `name` in `plugin.json`, the folder under `skills/`, and
its entry in the index. Lower-case letters and hyphens only.

**An entry may hold more than one skill** when they only make sense as a set (`design-pipeline-review` holds two).
Then the entry's folder, `name` in `plugin.json` and the index entry share one name, and each skill has its own
folder under `skills/`, named after that skill.

## Adding a new skill

1. **Find the source.** Usually a personal skill on his computer at `~/.claude/skills/<name>/`, or one he points
   to. Read all of it, including every file it runs.
2. **Check the name is free** in `.claude-plugin/marketplace.json`.
3. **Copy it in.** `SKILL.md` and every file it uses go into `<name>/skills/<name>/`. Leave out notes, scratch
   files, test output and anything generated.
4. **Rewrite it for a stranger.** The copy here is read by people who are not him.
   - Take out his name, his employer, project names, colleagues, and any rule that is only his.
   - Say "the person", never "Pranjal" or "he".
   - Every path is relative to the skill's own folder ("this skill's base directory"), never to his computer.
   - Anything the skill needs that lives only on his computer (a script elsewhere, a connector, a saved
     sign-in) either comes along inside the skill's folder, if it is his to share, or the skill says plainly
     what the person must set up first. If it cannot work without something private, stop and tell him.
5. **Write `<name>/.claude-plugin/plugin.json`:**

   ```json
   {
     "$schema": "https://json.schemastore.org/claude-code-plugin-manifest.json",
     "name": "<name>",
     "version": "0.1.0",
     "description": "<one sentence: what it does and when to use it>",
     "author": { "name": "Pranjal Gupta" }
   }
   ```

   No email address in `author`.
6. **Add it to the index.** In `.claude-plugin/marketplace.json`, add to `plugins`:

   ```json
   { "name": "<name>", "source": "./<name>", "description": "<the same sentence>" }
   ```

   No `version` here. The number lives in `plugin.json` only, so the two can never disagree.
7. **Add it to the README.** One row in "The skills" table, and a `### <name>` section: what it does, how to
   start it, what it needs, its limits. Plain words; many readers are designers.
8. **Check it** (see "Checks before showing him").
9. **Show him** the list of files and the README section, and wait for his word.
10. **Save and send** (see below).

## Changing a skill that is already here

1. Change the files under `<name>/skills/<name>/`.
2. **Raise `version` in `<name>/.claude-plugin/plugin.json`.**

   | What changed | Which number goes up | Example |
   |---|---|---|
   | A fix; nothing new to learn | The third | 0.1.0 to 0.1.1 |
   | A new ability; old habits still work | The second | 0.1.1 to 0.2.0 |
   | It behaves differently; people must relearn something | The first | 0.2.0 to 1.0.0 |

3. Update the skill's README section when what a colleague sees or does has changed.
4. Check it, show him, wait for his word, then save and send.

## ruler and inspect

These two skills are one tool underneath: a single browser add-on that carries the rulers (Shift + R) and Alt
inspecting, and shows only the tools whose skills a person has installed. `ruler/` and `inspect/` are both written
by one build, from the tool's home in his personal skill folder. Its manual is `~/.claude/skills/ruler/SKILL.md`;
read that before changing the tool.

To put a new version of the tool here, run this from anywhere:

```
node "<his home folder>/.claude/skills/ruler/build.cjs" --share "<this library's folder>"
```

It rebuilds the add-on, rewrites `ruler/` and `inspect/`, keeps both index entries in step, raises each skill's
version by itself when anything it carries has changed, and refuses to write if it finds something private. It
commits and pushes nothing. Then check, show him, and save and send as for any other skill.

The two always go out together: they carry the same add-on, and the newer copy wins on a colleague's computer.

## design-pipeline-review

Two reviewers in one entry, `pipeline-design-review` and `pipeline-data-review`, because a full review uses both.
The folder is written by the reviewers' own build, from their home on his computer: a folder named
`design-pipeline-review`, outside this library. If it is not known where that is, ask him.

To put a new version here, raise `version` in that home folder's `package.json`, then run there:

```
node build.cjs --private-words "<the private-words file kept with his product's pack>" --share "<this library's folder>"
```

It rebuilds both reviewers, rewrites `design-pipeline-review/` with its manifest, its MIT `LICENSE` file and its
install lines, and keeps the index entry in step. It refuses to write when it finds a private word or a path on one
computer, and when what the entry carries has changed while the version has not. It commits and pushes nothing.
Then check, show him, and save and send as for any other skill.

The reviewers know nothing about any product. What a product has approved lives in that product's own *pack*, which
stays with the product. **A pack never comes into this library**, and neither does a review page or a screenshot
made from one.

## A skill that runs something by itself

A `hooks/hooks.json` makes a skill run a command at a set moment, for example each time Claude Code starts. It
runs on every colleague's computer without them asking.

- Use it only when the skill cannot do its job otherwise.
- The command must be quick, print nothing, and never fail loudly.
- The README's "Good to know before you install" list says, in one plain line, what it runs and when.
- Tell him before adding one. It is his name on it.

## Checks before showing him

Run these from the library's folder.

```
claude plugin validate .
claude plugin validate ./<name>
```

Both must pass. Then look for anything private. This must print nothing:

```
grep -rniE "C:[\\/]Users|/Users/|@[a-z0-9-]+\.(com|ai|io|in)|password|token|secret|api[_-]?key" <name>/ --include="*.md" --include="*.json" --include="*.js" --include="*.cjs"
```

A hit is not always a fault (a manual may say "never type a password"), so read each one. Also read the skill once
as a stranger would: does anything name a company, a product or a person?

Last, try it for real. This loads the skill for one session only and changes no settings:

```
claude --plugin-dir "./<name>"
```

Start the skill there and see it work before saying it does.

## Saving and sending

**Once, in a fresh copy of this repository**, set who the saves are from. This is for this repository only:

```
git config user.name "Pranjal Gupta"
git config user.email "359778257+Pranjalg1605@users.noreply.github.com"
```

That address is GitHub's own no-reply address for the account. Never use a real mailbox here: every save in a
public repository shows its address to anyone. Before every save, `git config user.email` must print that line.

**Each time, after his word:**

```
git pull --ff-only
git add -A
git commit -m "<skill>: <what changed, in plain words>"
```

Then push as the personal account, for that one command only.

Git Bash:

```
GH_TOKEN=$(gh auth token --user Pranjalg1605) git push origin main
```

PowerShell:

```
$env:GH_TOKEN = gh auth token --user Pranjalg1605; git push origin main; Remove-Item Env:GH_TOKEN
```

- Never run `gh auth switch`.
- Never print the token or save it in a file.
- If the push is refused, stop and tell him. Do not try another account.

**Then confirm it arrived** and tell him the short code GitHub shows for the save:

```
GH_TOKEN=$(gh auth token --user Pranjalg1605) gh api repos/Pranjalg1605/pranjal-skills/commits/main --jq .sha
```

## What to tell him afterwards

- **What was added or changed**, in one or two plain lines.
- **When colleagues get it.** With auto-update on at their end, their Claude Code fetches the new version in the
  background a few minutes after they next start it, and uses it from the start after that. So it is usually a
  day or two of normal work, not instant.
- **Who does not get it by itself.** Anyone who left auto-update off has to update by hand (the README says how).
- **Anything a colleague must now do differently**, and that the README says so.
