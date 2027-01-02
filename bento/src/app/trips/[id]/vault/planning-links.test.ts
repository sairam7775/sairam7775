/** Bookings as a side page: the way back to planning, the calm empty state
 *  before any day is planned, and a real way to add dates. */
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics/client", () => ({ track }));
vi.mock("./actions", () => ({ dismissGap: async () => {}, restoreGap: async () => {} }));

const { BackToPlanLink, VaultCalm, rescrollForm } = await import("./planning-links");
const { CoverageRibbon } = await import("./gap-cards");
const { copy } = await import("@/copy");

const TRIP = "11111111-1111-4111-8111-111111111111";
const t = copy.vault;

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const el = node as ReactElement<Record<string, unknown>>;
  return [el, ...elements(el.props.children as ReactNode)];
}

beforeEach(() => track.mockClear());

describe("BackToPlanLink", () => {
  it("goes to the plan, marked for the tour", () => {
    const out = renderToStaticMarkup(createElement(BackToPlanLink, { tripId: TRIP, calm: false }));
    expect(out).toContain(`href="/trips/${TRIP}"`);
    expect(out).toContain(`data-tour="back-to-plan"`);
    expect(out).toContain(t.backToPlan);
  });

  it("counts its use by name and state only", () => {
    const link = elements(BackToPlanLink({ tripId: TRIP, calm: true })).find((e) => e.props.href === `/trips/${TRIP}`)!;
    (link.props.onClick as () => void)();
    expect(track).toHaveBeenCalledWith("back_to_planning", { calm: true });
  });
});

describe("VaultCalm", () => {
  it("says nothing is recorded yet and there's no rush, with no buttons of its own", () => {
    const out = renderToStaticMarkup(createElement(VaultCalm));
    expect(out).toContain(t.calm.title);
    expect(out).toContain(t.calm.body);
    // The way back sits under Bento Man's bubble; the form has the one Add a booking.
    expect(out).not.toContain("<a");
    expect(out).not.toContain(t.severity.blocking);
  });
});

describe("VaultCalm with something booked", () => {
  it("says so, and what the page lists later, never that nothing is recorded", () => {
    const out = renderToStaticMarkup(createElement(VaultCalm, { booked: true }));
    expect(out).toContain(t.calm.bookedTitle.replace(/'/g, "&#x27;"));
    expect(out).toContain(t.calm.bookedBody.replace(/'/g, "&#x27;"));
    expect(out).not.toMatch(/nothing recorded/i);
  });
});

describe("VaultCalm on a route Bento can't plan days in", () => {
  it("promises nothing that waits on planned days", () => {
    const out = renderToStaticMarkup(createElement(VaultCalm, { plannable: false }));
    expect(out).toContain(t.calm.title);
    expect(out).toContain(t.calm.bodyNotCovered.replace(/'/g, "&#x27;"));
    expect(t.calm.bodyNotCovered).not.toMatch(/days are planned|booked something/i);
  });
});

describe("VaultCalm on a same-day trip", () => {
  it("never mentions nights or beds, booked or not", () => {
    const plain = renderToStaticMarkup(createElement(VaultCalm, { sameDay: true }));
    expect(plain).toContain(t.calm.title);
    expect(plain).toContain(t.calm.bodySameDay);
    const booked = renderToStaticMarkup(createElement(VaultCalm, { sameDay: true, booked: true }));
    expect(booked).toContain(t.calm.bookedTitle);
    expect(booked).toContain(t.calm.bookedBodySameDay);
    const notCovered = renderToStaticMarkup(createElement(VaultCalm, { sameDay: true, plannable: false }));
    expect(notCovered).toContain(t.calm.bodySameDay);
    for (const out of [plain, booked, notCovered]) expect(out).not.toMatch(/night|bed/i);
  });

  it("leaves other trips' words as they were", () => {
    expect(renderToStaticMarkup(createElement(VaultCalm, {}))).toContain(t.calm.body.replace(/'/g, "&#x27;"));
    expect(renderToStaticMarkup(createElement(VaultCalm, { booked: true }))).toContain(t.calm.bookedBody.replace(/'/g, "&#x27;"));
  });
});

describe("CoverageRibbon with no dates", () => {
  it("links to adding the dates on the plan", () => {
    const out = renderToStaticMarkup(createElement(CoverageRibbon, { tripId: TRIP, nights: [], covered: 0, sameDay: false }));
    expect(out).toContain(t.ribbon.noDates);
    expect(out).not.toContain(t.ribbon.sameDay);
    expect(out).toContain(`href="/trips/${TRIP}#trip-edit"`);
    expect(out).toContain(t.ribbon.addDates);
  });

  it("has no such link once there are nights", () => {
    const out = renderToStaticMarkup(createElement(CoverageRibbon, { tripId: TRIP, nights: [{ date: "2027-04-10", cityId: "kyoto", cityName: "Kyoto", covered: false, bookingTitle: null }], covered: 0, sameDay: false }));
    expect(out).not.toContain("#trip-edit");
    expect(out).not.toContain(t.ribbon.noDates);
    expect(out).not.toContain(t.ribbon.sameDay);
    expect(out).toContain(t.ribbon.covered(0, 1));
  });
});

describe("CoverageRibbon with an arrival date and no leaving date", () => {
  it("says the nights can't be counted without a leaving date, never that the trip has no dates, and keeps the way to add it", () => {
    const out = renderToStaticMarkup(createElement(CoverageRibbon, { tripId: TRIP, nights: [], covered: 0, sameDay: false, arrivalOnly: true }));
    expect(out).toContain(t.ribbon.arrivalOnly.replace(/'/g, "&#x27;"));
    expect(out).not.toContain(t.ribbon.noDates);
    expect(t.ribbon.arrivalOnly).toMatch(/leaving date/);
    expect(out).toContain(`href="/trips/${TRIP}#trip-edit"`);
    expect(out).toContain(t.ribbon.addDates);
  });
});

describe("CoverageRibbon on a same-day trip (arrive and leave the same day)", () => {
  it("says there are no nights to cover, never that dates are missing, and offers no way to add them", () => {
    const out = renderToStaticMarkup(createElement(CoverageRibbon, { tripId: TRIP, nights: [], covered: 0, sameDay: true }));
    expect(out).toContain(t.ribbon.sameDay);
    expect(out).not.toContain(t.ribbon.noDates);
    expect(out).not.toContain("#trip-edit");
    expect(out).not.toContain(t.ribbon.addDates);
    expect(t.ribbon.sameDay).not.toMatch(/dates/i);
  });

  it("still draws the nights if any are given", () => {
    const out = renderToStaticMarkup(createElement(CoverageRibbon, { tripId: TRIP, nights: [{ date: "2027-04-10", cityId: "kyoto", cityName: "Kyoto", covered: false, bookingTitle: null }], covered: 0, sameDay: true }));
    expect(out).not.toContain(t.ribbon.sameDay);
    expect(out).toContain(t.ribbon.covered(0, 1));
  });
});

describe("rescrollForm: the form's block brought back into view once, unless the traveller has moved", () => {
  const frames = () => {
    const queue: (() => void)[] = [];
    return { frame: (cb: () => void) => queue.push(cb), flush: () => { while (queue.length) queue.shift()!(); } };
  };

  it("scrolls once the page has settled", () => {
    const f = frames();
    const scroll = vi.fn();
    rescrollForm({ target: new EventTarget(), scroll, frame: f.frame, position: () => 0 });
    f.flush();
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it("only when the page is still at its top: if it has moved (the hash scroll held, or the traveller scrolled before the page was ready), it stays", () => {
    const f = frames();
    const scroll = vi.fn();
    rescrollForm({ target: new EventTarget(), scroll, frame: f.frame, position: () => 352 });
    f.flush();
    expect(scroll).not.toHaveBeenCalled();
  });

  it("leaves the page alone once the traveller has touched, scrolled or pressed a key", () => {
    for (const type of ["touchstart", "wheel", "keydown", "pointerdown"]) {
      const f = frames();
      const target = new EventTarget();
      const scroll = vi.fn();
      rescrollForm({ target, scroll, frame: f.frame, position: () => 0 });
      target.dispatchEvent(new Event(type));
      f.flush();
      expect(scroll, type).not.toHaveBeenCalled();
    }
  });
});
