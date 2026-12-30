import { unstable_rethrow } from "next/navigation";
import { copy } from "@/copy";
import type { SaveBookingState } from "./actions";

type Save = (prev: SaveBookingState, form: FormData) => Promise<SaveBookingState>;

/** Sends the form and always comes back with an answer. A request that fails
 *  (offline, signed out so the proxy answers instead, a crash) would replace
 *  the page and lose what was typed. It may have been saved before the answer
 *  was lost, so it claims neither. A finished save's redirect goes through. */
export async function sendBooking(save: Save, prev: SaveBookingState, form: FormData): Promise<SaveBookingState> {
  try {
    return await save(prev, form);
  } catch (e) {
    unstable_rethrow(e);
    return { error: copy.vault.errors.saveUnknown };
  }
}
