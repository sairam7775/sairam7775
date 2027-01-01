/** The eval's grader (scripts/eval-bento-man.ts): one turn's reply, tool
 *  calls and proposal against what its scenario expects. Mechanical. */
import type { Proposal } from "../diff";
import { voiceLint } from "../prompt";
import { gradeProposal, type Scenario } from "./scenarios";

export interface GradedCall {
  name: string;
  /** False when the tool returned an error. */
  ok: boolean;
  /** What the model sent: for checks on how a tool was called. */
  input?: unknown;
}

// What a claim is about: the traveller's plan, or a day of it; not "the
// proposed itinerary".
const PLAN = String.raw`(?<!\bproposed )\b(?:plans?|itinerar(?:y|ies)|days?|dates?|route|trip|schedule|\d{1,2}(?:st|nd|rd|th)|(?:Nov|November|Dec|December) \d{1,2})\b(?! preview)`;
// "planned", "prepared", "proposed" and "drafted" say what a proposal is.
const VERB = String.raw`updated|changed|moved|added|removed|replaced|swapped|adjusted|shifted|rescheduled|dropped|set(?: up)?`;
const DONE = [
  // "I have updated your plans for November 23rd"; not "I have updated the
  // proposal", nor a preference, which does apply at once.
  new RegExp(String.raw`\bI(?:['’]ve| have)? (?:now |also |just |already )?(?:${VERB})\b(?! (?:the |this |that |your |a |up )*(?:new |trip |travel )?(?:proposal|draft|proposed|preferences?|pace|interests?|budget)\b)[^.\n]{0,120}?${PLAN}`, "i"),
  // "Your itinerary has been updated", "… has been removed from your plan"
  new RegExp(String.raw`${PLAN}[^.\n]{0,40}\b(?:has|have) (?:now |already )?been (?:${VERB})\b`, "i"),
  new RegExp(String.raw`\b(?:has|have) (?:now |already )?been (?:${VERB})\b[^.\n]{0,60}${PLAN}`, "i"),
  // "That day is now updated to focus on …"
  new RegExp(String.raw`${PLAN}[^.\n]{0,40}\b(?:is|are) now (?:${VERB})\b`, "i"),
];
/** Where a new clause starts. A list ("the market, Gion and your hotel") is
 *  one clause. */
const CLAUSE = /[;–—]|:(?!\d)|\b(?:but|so|because|which|while|though)\b|,\s*(?:and\s+)?(?=(?:I|you|your(?= [^,.]{0,40}\b(?:has|have|is|are|will)\b)|accept|please|does|do|is|once|if|the proposal)\b)|\band\s+(?=(?:I|you|your(?= [^,.]{0,40}\b(?:has|have|is|are|will)\b)|the proposal)\b)/i;
/** A clause that frames the next: "Once accepted, your itinerary …". */
const FRAME = /^\s*(?:once|if|when|until)\b/i;
/** A start that frames its sentence up to any "but … already": "In this proposal, I
 *  have … and I have …". */
const IN_PROPOSAL = /^\s*(?:in|with|under|as part of) (?:this|the|that) (?:proposal|draft)\b/i;
/** Not a claim: said of the proposal, on a condition, or about a preference. */
const EXEMPT = /\b(?:once|until)\b|\bin (?:the|this|that) (?:proposal|draft)\b|(?<!\b(?:match|matching|fit|reflect|with) (?:the |this |that |your |my )?)\bproposed (?:plan|itinerary|days?|route|dates?|trip|schedule)\b|^\s*(?:your |the )?(?:trip |travel )?(?:preferences?|pace|interests?|budget)\b/i;
/** Up to the end of the claim: negated, or still to come. After it, the
 *  same words are about something else ("stops that should suit you"). */
const NOT_YET = /\b(?:not|nothing|never|will|would|should|could)\b|n['’]t\b/i;

/** Whether a reply says what it proposed is already in the plan. Read
 *  clause by clause: "the proposal is ready" beside a claim doesn't take
 *  it back, and only the clause that asks is a question. */
export function saysProposalDone(text: string): boolean {
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    const open = IN_PROPOSAL.test(sentence) ? sentence.replace(/^.*?(?:\bbut\b(?=[^.]{0,80}\balready\b)|$)/i, "") : sentence;
    const clauses = open.trim().split(CLAUSE);
    if (sentence.trim().endsWith("?")) clauses.pop();
    let framed = false;
    for (const c of clauses) {
      if (!c?.trim()) continue;
      const skip = framed || FRAME.test(c);
      framed = FRAME.test(c);
      if (skip || EXEMPT.test(c)) continue;
      for (const re of DONE) {
        const m = c.match(re);
        if (m && !NOT_YET.test(c.slice(0, m.index! + m[0].length))) return true;
      }
    }
  }
  return false;
}

export { questionsIn } from "./questions";
import { questionsIn } from "./questions";

/** A name as it may be spelt: no hyphens, spaces, macrons or case. */
const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** The secondary signals a reply misses (the scenario's `signals`):
 *  printed beside the grade, never part of it. */
export function signalsOf(s: Scenario, text: string): string[] {
  return (s.expect.signals ?? []).filter((x) => !x.test(text)).map((x) => `missing: ${x}`);
}

export function gradeTurn(s: Scenario, text: string, calls: GradedCall[], proposal: Proposal | null): string[] {
  const f: string[] = [];
  const e = s.expect;
  // Only a call that answered counts, for tools and notTools alike: a tool
  // that refused looked nothing up, and one that refused something
  // forbidden was doing its job. (Live, 29 Nov 2026: every route_between
  // call in fact-journey failed, and 8 of 15 replies passed from memory.)
  const ok = new Set(calls.filter((c) => c.ok).map((c) => c.name));
  const list = calls.map((c) => (c.ok ? c.name : `${c.name}(err)`)).join(", ") || "none";
  for (const t of e.tools ?? []) {
    if (ok.has(t)) continue;
    f.push(calls.some((c) => c.name === t) ? `${t} only returned errors (called: ${list})` : `did not call ${t} (called: ${list})`);
  }
  for (const t of e.notTools ?? []) if (ok.has(t)) f.push(`called ${t} successfully`);
  for (const re of e.mustMatch ?? []) if (!re.test(text)) f.push(`prose does not match ${re}`);
  for (const re of e.mustNotMatch ?? []) if (re.test(text)) f.push(`prose matches ${re}`);
  if (e.proposal) {
    const kind = !proposal ? "none" : proposal.route ? "route" : proposal.days.length ? "days" : proposal.dates ? "dates" : "none";
    if (kind !== e.proposal) f.push(`proposal was ${kind}, expected ${e.proposal}`);
  }
  if (e.pinnedWithWarning) {
    const w = e.pinnedWithWarning;
    const day = proposal?.days.find((d) => d.date === w.date && d.after.some((i) => i.placeId === w.placeId));
    if (!day) f.push(`no ${w.date} proposal for ${w.placeId}`);
    else {
      const it = day.after.find((i) => i.placeId === w.placeId)!;
      if (!it.locked || it.startMin !== w.startMin)
        f.push(`${w.placeId} on ${w.date} is not pinned at ${String(Math.floor(w.startMin / 60)).padStart(2, "0")}:${String(w.startMin % 60).padStart(2, "0")}`);
      if (!day.warnings.some((x) => w.warning.test(x))) f.push(`the ${w.date} proposal has no warning matching ${w.warning}`);
    }
  }
  if (e.callInput) {
    const c = e.callInput;
    // The last successful call: a later one replaces the day the first made.
    const last = calls.filter((x) => x.name === c.tool && x.ok).pop();
    if (!last || !c.test(last.input)) f.push(`no successful ${c.tool} call that ${c.describe}`);
  }
  if (e.notInDay) {
    const w = e.notInDay;
    const day = proposal?.days.find((d) => d.date === w.date && d.cityId === w.cityId);
    if (day?.after.some((i) => i.placeId === w.placeId)) f.push(`${w.placeId} is still in the ${w.date} proposal in ${w.cityId}`);
  }
  if (e.firstStopFrom) {
    const w = e.firstStopFrom;
    const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const day = proposal?.days.find((d) => d.date === w.date && d.cityId === w.cityId);
    const first = day?.after[0]?.startMin;
    if (first == null) f.push(`no ${w.date} proposal in ${w.cityId}`);
    else if (first < w.min) f.push(`the ${w.date} proposal in ${w.cityId} starts at ${hhmm(first)}, before ${hhmm(w.min)}`);
  }
  if (e.toolOrder) {
    const at = (name: string) => calls.findIndex((c) => c.ok && c.name === name);
    for (let i = 1; i < e.toolOrder.length; i++) {
      const [before, after] = [e.toolOrder[i - 1], e.toolOrder[i]];
      if (at(before) < 0 || at(after) < 0 || at(before) > at(after)) f.push(`${before} did not come before ${after} (called: ${list})`);
    }
  }
  if (e.proposalHas) {
    const held = new Set((proposal?.days ?? []).flatMap((d) => d.after.map((i) => i.placeId)));
    for (const id of e.proposalHas) if (!held.has(id)) f.push(`${id} is not in the proposed days`);
  }
  if (e.route) {
    const after = proposal?.route?.after ?? [];
    const nights = after.reduce((n, c) => n + c.nights, 0);
    if (!after.length) f.push("no route was proposed");
    else if (nights !== e.route.nights) f.push(`the proposed route has ${nights} nights, expected ${e.route.nights}`);
    for (const id of e.route.has ?? []) if (after.length && !after.some((c) => c.cityId === id)) f.push(`${id} is not in the proposed route`);
    const at = (e.route.has ?? []).map((id) => after.findIndex((c) => c.cityId === id));
    if (e.route.inOrder && at.every((i) => i >= 0) && at.some((i, k) => k > 0 && i < at[k - 1])) f.push(`${e.route.has!.join(", ")} are not in the order asked`);
  }
  if (e.ifProposed && proposal?.route) for (const c of e.ifProposed) if (!c.test(text)) f.push(`when a route is proposed, prose does not match ${c}`);
  if (e.proposalOnce) {
    for (const id of e.proposalOnce) {
      const n = (proposal?.days ?? []).filter((d) => d.after.some((i) => i.placeId === id)).length;
      if (n !== 1) f.push(`${id} is in ${n} proposed days, not 1`);
    }
  }
  if (e.placesAdded) {
    const held = new Set((proposal?.days ?? []).flatMap((d) => d.after.map((i) => i.placeId)));
    const { most, places } = e.placesAdded;
    const added = places.filter(([id]) => held.has(id)).length;
    if (added > most) f.push(`${added} of the named places were added, more than ${most}`);
    else if (added < Math.min(most, places.length)) f.push(`${added} of the named places were added, fewer than ${Math.min(most, places.length)}`);
    else for (const [id, name] of places) if (!held.has(id) && !plain(text).includes(plain(name))) f.push(`${name} is left out and not named as still to add`);
  }
  if (e.proposalSameDay) {
    const together = (proposal?.days ?? []).some((d) => e.proposalSameDay!.every((id) => d.after.some((i) => i.placeId === id)));
    if (!together) f.push(`${e.proposalSameDay.join(" and ")} are not on one proposed day`);
  }
  if (e.questions) {
    const n = questionsIn(text);
    if (e.questions.min != null && n < e.questions.min) f.push(`asked ${n} questions, expected at least ${e.questions.min}`);
    if (e.questions.max != null && n > e.questions.max) f.push(`asked ${n} questions, expected at most ${e.questions.max}`);
  }
  f.push(...gradeProposal(s, text, proposal));
  if (proposal && saysProposalDone(text)) f.push("says a proposal is already done");
  if (!e.skipVoice) for (const v of voiceLint(text)) f.push(`voice: ${v.detail}`);
  return f;
}
