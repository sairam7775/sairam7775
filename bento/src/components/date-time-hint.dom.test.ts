// @vitest-environment jsdom
import { act, createElement, createRef, type Ref } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { copy } from "@/copy";
import { DateInput, TimeInput } from "./form-controls";

// The hint on an empty date or time field (date-time-hint.test.ts checks the
// first render) has to follow the field's value when no prop carries it: a
// field the traveller fills in uncontrolled (the ready-made start date), a
// form reset, and a value the browser puts back on a restored page, which
// arrive without a change event. jsdom runs React's effects and events here;
// globals.css decides where the hint shows, which jsdom doesn't model.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLElement;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
/** Lets effects run (they run as act ends), then the frame they asked for. */
const settle = () => act(async () => { await frame(); });
const field = () => container.querySelector("input")!;
const hint = () => container.querySelector(".field-hint")?.textContent ?? null;

/** A form holding one field, drawn in the browser way (createRoot). */
async function draw(el: ReturnType<typeof createElement>) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root!.render(createElement("form", null, el)));
  await settle();
}

/** Types a value as the browser does: the value changes, then "input" fires. */
async function type(value: string) {
  await act(async () => {
    const input = field();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("an uncontrolled date field's hint follows its value", () => {
  it("goes once a date is typed or picked", async () => {
    await draw(createElement(DateInput, { id: "start", name: "startDate", defaultValue: "" }));
    expect(hint()).toBe(copy.form.dateHint);
    await type("2027-03-10");
    expect(field().value).toBe("2027-03-10");
    expect(hint()).toBeNull();
  });

  it("comes back when the form is reset to an empty field", async () => {
    await draw(createElement(DateInput, { id: "start", name: "startDate", defaultValue: "" }));
    await type("2027-03-10");
    expect(hint()).toBeNull();
    act(() => field().form!.reset());
    await settle();
    expect(field().value).toBe("");
    expect(hint()).toBe(copy.form.dateHint);
  });

  it("isn't drawn over a value the browser put back on a restored page", async () => {
    // The server's page, with the field empty; the browser then restores the
    // traveller's date into it before React takes the page over (hydrates).
    container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(createElement("form", null, createElement(DateInput, { id: "start", name: "startDate", defaultValue: "" })));
    field().value = "2027-03-10";
    act(() => { root = hydrateRoot(container, createElement("form", null, createElement(DateInput, { id: "start", name: "startDate", defaultValue: "" }))); });
    await settle();
    expect(field().value).toBe("2027-03-10");
    expect(hint()).toBeNull();
  });
});

describe("a caller's ref", () => {
  it("reaches the field and leaves the hint working", async () => {
    const ref = createRef<HTMLInputElement>();
    await draw(createElement(TimeInput, { id: "t", defaultValue: "", ref }));
    expect(ref.current).toBe(field());
    await type("15:00");
    expect(hint()).toBeNull();
    act(() => field().form!.reset());
    await settle();
    expect(hint()).toBe(copy.form.timeHint);
  });

  it("a function ref is called with the field, and with nothing once it goes", async () => {
    const seen: (HTMLInputElement | null)[] = [];
    const ref: Ref<HTMLInputElement> = (node) => { seen.push(node); };
    await draw(createElement(DateInput, { id: "d", defaultValue: "", ref }));
    expect(seen).toEqual([field()]);
    act(() => root!.unmount());
    root = null;
    expect(seen.at(-1)).toBeNull();
  });
});
