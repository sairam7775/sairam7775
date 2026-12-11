/** Where each step of the arrival checklist is explained. */
import type { ArrivalStep } from "./arrival";

export const GUIDE_SLUGS: Record<ArrivalStep, string> = {
  visa: "visa",
  forms: "arrival-forms",
  medicine: "medicines",
  data: "phone-data",
  ic: "train-cards",
  cash: "cash",
  hotel: "airport-to-hotel",
  passport: "passport",
};

export const guideHref = (step: ArrivalStep): string => `/guides/${GUIDE_SLUGS[step]}`;
