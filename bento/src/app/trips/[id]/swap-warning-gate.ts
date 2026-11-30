/** The no-undo warning's rules, pure: a change waits until the traveller
 *  ticks the box and says Understood; Close drops it. Once understood,
 *  every later change goes straight through. */
export interface SwapGate {
  /** Makes the change now if already understood; else keeps it waiting. */
  ask: (run: () => void, onCancel?: () => void) => "ran" | "warn";
  /** Understood. False, with nothing done, unless the box is ticked and a
   *  change is waiting. */
  understand: (ticked: boolean) => boolean;
  /** Close: the waiting change is dropped. */
  close: () => void;
}

export function swapGate(already: boolean): SwapGate {
  let understood = already;
  let waiting: { run: () => void; onCancel?: () => void } | null = null;
  return {
    ask(run, onCancel) {
      if (understood) {
        run();
        return "ran";
      }
      waiting = { run, onCancel };
      return "warn";
    },
    understand(ticked) {
      if (!ticked || !waiting) return false;
      const { run } = waiting;
      waiting = null;
      understood = true;
      run();
      return true;
    },
    close() {
      const dropped = waiting;
      waiting = null;
      dropped?.onCancel?.();
    },
  };
}
