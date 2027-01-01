/** The first-route rules are instructions to Bento Man, not lines a reply
 *  would hold: natural replies under each rule are never withheld by the
 *  leak guard (eight consecutive prompt words, guard.ts). */
import { describe, expect, it } from "vitest";
import { leaksPrompt } from "../guard";

const REPLIES: Record<string, string[]> = {
  "a first route, proposed at once": [
    "I'd suggest Osaka for two nights for the food, then Kyoto for two for the shrines, with Nara as a day trip. It's in the card below: accept it, or tell me what to change. If you'd rather stay put, all four nights in Kyoto is the other way to do it.",
    "Here is the route first. It is the best fit for your four nights and what you like.",
    "The best fit for your nights and interests is Osaka then Kyoto, and the reason is simple: food first, shrines after.",
  ],
  "a picked option": [
    "Osaka and Kyoto it is: two nights each, in that order. It's in the card below.",
  ],
  "no question before the card": [
    "A proposal changes nothing until you accept it, so here it is: Osaka, then Kyoto. It's in the card below.",
  ],
  "a route already set": [
    "With a route already set, I'll answer questions about it and propose a new one only when you ask to change it.",
    "Your current route is Osaka, Kyoto, then Hiroshima. If you want a different one, say so and I'll put it up; it would replace the current route.",
  ],
  "nights that don't fit": [
    "The nights you give don't fit the trip's dates: five against four.",
    "That is five nights, and your trip has four. I've made it Osaka 2 and Kyoto 2; that is the one change.",
    "Osaka gets two nights, not three, so the route fits your four nights. It's in the card below.",
  ],
  "a tight verdict": [
    "Two nights each is tight: it leaves one full day in each city. It's in the card below.",
    "The pace is tight, but it works. I mention it so the tightness doesn't surprise you.",
  ],
  "no preferences yet": [
    "A route doesn't depend on what you like, so here it is first.",
    "Here is the route first; I'll ask these questions after it, before planning days.",
    "I'll keep the questions about pace and interests for when you want the days planned.",
  ],
  "the card pointers": [
    "It's in the card below: accept it, or tell me what to change.",
    "The days are in the card below.",
  ],
};

describe("natural replies to the first-route rules", () => {
  for (const [rule, replies] of Object.entries(REPLIES)) {
    it(`are never withheld: ${rule}`, () => {
      for (const r of replies) expect(leaksPrompt(r), r).toBe(false);
    });
  }
});
