import { switchesState } from "@/lib/maintenance/switches";

/** What the running site reads from the emergency switches (Vercel's
 *  environment variables, lib/maintenance/switches.ts): the owner's check,
 *  after a redeploy, that the change went live. Admin words, not copy
 *  (like the rest of /admin). While down this page isn't served; check the
 *  maintenance page or its `x-bento-maintenance` header instead
 *  (docs/bento/50-operations/emergencies.md). */
export function SwitchStatus({ env = process.env }: { env?: Record<string, string | undefined> }) {
  const s = switchesState(env);
  const on = s.maintenance !== "off" || s.banner;
  const maintenance = s.maintenance === "off" ? "off" : s.maintenance === "readonly" ? "read-only (nothing is written)" : "down (503 for trips, Bento Man and sign-in)";
  return (
    <section aria-label="Emergency switches" data-switch-status={on ? "on" : "off"} className={`mt-6 border px-4 py-3 text-sm ${on ? "border-tamago bg-tamago-soft" : "border-rule bg-surface"}`}>
      <p>
        <span className="font-medium">Emergency switches:</span> maintenance {maintenance}
        {s.raw.maintenance ? ` (BENTO_MAINTENANCE is "${s.raw.maintenance}", read as down)` : ""}
        {" · "}banner {s.banner ? `on (${s.banner.level})` : "off"}
      </p>
      {s.banner && <p className="mt-1 text-ink-2">Banner: {s.banner.text}</p>}
      {s.note && <p className="mt-1 text-ink-2">Maintenance note: {s.note}</p>}
      {s.until && <p className="mt-1 text-ink-2">Back by: {s.until}</p>}
    </section>
  );
}
