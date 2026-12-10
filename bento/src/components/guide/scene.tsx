"use client";

import { useEffect, useRef, useState } from "react";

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
 *  The first time it comes into view, once its layers have loaded, data-play
 *  starts their CSS motion (globals.css), which plays once and ends where it
 *  began. Without scripts, or with a layer missing, it simply stays still. */
export function Scene({ name, alt, width, height, layers }: SceneProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let cancelled = false;
    const start = async () => {
      const images = [...el.querySelectorAll("img")];
      const loaded = await Promise.allSettled(images.map((img) => img.decode()));
      if (cancelled) return;
      const missing = images.filter((_, i) => loaded[i].status === "rejected");
      if (missing.length === 0) setPlay(true);
      // No broken-image icon: the rest of the picture stays, still.
      else for (const img of missing) img.style.visibility = "hidden";
    };
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      void start();
    }, { threshold: 0.25 });
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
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
