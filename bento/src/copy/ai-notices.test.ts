/** The two places a page says what Bento's AI does before it is used: the
 *  note beside the booking form's "Read it" and the line under Bento Man's
 *  message box. Each must say what the privacy page says, and what the code
 *  really sends. */
import { describe, expect, it } from "vitest";
import { copy } from "./index";
import { PARSE_MODEL } from "@/lib/vault/parse";
import { redactConfirmation } from "@/lib/vault/redact";

const PROVIDERS = ["gemini", "anthropic"] as const;
// The privacy page's paragraph about the confirmation reader.
const readerParagraph = (chat: (typeof PROVIDERS)[number]) => copy.privacy.sections.bentoMan.body(chat).split("\n\n")[1];
// The company the privacy page says Bento Man's chat goes to.
const chatCompany = (chat: (typeof PROVIDERS)[number]) => copy.privacy.sections.bentoMan.body(chat).match(/Today that provider is ([^.,]+\))/)?.[1];
// Every company named the way these lines name one: "Anthropic (Claude)".
const named = (line: string) => [...line.matchAll(/\b[A-Z][A-Za-z]+ \([A-Z][A-Za-z]+\)/g)].map((m) => m[0]);
const MODEL_COMPANIES = /Anthropic|Claude|Google|Gemini|OpenAI|Mistral|Meta|Microsoft|DeepSeek/g;
const TAKEN_OUT = "booking references, email addresses, phone numbers and long card or ticket numbers";

describe("the note beside Read it", () => {
  const note = copy.vault.form.readNote;

  it("names the company the reader really sends to, as the privacy page does", () => {
    // parse.ts calls a Claude model through Anthropic's API.
    expect(PARSE_MODEL).toMatch(/^claude-/);
    expect(note).toContain("Anthropic (Claude)");
    for (const chat of PROVIDERS) expect(readerParagraph(chat)).toContain("Anthropic (Claude)");
  });

  it("names that company and no other, on both sides", () => {
    expect(named(copy.vault.form.readNote)).toEqual(["Anthropic (Claude)"]);
    expect(new Set(copy.vault.form.readNote.match(MODEL_COMPANIES))).toEqual(new Set(["Anthropic", "Claude"]));
    for (const chat of PROVIDERS) {
      expect(named(readerParagraph(chat))).toEqual(["Anthropic (Claude)"]);
      expect(new Set(readerParagraph(chat).match(MODEL_COMPANIES))).toEqual(new Set(["Anthropic", "Claude"]));
    }
  });

  it("says the reader sees nothing else, not Claude: Bento Man may be Claude too, and he sees the trip", () => {
    expect(note).toContain("The reader sees nothing else of your trip.");
    expect(note).not.toMatch(/Claude sees/);
  });

  it("asks for every field to be checked, after what is reliable", () => {
    expect(note).toMatch(/Bento saves nothing until you press Save, so check each field first: the reader can misread an email\.$/);
  });

  it("lists what is taken out first, in the privacy page's words, and each of them really goes", () => {
    expect(note).toContain(TAKEN_OUT);
    for (const chat of PROVIDERS) expect(readerParagraph(chat)).toContain(TAKEN_OUT);
    const values = ["Booking reference: QX7K2M9", "a.traveller@example.com", "+81 3 1234 5678", "4111 1111 1111 1111"];
    const { text } = redactConfirmation(`Booking reference: QX7K2M9\nEmail a.traveller@example.com\nTel: +81 3 1234 5678\nCard 4111 1111 1111 1111\nHotel Kanra Kyoto, 12 May`);
    for (const v of values) expect(text).not.toContain(v.replace(/^Booking reference: /, ""));
    expect(text).toContain("Hotel Kanra Kyoto, 12 May");
  });

  it("says names are still sent, and asks for anything else to be taken out by hand", () => {
    expect(note).toMatch(/names included/);
    for (const chat of PROVIDERS) expect(readerParagraph(chat)).toMatch(/including names/);
    expect(note).toMatch(/Delete anything else you'd rather not send/);
  });

  it("says Bento saves nothing until Save, never that nothing is kept anywhere", () => {
    expect(note).toContain("Bento saves nothing until you press Save");
    for (const chat of PROVIDERS) expect(readerParagraph(chat)).toContain("Bento saves nothing until you press Save");
    // "Nothing is saved" read as a promise for the company too.
    const said = [copy.vault.form.pastePlaceholder, note, ...PROVIDERS.map(readerParagraph)];
    for (const line of said) expect(line).not.toMatch(/nothing is saved/i);
  });
});

describe("the line under Bento Man's message box", () => {
  it("says what to rely on first, then that his words come from an AI model, named as the privacy page names it", () => {
    for (const chat of PROVIDERS) {
      const line = copy.chat.trust(chat);
      expect(line.startsWith("Times, trains and opening hours come from Bento's own place and train information")).toBe(true);
      expect(line).toMatch(/\bAI\b/);
      expect(chatCompany(chat)).toBeTruthy();
      expect(line).toContain(chatCompany(chat));
      expect(named(line)).toEqual([chatCompany(chat)]);
      expect(new Set(line.match(MODEL_COMPANIES))).toEqual(new Set(chatCompany(chat)!.match(MODEL_COMPANIES)));
    }
    expect(chatCompany("gemini")).toBe("Google (Gemini)");
  });

  it("still says it is an AI when the provider can't be named, and names none", () => {
    const line = copy.chat.trust(null);
    expect(line).toMatch(/\bAI\b/);
    expect(line).not.toMatch(/Google|Anthropic/);
  });

  it("says he can be wrong, and that the plan is what counts", () => {
    for (const chat of [...PROVIDERS, null]) expect(copy.chat.trust(chat)).toMatch(/can sometimes be wrong: what your plan and proposals show is what counts\.$/);
  });

  it("links to the privacy section about him", () => {
    expect(copy.chat.trustLink).toBeTruthy();
    expect(Object.keys(copy.privacy.sections)).toContain("bentoMan");
  });

  it("labels him as AI beside his name", () => {
    expect(copy.chat.aiLabel).toBe("AI guide");
  });
});

describe("the privacy page with a provider it can't name", () => {
  it("names no company for Bento Man, and still names the reader's", () => {
    const [chat, reader] = copy.privacy.sections.bentoMan.body(null).split("\n\n");
    expect(chat).toMatch(/AI model provider/);
    expect(chat).not.toMatch(new RegExp(MODEL_COMPANIES.source));
    expect(named(reader)).toEqual(["Anthropic (Claude)"]);
    expect(copy.privacy.sections.who.body(null, false)).toMatch(/Anthropic \(reading pasted confirmations\)/);
    expect(copy.privacy.sections.who.body(null, false)).not.toMatch(/Google \(Bento Man\)|Anthropic \(Bento Man/);
    expect(copy.privacy.sections.where.body(null)).toMatch(/Pasted confirmations are read by Anthropic/);
    expect(copy.privacy.sections.where.body(null)).not.toMatch(/Bento Man's replies (are made by|and)/);
  });
});
