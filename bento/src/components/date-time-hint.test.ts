import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { DateInput, TimeInput } from "./form-controls";

// Safari on iPhone draws an empty date or time field as a blank box once the
// field drops the browser's own look (globals.css). DateInput and TimeInput
// put a hint over an empty one, so side-by-side date and time boxes say which
// is which; globals.css shows it only where the browser draws nothing itself.
const html = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(el);
const hintOf = (markup: string) => markup.match(/<span[^>]*class="field-hint"[^>]*>([^<]*)<\/span>/);
const noop = () => {};
/** The hint's words, or an error when there is none. */
const hintText = (markup: string) => { const m = hintOf(markup); if (!m) throw new Error(`no hint in ${markup}`); return m[1]; };

describe("an empty date or time field says what it is", () => {
  it("an empty date field carries the date hint", () => {
    expect(hintText(html(createElement(DateInput, { id: "d", value: "", onChange: noop })))).toBe(copy.form.dateHint);
    expect(hintText(html(createElement(DateInput, { id: "d" })))).toBe(copy.form.dateHint);
    expect(hintText(html(createElement(DateInput, { id: "d", defaultValue: "" })))).toBe(copy.form.dateHint);
  });

  it("an empty time field carries the time hint", () => {
    expect(hintText(html(createElement(TimeInput, { id: "t", value: "", onChange: noop })))).toBe(copy.form.timeHint);
    expect(hintText(html(createElement(TimeInput, { id: "t" })))).toBe(copy.form.timeHint);
  });

  it("a date and time field carries the date-and-time hint", () => {
    expect(hintText(html(createElement(DateInput, { id: "d", type: "datetime-local" })))).toBe(copy.form.dateTimeHint);
  });

  it("a filled field shows no hint, so it looks as before", () => {
    expect(hintOf(html(createElement(DateInput, { id: "d", value: "2027-03-10", onChange: noop })))).toBeNull();
    expect(hintOf(html(createElement(DateInput, { id: "d", defaultValue: "2027-03-10" })))).toBeNull();
    expect(hintOf(html(createElement(TimeInput, { id: "t", value: "15:00", onChange: noop })))).toBeNull();
  });

  it("the hint is hidden from screen readers and named by nothing, so the field's label stays its name", () => {
    const markup = html(createElement(DateInput, { id: "d", "aria-describedby": "d-hint" }));
    const hint = hintOf(markup)?.[0] ?? "";
    expect(hint).toContain('aria-hidden="true"');
    expect(hint).not.toMatch(/\sid=/);
    // The field keeps what it was given, and the hint is never its description.
    expect(markup).toMatch(/<input[^>]*type="date"[^>]*id="d"|<input[^>]*id="d"[^>]*type="date"/);
    expect(markup).toContain('aria-describedby="d-hint"');
  });

  it("the hint follows the field in one box, so a disabled field dims its hint too", () => {
    const markup = html(createElement(TimeInput, { id: "t", disabled: true }));
    expect(markup).toMatch(/^<span class="[^"]*\bfield-box\b[^"]*"><input[^>]*type="time"[^>]*\/><span[^>]*class="field-hint"/);
  });

  it("layout classes go on the box, the field's own look on the field", () => {
    const markup = html(createElement(TimeInput, { id: "t", className: "look", boxClassName: "w-[7.5rem] shrink-0" }));
    expect(markup).toMatch(/^<span class="field-box w-\[7\.5rem\] shrink-0">/);
    expect(markup).toMatch(/<input[^>]*class="look"/);
  });
});
