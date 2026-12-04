import type { SupabaseClient } from "@supabase/supabase-js";
import { reserveProjectSpend } from "@/lib/guards/spend";
import { callBoundUsd } from "../cost";

/** The eval's spend hook (Q14): every model call the eval makes is held
 *  against the project's monthly cap, like the drafting script's, and
 *  recorded in api_usage as kind "eval", so the evaluation's cost counts
 *  toward the same budget as the live site's. A used-up budget refuses the
 *  call with `SpendCapExceeded`, and `capped` stays true from then on: a
 *  refusal between tool rounds ends the turn quietly, so the runner reads
 *  this flag to stop the run and mark it incomplete. */
export function evalSpend(admin: SupabaseClient, model: string) {
  const spend = {
    capped: false,
    async hold(inputTokens: number) {
      try {
        return await reserveProjectSpend("eval", callBoundUsd(model, "chat", inputTokens), admin);
      } catch (e) {
        if (e instanceof Error && e.name === "SpendCapExceeded") spend.capped = true;
        throw e;
      }
    },
  };
  return spend;
}
