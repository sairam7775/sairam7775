/** Where "Back" goes after a free-text stop's add (add-place.tsx). A
 *  refused add (the day changed while Bento was checking, a write it
 *  couldn't confirm) goes back to the stop's own step with the name and the
 *  length the traveller gave, so nothing they typed is lost; an added one
 *  goes back to the search. Pure, so it is tested without a browser. */
export type CustomStopTyped = { name: string; durationMin: number };

export function backFromCustomAdd(result: { status: "added" | "error" }, typed: CustomStopTyped): { kind: "custom"; name: string; durationMin: number } | { kind: "search" } {
  return result.status === "error" ? { kind: "custom", name: typed.name, durationMin: typed.durationMin } : { kind: "search" };
}
