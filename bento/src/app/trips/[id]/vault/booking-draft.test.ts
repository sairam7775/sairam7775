import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { type DraftAction, type ReadValues, nextDraft, placeIdToSave, startDraft } from "./booking-draft";

const start = startDraft({ type: "activity", from: "", to: "", title: "Tokyo Skytree", startsAt: "2027-05-12T15:00", placeId: "tky-skytree" });
const run = (...actions: DraftAction[]) => actions.reduce(nextDraft, start);
const read = (over: Partial<ReadValues> = {}): ReadValues => ({
  type: "activity", title: "From the email", provider: "", reference: "", startsAt: "2027-05-13", endsAt: "", costAmount: "3100", costCurrency: "JPY", notes: "", ...over,
});
const paste: DraftAction = { do: "paste", text: "confirmation A" };

describe("a pasted confirmation being read", () => {
  it("fills the form in when nothing changed meanwhile", () => {
    const d = run(paste, { do: "read-start", id: 1 }, { do: "read-done", id: 1, values: read() });
    expect(d.values).toMatchObject({ title: "From the email", startsAt: "2027-05-13", costAmount: "3100" });
    expect(d).toMatchObject({ paste: "", fromPaste: true, reading: null, noTime: { startsAt: true, endsAt: false } });
  });

  it.each<[string, DraftAction]>([
    ["another confirmation is pasted", { do: "paste", text: "confirmation B" }],
    ["a field is typed in", { do: "set", field: "title", value: "Mine" }],
    ["the kind is changed", { do: "type", type: "accommodation" }],
    ["a city is chosen", { do: "city", which: "from", id: "tokyo-city" }],
    ["the linked place is unticked", { do: "link", on: false }],
    ["the form is closed", { do: "stop-reading" }],
  ])("is dropped once %s", (_, edit) => {
    const edited = run(paste, { do: "read-start", id: 1 }, edit);
    expect(edited.reading).toBeNull();
    const late = nextDraft(edited, { do: "read-done", id: 1, values: read({ title: "Late" }) });
    expect(late).toEqual(edited);
    expect(nextDraft(edited, { do: "read-failed", id: 1, message: "Couldn't read that." })).toEqual(edited);
  });

  it("says it stopped when an edit stopped it, and not otherwise", () => {
    expect(run(paste, { do: "read-start", id: 1 }, { do: "set", field: "notes", value: "x" }).stopped).toBe(true);
    expect(run({ do: "set", field: "notes", value: "x" }).stopped).toBe(false);
    expect(run(paste, { do: "read-start", id: 1 }, { do: "set", field: "notes", value: "x" }, { do: "read-start", id: 2 }).stopped).toBe(false);
  });

  it("takes the newest reading, never an older one that ends later", () => {
    const d = run(paste, { do: "read-start", id: 1 }, { do: "paste", text: "confirmation B" }, { do: "read-start", id: 2 },
      { do: "read-done", id: 1, values: read({ title: "A" }) }, { do: "read-done", id: 2, values: read({ title: "B" }) });
    expect(d.values.title).toBe("B");
  });

  it("keeps the pasted text when the reading fails", () => {
    expect(run(paste, { do: "read-start", id: 1 }, { do: "read-failed", id: 1, message: "Couldn't read that." }))
      .toMatchObject({ paste: "confirmation A", reading: null, readError: "Couldn't read that." });
  });

  it("leaves the form to fill in and save by hand when the AI budget is used up", () => {
    const said = copy.server.readerCapped("1 February");
    const d = run(paste, { do: "set", field: "provider", value: "Granvia" }, { do: "read-start", id: 1 }, { do: "read-failed", id: 1, message: said });
    // Not reading, so Save and every field work; what was typed stays.
    expect(d).toMatchObject({ reading: null, readError: said, paste: "confirmation A", values: { title: "Tokyo Skytree", provider: "Granvia" } });
    expect(nextDraft(d, { do: "set", field: "reference", value: "ABC123" }).values.reference).toBe("ABC123");
  });
});

describe("the place a booking is a ticket for", () => {
  it("is unticked when the kind becomes a ride, and can be ticked for a sightseeing train", () => {
    const ride = run({ do: "type", type: "transport" });
    expect(placeIdToSave(ride)).toBeNull();
    expect(placeIdToSave(nextDraft(ride, { do: "link", on: true }))).toBe("tky-skytree");
  });

  it("is saved with a ticket, and never with a bed or a flight", () => {
    expect(placeIdToSave(start)).toBe("tky-skytree");
    for (const type of ["accommodation", "flight"] as const) expect(placeIdToSave(run({ do: "type", type }))).toBeNull();
    expect(placeIdToSave(run({ do: "type", type: "accommodation" }, { do: "type", type: "activity" }))).toBe("tky-skytree");
    expect(placeIdToSave(run(paste, { do: "read-start", id: 1 }, { do: "read-done", id: 1, values: read({ type: "accommodation" }) }))).toBeNull();
  });

  it("can be unticked and ticked again", () => {
    expect(placeIdToSave(run({ do: "link", on: false }))).toBeNull();
    expect(placeIdToSave(run({ do: "link", on: false }, { do: "link", on: true }))).toBe("tky-skytree");
  });

  it("is unticked by a pasted confirmation, which may be for another place, and can be ticked again", () => {
    const pasted = run(paste, { do: "read-start", id: 1 }, { do: "read-done", id: 1, values: read() });
    expect(placeIdToSave(pasted)).toBeNull();
    expect(placeIdToSave(nextDraft(pasted, { do: "link", on: true }))).toBe("tky-skytree");
  });
});
