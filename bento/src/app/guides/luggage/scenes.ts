import type { SceneProps } from "@/components/guide/scene";

/** The luggage guide's pictures, one a section. Their alt text is in
 *  copy.guides.luggage; their files are in public/guides/<name>/. */
export const LUGGAGE_SCENES = {
  size: {
    name: "luggage-size",
    width: 1280,
    height: 720,
    layers: [{ file: "tape.webp", motion: "rise" }, { file: "bento-man.webp", motion: "lean" }],
  },
  seat: {
    name: "luggage-seat",
    width: 1280,
    height: 720,
    layers: [{ file: "case.webp", motion: "roll" }],
  },
  send: {
    name: "luggage-send",
    width: 1280,
    height: 720,
    layers: [{ file: "case.webp", motion: "slide" }, { file: "bento-man.webp", motion: "wave" }],
  },
} satisfies Record<string, Omit<SceneProps, "alt">>;
