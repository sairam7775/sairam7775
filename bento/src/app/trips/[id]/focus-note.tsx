"use client";

import { useEffect, useRef } from "react";

/** A confirmation the page comes back with. It takes the focus when it
 *  arrives, because a message already in a new page's markup isn't read out
 *  by every screen reader. */
export function FocusNote({ children, arrived }: { children: React.ReactNode; arrived: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (arrived) ref.current?.focus({ preventScroll: true }); }, [arrived]);
  return <p ref={ref} role="status" tabIndex={-1} className="mt-1 text-[0.86rem] font-medium leading-snug text-ink outline-none">{children}</p>;
}
