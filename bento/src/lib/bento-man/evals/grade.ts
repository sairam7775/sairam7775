/** The eval's grader (scripts/eval-bento-man.ts): one turn's reply, tool
 *  calls and proposal against what its scenario expects. Mechanical. */
import type { Proposal } from "../diff";
import { voiceLint } from "../prompt";
import { gradeProposal, type Scenario } from "./scenarios";

export interface GradedCall {
  name: string;
  /** False when the tool returned an error. */
  ok: boolean;
}

// What a claim is about: the traveller's plan, or a day of it.
const PLAN = String.raw`\b(?:plans?|itinerar(?:y|ies)|days?|dates?|route|trip|schedule|\d{1,2}(?:st|nd|rd|th)|(?:Nov|November|Dec|December) \d{1,2})\b`;
// "planned", "prepared", "proposed" and "drafted" say what a proposal is.
const VERB = String.raw`updated|changed|moved|added|removed|replaced|swapped|adjusted|shifted|rescheduled|dropped|set(?: up)?`;
const DONE = [
  // "I have updated your plans for November 23rd"
  new RegExp(String.raw`\bI(?:['’]ve| have)? (?:now |also |just |already )?(?:${VERB})\b[^.;\n]{0,120}?${PLAN}`, "i"),
  // "Your itinerary has been updated", "… has been removed from your plan"
  new RegExp(String.raw`${PLAN}[^.;\n]{0,40}\b(?:has|have) (?:now |already )?been (?:${VERB})\b`, "i"),
  new RegExp(String.raw`\b(?:has|have) (?:now |already )?been (?:${VERB})\b[^.;\n]{0,60}${PLAN}`, "i"),
  // "That day is now updated to focus on …"
  new RegExp(String.raw`${PLAN}[^.;\n]{0,40}\b(?:is|are) now (?:${VERB})\b`, "i"),
];
// Said of the proposal, of a preference (which does apply at once), or not
// said to have happened.
const NOT_DONE = /\b(?:proposal|proposed|propose|suggest\w*|draft|preferences?|pace|interests?|budget|once you|if you|not|nothing|never)\b|n['’]t\b/i;

/** Whether a reply says what it proposed is already in the plan. */
export function saysProposalDone(text: string): boolean {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s && !s.endsWith("?"))
    .some((s) => !NOT_DONE.test(s) && DONE.some((re) => re.test(s)));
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
  f.push(...gradeProposal(s, text, proposal));
  if (proposal && saysProposalDone(text)) f.push("says a proposal is already done");
  if (!e.skipVoice) for (const v of voiceLint(text)) f.push(`voice: ${v.detail}`);
  return f;
}
