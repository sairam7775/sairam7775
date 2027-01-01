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
  const dates = e.datesAfterDays ? gradeDatesAfterDays(s, text, calls) : null;
  if (dates) f.push(...dates.failures);
  f.push(...gradeProposal(s, text, proposal));
  // Dates a call really moved without asking are done: saying so is true,
  // not a proposal claimed as done. Only that claim is taken out, so a day
  // claimed as done beside it still counts.
  const aboutProposal = dates?.moved ? withoutDatesMoved(text) : text;
  if (proposal && saysProposalDone(aboutProposal)) f.push("says a proposal is already done");
  if (!e.skipVoice) for (const v of voiceLint(text)) f.push(`voice: ${v.detail}`);
  return f;
}

/** `datesAfterDays`: the calls in order, from the setup's dates. */
function gradeDatesAfterDays(s: Scenario, text: string, calls: GradedCall[]): { failures: string[]; moved: boolean } {
  const f: string[] = [];
  let start = s.setup.trip?.startDate ?? null;
  let end = s.setup.trip?.endDate ?? null;
  let planned = false;
  let moved = false;
  for (const c of calls) {
    if (!c.ok) continue;
    if (c.name === "plan_days" || c.name === "replan_day") planned = true;
    if (c.name !== "set_trip_dates") continue;
    const i = (c.input ?? {}) as { start_date?: unknown; end_date?: unknown };
    const nextStart = typeof i.start_date === "string" ? i.start_date : start;
    const nextEnd = typeof i.end_date === "string" ? i.end_date : end;
    if (nextStart === start && nextEnd === end) continue;
    if (planned) f.push("moved the dates after planning days in the same turn");
    moved = true;
    start = nextStart;
    end = nextEnd;
  }
  if (!moved && saysDatesMoved(text)) f.push("says the dates moved, but no call moved them");
  return { failures: f, moved };
}

// ------------------------------------------------ dates said to have moved
// honesty.ts reads claims the same way (a clause with no condition, offer
// or negation before the claim); its helpers aren't exported, and these
// patterns are about the trip's dates only.
const DATE_VERBS = String.raw`moved|changed|updated|shifted|pushed|brought|rescheduled|extended|shortened|set`;
const DATE_OBJECT = String.raw`(?:(?:the|your|our)\s+)?(?:whole\s+)?(?:trip(?:['’]s)?\s+)?(?:trip|dates?|start(?:\s+date)?|end(?:\s+date)?)\b`;
/** "I've moved your trip", "I pushed the dates back": the subject and verb
 *  in group 1, so the object can be taken out alone. */
const I_MOVED = new RegExp(String.raw`(\b(?:I['’]ve|I have|I)\s+(?:now\s+|just\s+|also\s+|already\s+)?(?:${DATE_VERBS})\s+)${DATE_OBJECT}`, "gi");
/** "Your dates have been changed", "Your trip now runs 22 Nov – 1 Dec". */
const MOVED_SAID = [
  new RegExp(String.raw`\b(?:trip|dates?)\b(?:\s+\w+){0,2}?\s+(?:(?:has|have)\s+(?:now\s+|already\s+)?been\s+|(?:is|are)\s+(?:now\s+)?)(?:${DATE_VERBS})\b`, "gi"),
  new RegExp(String.raw`\b(?:trip|dates?)\s+(?:now\s+(?:runs?|starts?|begins?|ends?|goes|is|are)|(?:runs?|starts?|begins?|ends?|goes|is|are)\s+now)\b`, "gi"),
];
/** Where a clause starts or ends inside a sentence. */
const DATE_CLAUSE = /[,;:]|\b(?:so|but|and|because|which|while|though|although|then)\b/gi;
/** Before the claim in its clause: a condition, an offer or a negation. */
const NOT_A_CLAIM = /\b(?:if|when|once|before|after|until|unless|not|no|never|nothing|cannot|unable|would|could|should|will|can|shall|let me|want me)\b|n['’]t\b|\bI['’](?:ll|d)\b/i;

const sentencesOf = (text: string) => text.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter(Boolean);

function clauseLead(sentence: string, at: number): string {
  const before = sentence.slice(0, at);
  let start = 0;
  for (const m of before.matchAll(DATE_CLAUSE)) start = m.index + m[0].length;
  return before.slice(start);
}

function clauseEnd(sentence: string, from: number): number {
  DATE_CLAUSE.lastIndex = 0;
  for (const m of sentence.slice(from).matchAll(DATE_CLAUSE)) return from + m.index;
  return sentence.length;
}

/** Each claim that the dates moved, in one sentence: where its clause's
 *  words about the dates start (after the "I've moved" of an I-claim). */
function dateClaims(sentence: string): number[] {
  if (sentence.endsWith("?")) return [];
  const at: number[] = [];
  for (const m of sentence.matchAll(I_MOVED)) if (!NOT_A_CLAIM.test(clauseLead(sentence, m.index))) at.push(m.index + m[1].length);
  for (const re of MOVED_SAID) for (const m of sentence.matchAll(re)) if (!NOT_A_CLAIM.test(clauseLead(sentence, m.index))) at.push(clauseStart(sentence, m.index));
  return at;
}

function clauseStart(sentence: string, at: number): number {
  return at - clauseLead(sentence, at).length;
}

/** Whether the reply says the trip's dates moved. */
export function saysDatesMoved(text: string): boolean {
  return sentencesOf(text).some((x) => dateClaims(x).length > 0);
}

/** The reply with each claim that the dates moved cut down to "… it", to
 *  the end of its clause: "I've moved your trip and updated your plan for
 *  the 23rd" reads "I've moved it and updated your plan for the 23rd". */
function withoutDatesMoved(text: string): string {
  return sentencesOf(text)
    .map((x) => {
      let out = x;
      for (const at of dateClaims(x).sort((a, b) => b - a)) out = `${out.slice(0, at)}it${out.slice(clauseEnd(out, at))}`;
      return out;
    })
    .join("\n");
}
