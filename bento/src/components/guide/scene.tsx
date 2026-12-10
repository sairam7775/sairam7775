"use client";

import { useEffect, useRef, useState } from "react";
import { IN_VIEW, playInView } from "./play-in-view";

export type SceneProps = {
  /** The folder under public/guides/ holding base.webp and the layers. */
  name: string;
  alt: string;
  width: number;
  height: number;
  layers: { file: string; motion: "rise" | "roll" | "slide" | "lean" | "wave" }[];
};

/** A how-to page's picture: a still base with cut-out layers over it, each
 *  a full-frame image so they line up. At rest it is the finished picture.
 *  Once its layers have loaded and it is in view (play-in-view.ts), data-play
 *  starts their CSS motion (globals.css), which plays once and ends where it
 *  began. Without scripts, or with a layer missing, it simply stays still. */
export function Scene({ name, alt, width, height, layers }: SceneProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    return playInView({
      images: [...el.querySelectorAll("img")],
      play: () => setPlay(true),
      observe: (onRatio) => {
        const io = new IntersectionObserver((entries) => onRatio(entries[entries.length - 1].intersectionRatio), { threshold: IN_VIEW });
        io.observe(el);
        return io;
      },
    });
  }, []);

  return (
    <div
      ref={frame}
      role="img"
      aria-label={alt}
      data-play={play || undefined}
      className="relative overflow-hidden rounded-xl bg-sunk"
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {[{ file: "base.webp", motion: null }, ...layers].map(({ file, motion }) => (
        // Plain images: next/image would resize each layer on its own.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={file}
          src={`/guides/${name}/${file}`}
          alt=""
          width={width}
          height={height}
          loading="lazy"
          className={`absolute inset-0 h-full w-full${motion ? ` scene-${motion}` : ""}`}
        />
      ))}
    </div>
  );
}
