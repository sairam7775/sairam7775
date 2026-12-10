/** When a scene's motion starts: only once its pictures have loaded and it
 *  is on screen, so it never plays where nobody can see it. The observer
 *  and the pictures are stand-ins. */
import { describe, expect, it, vi } from "vitest";
import { playInView } from "./play-in-view";

const settle = () => new Promise((resolve) => setTimeout(resolve));

function setUp(count = 2) {
  let report: (ratio: number) => void = () => {};
  const observer = { observe: vi.fn(), disconnect: vi.fn() };
  const loads = Array.from({ length: count }, () => Promise.withResolvers<void>());
  const images = loads.map(({ promise }) => ({ decode: vi.fn(() => promise), style: { visibility: "" } }));
  const play = vi.fn();
  const stop = playInView({
    images,
    play,
    observe: (onRatio) => {
      report = onRatio;
      return observer;
    },
  });
  return { report: (ratio: number) => report(ratio), observer, loads, images, play, stop };
}
const load = async (loads: PromiseWithResolvers<void>[]) => {
  loads.forEach((l) => l.resolve());
  await settle();
};

describe("starting a scene's motion", () => {
  it("waits for the traveller to come back if they left while it loaded", async () => {
    const s = setUp();
    s.report(0.5);
    s.report(0);
    await load(s.loads);
    expect(s.play).not.toHaveBeenCalled();
    expect(s.observer.disconnect).not.toHaveBeenCalled();
    s.report(0.5);
    expect(s.play).toHaveBeenCalledTimes(1);
    expect(s.observer.disconnect).toHaveBeenCalled();
  });

  it("starts when the pictures load in view, once", async () => {
    const s = setUp();
    s.report(0.5);
    await settle();
    expect(s.play).not.toHaveBeenCalled();
    await load(s.loads);
    expect(s.play).toHaveBeenCalledTimes(1);
    expect(s.observer.disconnect).toHaveBeenCalled();
    s.report(0);
    s.report(0.5);
    expect(s.play).toHaveBeenCalledTimes(1);
    expect(s.images[0].decode).toHaveBeenCalledTimes(1);
  });

  it("counts a sliver as out of view", async () => {
    const s = setUp();
    s.report(0.5);
    s.report(0.1);
    await load(s.loads);
    expect(s.play).not.toHaveBeenCalled();
  });

  it("stays still and hides only the picture that didn't load", async () => {
    const s = setUp();
    s.report(0.5);
    s.loads[0].resolve();
    s.loads[1].reject(new Error("missing"));
    await settle();
    s.report(0);
    s.report(0.5);
    expect(s.play).not.toHaveBeenCalled();
    expect(s.images.map((i) => i.style.visibility)).toEqual(["", "hidden"]);
    expect(s.observer.disconnect).toHaveBeenCalled();
  });

  it("does nothing after it is stopped", async () => {
    const s = setUp();
    s.report(0.5);
    s.stop();
    expect(s.observer.disconnect).toHaveBeenCalled();
    await load(s.loads);
    expect(s.play).not.toHaveBeenCalled();
  });
});
