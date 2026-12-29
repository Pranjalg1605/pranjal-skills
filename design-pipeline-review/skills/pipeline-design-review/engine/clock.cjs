'use strict';
/* clock: keeps the hour of one review.
 *
 *   node clock.cjs --pack <pack> --run <runId> start            begin the hour (a second start changes nothing; --restart begins again)
 *   node clock.cjs --pack <pack> --run <runId> mark <step>      record that a step has just finished
 *   node clock.cjs --pack <pack> --run <runId> status           minutes used, minutes left, and whether to publish now
 *
 * The hour is fixed: collect 5 · reviewers 30 · shots 15 · page 5 · spare 5. From minute 55 "publishNow" is true:
 * the page goes out as it stands, with whatever is unfinished marked as unfinished.
 *
 * Kept in reviews/<runId>/clock.json:
 *   { runId, startedAt, totalMinutes, publishAtMinute, plan: [{ step, minutes, from, to }], marks: [{ step, at, minute }] }
 *
 * --at <ISO time> stands in for "now" (for a run whose hour began before the clock was started, and for tests).
 */
const fs = require('fs');
const path = require('path');
const lib = require('./lib.cjs');

const TOTAL = lib.CLOCK_STEPS.reduce((n, s) => n + s[1], 0);
const round1 = (n) => Math.round(n * 10) / 10;

function plan() {
  let from = 0;
  return lib.CLOCK_STEPS.map(([step, minutes]) => { const row = { step, minutes, from, to: from + minutes }; from += minutes; return row; });
}

function timeArg(args) {
  if (args.at === undefined || args.at === true) return new Date();
  const d = new Date(String(args.at));
  if (Number.isNaN(d.getTime())) throw lib.problem(`--at is not a time this script can read: "${args.at}" (use the form 2026-01-31T09:30:00Z)`);
  return d;
}

function status(clock, now) {
  const used = (now.getTime() - new Date(clock.startedAt).getTime()) / 60000;
  const marks = Array.isArray(clock.marks) ? clock.marks : [];
  const done = new Map(marks.map((m) => [m.step, m]));
  let previousEnd = 0;
  const steps = plan().map((p) => {
    const m = done.get(p.step);
    const row = { step: p.step, plannedMinutes: p.minutes, plannedFrom: p.from, plannedTo: p.to, finished: !!m };
    if (m) {
      row.finishedAtMinute = m.minute;
      row.took = round1(Math.max(0, m.minute - previousEnd));
      row.late = m.minute > p.to;
      previousEnd = Math.max(previousEnd, m.minute);
    } else {
      row.late = used > p.to;
    }
    return row;
  });
  const next = steps.find((s) => !s.finished && s.step !== 'spare') || null;
  const byPlan = plan().find((p) => used < p.to) || null;
  const publishNow = used >= lib.PUBLISH_AT_MINUTE;
  let say;
  if (used < 0) say = `The hour has not begun yet; it starts in ${round1(-used)} min.`;
  else if (used >= TOTAL) say = `The hour is over by ${round1(used - TOTAL)} min. Publish the page now with unfinished sections marked.`;
  else if (publishNow) say = `Minute ${Math.floor(used)} of ${TOTAL}: publish the page now, with unfinished sections marked.`;
  else if (next && next.late) say = `Minute ${Math.floor(used)} of ${TOTAL}: "${next.step}" was due by minute ${next.plannedTo}. ${round1(lib.PUBLISH_AT_MINUTE - used)} min until the page must be published.`;
  else say = `Minute ${Math.floor(used)} of ${TOTAL}: ${round1(lib.PUBLISH_AT_MINUTE - used)} min until the page must be published.`;
  return {
    runId: clock.runId,
    startedAt: clock.startedAt,
    now: now.toISOString(),
    minutesUsed: round1(used),
    minutesLeft: round1(Math.max(0, TOTAL - used)),
    minutesUntilPublish: round1(Math.max(0, lib.PUBLISH_AT_MINUTE - used)),
    publishNow,
    overTheHour: used >= TOTAL,
    plannedStepNow: byPlan ? byPlan.step : null,
    nextUnfinishedStep: next ? next.step : null,
    behind: !!(next && next.late),
    steps,
    say,
  };
}

function main() {
  const args = lib.parseArgs();
  const pack = lib.resolvePack(args);
  const dir = lib.runDir(pack, args.run);
  const file = path.join(dir, 'clock.json');
  const command = args._[0];
  const now = timeArg(args);

  if (command === 'start') {
    const existing = lib.tryReadJson(file);
    if (existing.ok && existing.value && existing.value.startedAt && !args.restart) {
      lib.print(Object.assign({ started: false, alreadyStarted: true, note: 'The clock was already running and was left as it is. Use --restart to begin the hour again.' }, status(existing.value, new Date())));
      return;
    }
    const clock = { runId: String(args.run), startedAt: now.toISOString(), totalMinutes: TOTAL, publishAtMinute: lib.PUBLISH_AT_MINUTE, plan: plan(), marks: [] };
    lib.writeJson(pack, file, clock);
    lib.print(Object.assign({ started: true, file: `reviews/${args.run}/clock.json` }, status(clock, args.at === undefined ? now : new Date())));
    return;
  }

  if (command !== 'mark' && command !== 'status') {
    throw lib.problem('Say what to do: start, mark <step>, or status. Example: node clock.cjs --pack <pack> --run <runId> mark collect');
  }
  if (!fs.existsSync(file)) throw lib.problem(`The clock for run "${args.run}" has not been started. Run: node clock.cjs --pack <pack> --run ${args.run} start`);
  const clock = lib.readJson(file);
  if (!clock || !clock.startedAt || Number.isNaN(new Date(clock.startedAt).getTime())) throw lib.problem(`reviews/${args.run}/clock.json has no readable start time`);

  if (command === 'status') { lib.print(status(clock, now)); return; }

  const step = args._[1];
  const names = lib.CLOCK_STEPS.map((s) => s[0]);
  if (!step || !names.includes(step)) throw lib.problem(`mark needs one of the steps of the hour: ${names.join(', ')}. Got: ${step === undefined ? 'nothing' : `"${step}"`}`);
  const minute = round1((now.getTime() - new Date(clock.startedAt).getTime()) / 60000);
  const marks = Array.isArray(clock.marks) ? clock.marks : [];
  const before = marks.find((m) => m.step === step) || null;
  const mark = { step, at: now.toISOString(), minute };
  if (typeof args.note === 'string') mark.note = args.note;
  clock.marks = marks.filter((m) => m.step !== step).concat([mark]).sort((a, b) => a.minute - b.minute);
  lib.writeJson(pack, file, clock);
  const out = { marked: step, atMinute: minute };
  if (before) out.replaced = { atMinute: before.minute };
  lib.print(Object.assign(out, status(clock, now)));
}

if (require.main === module) lib.run(main);

module.exports = { status, plan };
