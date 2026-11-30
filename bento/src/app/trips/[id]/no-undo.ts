import { cookies } from "next/headers";

/** This browser's traveller has said they understand that swapping days
 *  and moving stops has no undo. A cookie, like the tour's: the server
 *  reads it before rendering the page. */
export const NO_UNDO_COOKIE = "bento_no_undo";

export async function noUndoUnderstood(): Promise<boolean> {
  return (await cookies()).get(NO_UNDO_COOKIE)?.value === "1";
}
