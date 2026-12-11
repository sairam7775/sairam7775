/** The tips pages: one for each step of the arrival checklist, at
 *  /guides/<slug>. Their words are `copy.guides.tips.pages`; the official
 *  pages each was written from are here. Read 12 December 2026:
 *  docs/bento/10-product/tips-pages.md. */
import { ARRIVAL_STEPS, type ArrivalStep } from "@/lib/trips/arrival";
import { GUIDE_SLUGS } from "@/lib/trips/arrival-guides";
import { copy } from "@/copy";

const JNTO = "https://www.japan.travel/en";
const s = copy.guides.tips.sources;

export const TIPS_SOURCES: Record<ArrivalStep, { href: string; label: string }[]> = {
  visa: [
    { href: "https://www.mofa.go.jp/j_info/visit/visa/short/novisa.html", label: s.mofa },
    { href: `${JNTO}/plan/visa-info/`, label: s.jntoVisa },
  ],
  forms: [
    { href: "https://services.digital.go.jp/en/visit-japan-web/", label: s.vjw },
    { href: "https://www.customs.go.jp/english/summary/passenger.htm", label: s.customs },
  ],
  medicine: [
    { href: "https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iyakuhin/kojinyunyu/topics/tp010401-1_00001.html", label: s.mhlw },
    { href: "https://www.ncd.mhlw.go.jp/en/application2.html", label: s.ncd },
    { href: "https://www.us.emb-japan.go.jp/itpr_en/bringing-medications-to-japan.html", label: s.embassyMedicine },
  ],
  data: [{ href: `${JNTO}/faq/`, label: s.jntoFaq }],
  ic: [
    { href: `${JNTO}/plan/ic-card/`, label: s.jntoIc },
    { href: "https://www.jreast.co.jp/en/multi/welcomesuica/purchase.html", label: s.welcomeSuica },
    { href: "https://www.westjr.co.jp/global/en/howto/icoca/", label: s.icoca },
  ],
  cash: [
    { href: `${JNTO}/plan/currency/`, label: s.jntoMoney },
    { href: "https://www.sevenbank.co.jp/english/", label: s.sevenBank },
  ],
  hotel: [
    { href: `${JNTO}/plan/airport-access/`, label: s.jntoAirports },
    { href: `${JNTO}/plan/getting-around/taxis/`, label: s.jntoTaxis },
  ],
  passport: [
    { href: `${JNTO}/plan/emergencies/`, label: s.jntoSafety },
    { href: `${JNTO}/faq/`, label: s.jntoFaq },
  ],
};

/** The step a page's address is for; null for any other address. */
export const stepOfSlug = (slug: string): ArrivalStep | null => ARRIVAL_STEPS.find((step) => GUIDE_SLUGS[step] === slug) ?? null;
