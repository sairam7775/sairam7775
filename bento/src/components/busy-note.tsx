import { busyWords, type BusySeason } from "@/lib/trips/busy-seasons";

/** Under a form's dates: which busy seasons they fall in. Announced like
 *  the dates in words, so it stays on the page, hidden, with none. */
export function BusyNote({ seasons, rough = false }: { seasons: BusySeason[]; rough?: boolean }) {
  return (
    <div aria-live="polite" hidden={!seasons.length} className="col-span-full flex flex-col gap-2 rounded-xl bg-tamago-soft px-4 py-3 text-[0.88rem] leading-relaxed text-ink [&[hidden]]:hidden">
      {seasons.map((season) => {
        const { title, detail } = busyWords(season, rough);
        return <p key={season.key}><strong className="font-bold">{title}</strong> {detail}</p>;
      })}
    </div>
  );
}
