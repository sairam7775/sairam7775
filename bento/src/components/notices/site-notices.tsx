import { copy } from "@/copy";
import type { MaintenanceLevel, SiteBanner } from "@/lib/maintenance/switches";
import { BannerNotice } from "./banner-notice";

/** The thin notices at the top of every page, from the emergency switches
 *  (lib/maintenance/switches.ts), drawn on the server from the environment:
 *  the read-only strip, the strip on the pages still served while Bento is
 *  down, and the owner's banner (BENTO_BANNER), which a traveller can close
 *  for the rest of their visit. Each is a status: read out when reached,
 *  never taking focus. Hidden in print. Nothing at all when no switch is set. */
export function SiteNotices({ level, banner, dismissed }: { level: MaintenanceLevel; banner: SiteBanner | null; dismissed: string | null }) {
  const strip = level === "readonly" ? copy.maintenance.readonlyStrip : level === "down" ? copy.maintenance.downStrip : null;
  const showBanner = banner && dismissed !== banner.id;
  if (!strip && !showBanner) return null;
  return (
    <div className="relative z-30 w-full print:hidden" data-site-notices="">
      {strip && (
        <p role="status" data-notice={level} className={`${BAR} bg-tamago-soft`}>
          <span className="mx-auto block max-w-5xl">{strip}</span>
        </p>
      )}
      {showBanner && <BannerNotice id={banner.id} text={banner.text} level={banner.level} />}
    </div>
  );
}

/** One line of text, quiet but readable: ink on a soft fill passes 4.5:1
 *  in both themes (DESIGN.md → Contrast). */
export const BAR = "w-full border-b border-rule px-4 py-2 text-[0.88rem] leading-snug text-ink sm:px-8";
