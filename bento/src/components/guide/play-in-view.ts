/** How much of a scene must be on screen for its motion to start. */
export const IN_VIEW = 0.25;

type Picture = { decode(): Promise<void>; style: { visibility: string } };

/** Starts a scene's motion once its pictures have loaded and it is on
 *  screen, whichever comes last. Loading begins when it first comes into
 *  view. If a picture doesn't load, that one is hidden (no broken-image
 *  icon) and the scene stays still. `observe` reports the share on screen;
 *  returns the clean-up. */
export function playInView({ images, play, observe }: {
  images: Picture[];
  play: () => void;
  observe: (onRatio: (ratio: number) => void) => { disconnect(): void };
}): () => void {
  let inView = false;
  let loading = false;
  let ready = false;
  let done = false;

  const finish = () => {
    done = true;
    observer.disconnect();
  };
  const playIfSeen = () => {
    if (done || !ready || !inView) return;
    finish();
    play();
  };
  const load = async () => {
    const loaded = await Promise.allSettled(images.map((img) => img.decode()));
    if (done) return;
    const missing = images.filter((_, i) => loaded[i].status === "rejected");
    if (missing.length > 0) {
      for (const img of missing) img.style.visibility = "hidden";
      finish();
      return;
    }
    ready = true;
    playIfSeen();
  };

  const observer = observe((ratio) => {
    inView = ratio >= IN_VIEW;
    if (inView && !loading) {
      loading = true;
      void load();
    }
    playIfSeen();
  });
  return finish;
}
