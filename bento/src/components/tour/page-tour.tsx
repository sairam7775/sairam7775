import { cookies } from "next/headers";
import { ANALYTICS_COOKIE, consentAwaited, parseConsent } from "@/lib/analytics/consent";
import { tourSeen } from "./seen";
import type { TourId } from "./steps";
import { Tour } from "./tour";

/** A page's first-visit tour. It waits while the analytics question is
 *  open: the banner sits at the foot of the screen and the tour's dim layer
 *  covers everything, so on a phone the two met and the banner couldn't be
 *  answered. The answer is saved by a server action that sets a cookie,
 *  which draws the page again, and the tour starts then. Pages use this,
 *  never `<Tour>` itself (page-tour.test.ts). `hold`: not on this visit
 *  (Bookings opened straight onto its form from the chat); it runs on a
 *  later plain one. */
export async function PageTour({ id, hold = false }: { id: TourId; hold?: boolean }) {
  const consent = parseConsent((await cookies()).get(ANALYTICS_COOKIE)?.value);
  return <Tour id={id} seen={await tourSeen(id)} held={hold || consentAwaited(consent)} />;
}
