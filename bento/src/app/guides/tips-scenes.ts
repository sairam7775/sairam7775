import type { SceneProps } from "@/components/guide/scene";
import type { ArrivalStep } from "@/lib/trips/arrival";

const scene = (name: string): Omit<SceneProps, "alt"> => ({
  name,
  width: 1280,
  height: 720,
  layers: [{ file: "bento-man.webp", motion: "slide" }],
});

/** Each tips page's picture: Bento Man slides in beside the place the page
 *  is about. Their alt text is each page's `alt` in copy.guides.tips.pages;
 *  their files are in public/guides/<name>/. */
export const TIPS_SCENES = {
  visa: scene("tips-visa"),
  forms: scene("tips-arrival-forms"),
  medicine: scene("tips-medicines"),
  data: scene("tips-phone-data"),
  ic: scene("tips-train-cards"),
  cash: scene("tips-cash"),
  hotel: scene("tips-airport-to-hotel"),
  passport: scene("tips-passport"),
} satisfies Record<ArrivalStep, Omit<SceneProps, "alt">>;
