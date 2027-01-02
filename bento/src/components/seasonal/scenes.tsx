/** The nine backgrounds, drawn as hills cut from patterned paper: four seasons
 *  and five chosen scenes. A quiet sky, a sun or moon, four sheets of paper
 *  with a traditional pattern each (motifs.tsx), and for a named scene its
 *  subject cut from the same paper.
 *
 *  SVG only, so there are no image downloads. The sheets never move, so the
 *  browser draws them once; the little that moves (lanterns, fireworks) has a
 *  layer of its own. The colours are variables from palettes.ts, which
 *  globals.css switches with the theme. All original drawings: no shop names,
 *  signs or writing anywhere. */
import type { ReactNode } from "react";
import { motif, type MotifName } from "./motifs";
import type { Background } from "./season";

// Drawn wide; a phone shows the middle (x 500–1100) of it.
const VIEW = "0 0 1600 520";

type Sheet = { d: string; motif: MotifName; gold?: boolean };

const ROLLING = [
  "M-20 236C160 180 300 130 430 160C600 200 690 96 850 76C1010 58 1090 176 1240 146C1400 112 1500 128 1620 176V540H-20Z",
  "M-20 300C120 270 260 212 420 250C560 284 640 256 760 224C900 188 1000 272 1140 254C1300 230 1440 178 1620 236V540H-20Z",
  "M-20 340C200 376 330 308 520 318C700 328 760 366 930 328C1100 290 1300 338 1620 310V540H-20Z",
  "M-20 424C180 366 420 384 620 412C820 440 960 392 1120 388C1320 384 1460 422 1620 394V540H-20Z",
];
const VALLEY = [
  "M-20 120C140 128 250 214 420 230C600 246 700 150 860 132C1010 116 1120 190 1260 176C1420 158 1500 84 1620 92V540H-20Z",
  "M-20 226C160 214 300 292 470 284C640 276 720 214 880 226C1040 238 1160 300 1320 270C1460 244 1540 204 1620 206V540H-20Z",
  "M-20 330C140 300 280 330 440 352C620 376 780 318 940 316C1120 314 1260 372 1400 356C1500 344 1560 322 1620 318V540H-20Z",
  "M-20 402C160 420 330 440 520 420C720 398 860 402 1030 424C1220 448 1420 410 1620 420V540H-20Z",
];
const SEA = [
  "M-20 210C120 150 290 118 450 158C590 192 720 176 850 140C1010 98 1140 116 1270 164C1390 208 1510 200 1620 168V540H-20Z",
  "M-20 292C180 262 330 252 520 268C720 286 860 246 1040 240C1240 234 1420 270 1620 250V540H-20Z",
  "M-20 350C160 338 300 356 480 350C680 344 820 330 1000 340C1200 352 1400 330 1620 344V540H-20Z",
  "M-20 430C200 412 400 436 620 424C840 412 1040 430 1240 420C1400 412 1520 424 1620 416V540H-20Z",
];

const FUJI = "M250 540C520 470 690 262 800 118Q812 104 828 110L846 118L862 108L880 118L900 110Q914 106 924 120C1030 262 1200 470 1490 540Z";
const FUJI_SNOW = "M708 236C744 194 776 150 800 118Q812 104 828 110L846 118L862 108L880 118L900 110Q914 106 924 120C948 152 980 196 1014 236L984 222L962 250L934 214L904 262L874 220L846 254L820 214L788 248L764 216L738 242Z";

/** A row of town houses: low tiled roofs with a little curve at the eaves. */
const roofs = (y: number, list: [x: number, w: number, h: number][]) =>
  list.map(([x, w, h]) => `M${x - 14} ${y}Q${x + 4} ${y - 6} ${x + 26} ${y - h}H${x + w - 26}Q${x + w - 4} ${y - 6} ${x + w + 14} ${y}V540H${x - 14}Z`).join("");
const TOWN_BACK: [number, number, number][] = [[-10, 250, 58], [262, 190, 76], [474, 230, 54], [726, 170, 82], [918, 240, 60], [1180, 190, 74], [1392, 230, 56]];
const TOWN_FRONT: [number, number, number][] = [[-60, 300, 62], [270, 260, 54], [560, 280, 66], [870, 250, 56], [1150, 270, 64], [1450, 240, 56]];

const SHEETS: Record<Background, Sheet[]> = {
  spring: [
    { d: ROLLING[0], motif: "sakura", gold: true },
    { d: ROLLING[1], motif: "asanoha" },
    { d: ROLLING[2], motif: "seigaiha", gold: true },
    { d: ROLLING[3], motif: "sakura" },
  ],
  summer: [
    { d: SEA[0], motif: "asanoha", gold: true },
    { d: SEA[1], motif: "tatewaku" },
    { d: SEA[2], motif: "seigaiha", gold: true },
    { d: SEA[3], motif: "seigaiha" },
  ],
  autumn: [
    { d: VALLEY[0], motif: "kikko", gold: true },
    { d: VALLEY[1], motif: "momiji" },
    { d: VALLEY[2], motif: "yagasuri", gold: true },
    { d: VALLEY[3], motif: "momiji" },
  ],
  winter: [
    { d: ROLLING[0], motif: "asanoha", gold: true },
    { d: ROLLING[1], motif: "yukiwa" },
    { d: ROLLING[2], motif: "seigaiha", gold: true },
    { d: ROLLING[3], motif: "shippo" },
  ],
  tsuyu: [
    { d: VALLEY[0], motif: "tatewaku", gold: true },
    { d: ROLLING[1], motif: "kanoko" },
    { d: VALLEY[2], motif: "amime", gold: true },
    { d: ROLLING[3], motif: "kanoko" },
  ],
  fuji: [
    { d: FUJI, motif: "asanoha" },
    { d: "M-20 372C160 330 330 352 520 386C700 414 900 420 1080 384C1270 346 1450 330 1620 366V540H-20Z", motif: "kikko", gold: true },
    { d: SEA[3].replaceAll("430", "426"), motif: "seigaiha", gold: true },
    { d: "M-20 486C220 470 460 492 700 482C960 470 1260 494 1620 474V540H-20Z", motif: "seigaiha" },
  ],
  night: [
    { d: ROLLING[0], motif: "asanoha", gold: true },
    { d: ROLLING[1], motif: "shippo" },
    { d: roofs(376, TOWN_BACK), motif: "kawara", gold: true },
    { d: roofs(452, TOWN_FRONT), motif: "kawara", gold: true },
  ],
  matsuri: [
    { d: VALLEY[0], motif: "asanoha", gold: true },
    { d: VALLEY[1], motif: "yagasuri" },
    { d: ROLLING[2], motif: "seigaiha", gold: true },
    { d: ROLLING[3], motif: "ichimatsu" },
  ],
  shrine: [
    { d: ROLLING[0], motif: "asanoha", gold: true },
    { d: VALLEY[1], motif: "kikko" },
    { d: ROLLING[2], motif: "shippo", gold: true },
    { d: "M-20 446C240 420 480 408 700 414C940 420 1180 404 1620 440V540H-20Z", motif: "seigaiha" },
  ],
};

/** Walls and lit windows under a row of roofs. */
function Houses({ y, list, wall }: { y: number; list: [number, number, number][]; wall: string }) {
  return (
    <>
      {list.map(([x, w]) => {
        const n = Math.floor((w - 24) / 46);
        const gap = (w - n * 30) / (n + 1);
        return (
          <g key={x}>
            <path d={`M${x} ${y + 3}H${x + w}V540H${x}Z`} fill={wall} />
            {Array.from({ length: n }, (_, i) => {
              const wx = x + gap + i * (30 + gap);
              // A dark house now and then: not everyone is home.
              const lit = (Math.abs(x) / 2 + i * 3) % 5 >= 1.5;
              return (
                <g key={i}>
                  <rect x={wx} y={y + 18} width="30" height="26" fill={lit ? "var(--bg-art0)" : "var(--bg-line2)"} opacity={lit ? 1 : 0.5} />
                  <path d={`M${wx + 7.5} ${y + 18}v26M${wx + 15} ${y + 18}v26M${wx + 22.5} ${y + 18}v26M${wx} ${y + 27}h30`} stroke={wall} strokeWidth="2" />
                </g>
              );
            })}
          </g>
        );
      })}
    </>
  );
}

/** A shrine gate: curved top rail, straight tie beam, two leaning posts. */
function Torii({ x, y, s, opacity }: { x: number; y: number; s: number; opacity?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity}>
      <path d="M-74 0L-66 -150H-52L-58 0ZM74 0L66 -150H52L58 0Z" fill="var(--bg-art0)" />
      <path d="M-86 -122H86V-110H-86ZM-6 -146H6V-122H-6Z" fill="var(--bg-art0)" />
      <path d="M-102 -160Q0 -144 102 -160L98 -146Q0 -134 -98 -146Z" fill="var(--bg-art0)" />
      <path d="M-108 -172Q0 -154 108 -172L102 -158Q0 -144 -102 -158Z" fill="var(--bg-art1)" />
      <path d="M-78 0V-12H-55V0ZM78 0V-12H55V0Z" fill="var(--bg-art1)" />
    </g>
  );
}

/** What stands between the sheets, by the index of the sheet it stands on. */
const SUBJECT: Partial<Record<Background, Record<number, ReactNode>>> = {
  fuji: {
    0: <><path d={FUJI_SNOW} fill="var(--bg-art0)" stroke="var(--bg-disc)" strokeWidth="2" strokeLinejoin="round" /><path d="M862 108L880 118L900 110Q914 106 924 120C948 152 980 196 1014 236L984 222L962 250L934 214L904 262L892 190Z" fill="var(--bg-art1)" /></>,
  },
  night: {
    2: <Houses y={376} list={TOWN_BACK} wall="var(--bg-paper1)" />,
    3: <Houses y={452} list={TOWN_FRONT} wall="var(--bg-paper0)" />,
  },
  shrine: {
    2: <><Torii x={800} y={404} s={0.5} opacity={0.75} /><Torii x={800} y={428} s={0.74} opacity={0.88} /></>,
    3: <Torii x={800} y={520} s={1.24} />,
  },
};

/** A chrysanthemum firework: rings of short strokes, each ending in a spark. */
function Burst({ x, y, r, delay }: { x: number; y: number; r: number; delay: number }) {
  const rays = (n: number, from: number, to: number, turn = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + turn) / n) * Math.PI * 2;
      const at = (k: number) => `${(Math.cos(a) * r * k).toFixed(1)} ${(Math.sin(a) * r * k).toFixed(1)}`;
      return { d: `M${at(from)}L${at(to)}`, end: at(to + 0.05).split(" ") };
    });
  const outer = rays(24, 0.62, 0.92);
  const inner = rays(16, 0.24, 0.5, 0.5);
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="season-burst" style={{ animationDuration: "9s", animationDelay: `${delay}s` }}>
        <path d={outer.map((o) => o.d).join("")} stroke="var(--bg-disc)" strokeWidth="2.2" strokeLinecap="round" />
        <path d={inner.map((o) => o.d).join("")} stroke="var(--bg-edge)" strokeWidth="2" strokeLinecap="round" />
        {outer.map((o, i) => <circle key={i} cx={o.end[0]} cy={o.end[1]} r="2.4" fill="var(--bg-edge)" />)}
        <circle r={r * 0.08} fill="var(--bg-disc)" />
      </g>
    </g>
  );
}

/** Paper lanterns on a slack line; every other one swings. */
function Lanterns({ y }: { y: number }) {
  const at = (x: number) => y + 26 * Math.sin(((x % 400) / 400) * Math.PI);
  return (
    <>
      <path d={[0, 400, 800, 1200].map((x) => `M${x} ${y}Q${x + 200} ${y + 52} ${x + 400} ${y}`).join("")} stroke="var(--bg-edge)" strokeWidth="1.6" fill="none" />
      {Array.from({ length: 20 }, (_, i) => {
        const x = 40 + i * 80;
        return (
          <g key={i} transform={`translate(${x} ${at(x).toFixed(1)})`}>
            <g className={i % 2 ? "season-lantern" : undefined} style={{ animationDelay: `${-(i % 7)}s` }}>
              <path d="M-7 5H7V9H-7ZM-7 41H7V45H-7Z" fill="var(--bg-edge)" />
              <ellipse cy="25" rx="14" ry="16.5" fill={i % 3 ? "var(--bg-art0)" : "var(--bg-art1)"} />
              <path d="M-12.6 18Q0 21 12.6 18M-14 25Q0 28 14 25M-12.6 32Q0 35 12.6 32" stroke="var(--bg-paper3)" strokeWidth="1" fill="none" opacity="0.7" />
            </g>
          </g>
        );
      })}
    </>
  );
}

function Art({ className, children }: { className: string; children: ReactNode }) {
  return (
    <svg viewBox={VIEW} preserveAspectRatio="xMidYMax slice" fill="none" className={`season-art ${className}`} aria-hidden="true">
      {children}
    </svg>
  );
}

/** The sun or moon, or a firework over the festival. It isn't part of the
 *  fixed scene: it scrolls away with the top of the page, so nothing bright
 *  is ever under the text that scrolls past. */
export function Disc({ season }: { season: Background }) {
  if (season === "tsuyu") return null;
  if (season !== "matsuri") return <div className="season-disc rounded-full bg-[var(--bg-disc)]" />;
  return (
    <svg viewBox="-60 -60 120 120" fill="none" className="season-disc overflow-visible" aria-hidden="true">
      <Burst x={0} y={0} r={56} delay={-1} />
    </svg>
  );
}

export function Scene({ season }: { season: Background }) {
  const sheets = SHEETS[season];
  return (
    <>
      <Art className="season-paper">
        <defs>
          {sheets.map((s, i) => {
            const m = motif(s.motif, `var(--bg-paper${i})`);
            return (
              <pattern key={i} id={`paper-${season}-${i}`} width={m.w} height={m.h} patternUnits="userSpaceOnUse">
                <rect width={m.w} height={m.h} fill={`var(--bg-paper${i})`} />
                <g stroke={`var(--bg-line${i})`} strokeWidth="1.4" strokeLinejoin="round" style={{ opacity: "var(--bg-pattern)" }}>{m.lines}</g>
              </pattern>
            );
          })}
        </defs>
        {sheets.map((s, i) => (
          <g key={i}>
            {/* The sheet's shadow on the one behind: it is cut paper, laid on top. */}
            <path d={s.d} transform="translate(0 -7)" fill="#1a1020" opacity="0.07" />
            <path d={s.d} transform="translate(0 -3)" fill="#1a1020" opacity="0.08" />
            <path d={s.d} fill={`url(#paper-${season}-${i})`} stroke={s.gold ? "var(--bg-seam)" : `var(--bg-line${i})`} strokeWidth="2" style={{ strokeOpacity: "var(--bg-cut)" }} />
            {SUBJECT[season]?.[i]}
          </g>
        ))}
      </Art>
      {season === "matsuri" && (
        <Art className="season-moving">
          {/* At the edges only: never behind the text in the middle. */}
          <Burst x={58} y={96} r={62} delay={-6.5} />
          <Burst x={1538} y={84} r={70} delay={-3} />
          <Lanterns y={322} />
        </Art>
      )}
    </>
  );
}
