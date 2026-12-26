/** Traditional Japanese patterns, each one repeatable tile of line work. They
 *  are centuries old and nobody's own. A motif draws only its lines; the paper
 *  colour is laid under it (scenes.tsx). */
import type { ReactNode } from "react";

export type Motif = { w: number; h: number; lines: ReactNode };

const f = (n: number) => Number(n.toFixed(2));

/** Hemp leaf: six-pointed stars of thin triangles. */
function asanoha(): Motif {
  const a = 34;
  const h = a * Math.sqrt(3);
  const triangles = [
    [[0, 0], [2 * a, 0], [a, h]],
    [[a, h], [0, 0], [-a, h]],
    [[a, h], [2 * a, 0], [3 * a, h]],
  ];
  const d = triangles
    .map((t) => {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3;
      const cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
      return t.map(([x, y], i) => `M${f(x)} ${f(y)}L${f(t[(i + 1) % 3][0])} ${f(t[(i + 1) % 3][1])}M${f(x)} ${f(y)}L${f(cx)} ${f(cy)}`).join("");
    })
    .join("");
  return { w: 2 * a, h: f(2 * h), lines: <><path d={d} /><path d={d} transform={`translate(0 ${f(2 * h)}) scale(1 -1)`} /></> };
}

/** Blue-sea waves: overlapping fans. Each fan covers the ones behind it, so
 *  this motif fills with its own paper colour. */
function seigaiha(paper: string): Motif {
  const r = 34;
  const centres = [[0, 0], [2 * r, 0], [r, r / 2], [0, r], [2 * r, r], [r, r * 1.5]];
  return {
    w: 2 * r,
    h: r,
    lines: (
      <g fill={paper}>
        {centres.flatMap(([x, y], i) => [1, 0.72, 0.44, 0.17].map((k) => <circle key={`${i}-${k}`} cx={x} cy={y + r / 2} r={f(r * k)} />))}
      </g>
    ),
  };
}

/** Fawn spots: the tie-dyed dots of a festival kimono. */
const kanoko = (): Motif => ({
  w: 22,
  h: 22,
  lines: <><rect x="2" y="2" width="7" height="7" rx="2.4" transform="rotate(45 5.5 5.5)" /><rect x="13" y="13" width="7" height="7" rx="2.4" transform="rotate(45 16.5 16.5)" /></>,
});

/** Seven treasures: circles that share their quarters. */
const shippo = (): Motif => ({
  w: 56,
  h: 56,
  lines: <>{[[28, 28], [0, 0], [56, 0], [0, 56], [56, 56]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="28" />)}</>,
});

/** Tortoiseshell: hexagons, one inside another. */
function kikko(): Motif {
  const s = 22;
  const h = s * Math.sqrt(3);
  const hex = (cx: number, cy: number, r: number) =>
    "M" + [0, 1, 2, 3, 4, 5].map((i) => `${f(cx + r * Math.cos((i * Math.PI) / 3))} ${f(cy + r * Math.sin((i * Math.PI) / 3))}`).join("L") + "Z";
  const centres = [[0, 0], [3 * s, 0], [0, h], [3 * s, h], [1.5 * s, h / 2]];
  return { w: 3 * s, h: f(h), lines: <path d={centres.map(([x, y]) => hex(x, y, s) + hex(x, y, s * 0.6)).join("")} /> };
}

/** Rising steam: pairs of swelling lines. */
const tatewaku = (): Motif => ({
  w: 52,
  h: 84,
  lines: <path d="M6 0C6 21 24 21 24 42S6 63 6 84M46 0C46 21 28 21 28 42S46 63 46 84M0 0C0 21 18 21 18 42S0 63 0 84M52 0C52 21 34 21 34 42S52 63 52 84" />,
});

/** Arrow feathers. */
const yagasuri = (): Motif => ({
  w: 44,
  h: 64,
  lines: <path d="M0 0V64M22 0V64M44 0V64M0 14L11 25L22 14M0 34L11 45L22 34M11 25V45M22 46L33 57L44 46M22 -18L33 -7L44 -18M22 66L33 77L44 66M22 2L33 13L44 2M33 13V-7M33 57V77" />,
});

/** Fishing net. */
const amime = (): Motif => ({
  w: 48,
  h: 28,
  lines: <path d="M0 0Q12 14 24 14T48 28M48 0Q36 14 24 14T0 28M0 0Q-12 14 -24 14M48 0Q60 14 72 14" />,
});

const petal = "M0 0C-7 -5 -8 -14 -3 -18L0 -15L3 -18C8 -14 7 -5 0 0Z";
/** Cherry blossom, scattered. */
const sakura = (): Motif => ({
  w: 104,
  h: 92,
  lines: (
    <>
      {[[27, 26, 1.05, 0], [79, 70, 0.8, 24], [84, 18, 0.5, 50], [22, 76, 0.45, 10]].map(([x, y, s, r]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
          {[0, 72, 144, 216, 288].map((a) => <path key={a} d={petal} transform={`rotate(${a})`} />)}
          <circle r="2.2" />
        </g>
      ))}
    </>
  ),
});

/** A maple leaf's outline, 24 units square; the falling leaves use it too. */
export const MAPLE = "M12 1.5L13.6 6L16.4 4.4L15.7 8.4L20.6 6.9L18.6 10.2L22.5 11.6L18.4 13.4L19.2 16.2L14.2 15.4L12.6 16.8L12.5 22.5H11.5L11.4 16.8L9.8 15.4L4.8 16.2L5.6 13.4L1.5 11.6L5.4 10.2L3.4 6.9L8.3 8.4L7.6 4.4L10.4 6Z";
/** Maple leaves, scattered. */
const momiji = (): Motif => ({
  w: 112,
  h: 100,
  lines: <>{[[8, 8, 1.9, -12], [66, 48, 1.5, 28], [78, 4, 0.9, 60], [14, 66, 0.95, -40]].map(([x, y, s, r]) => <path key={`${x}-${y}`} d={MAPLE} strokeWidth={f(1.4 / (s as number))} transform={`translate(${x} ${y}) scale(${s}) rotate(${r} 12 12)`} />)}</>,
});

/** Snow rings: the soft six-lobed snowflake of old kimono. */
function yukiwa(): Motif {
  const ring = (r: number) => {
    const p = (i: number, k: number) => [f(r * k * Math.cos((i * Math.PI) / 6)), f(r * k * Math.sin((i * Math.PI) / 6))];
    return "M" + p(1, 0.84).join(" ") + [2, 4, 6, 8, 10, 12].map((i) => `Q${p(i, 1.32).join(" ")} ${p(i + 1, 0.84).join(" ")}`).join("") + "Z";
  };
  return {
    w: 116,
    h: 100,
    lines: <>{[[30, 30, 22], [88, 74, 17], [92, 20, 9], [26, 82, 8]].map(([x, y, r]) => <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}><path d={ring(r)} />{r > 12 && <path d={ring(r * 0.6)} />}</g>)}</>,
  };
}

/** Checks, as thin squares rather than filled ones. */
const ichimatsu = (): Motif => ({
  w: 36,
  h: 36,
  lines: <path d="M0 0H18V18H0ZM18 18H36V36H18ZM4.5 4.5H13.5V13.5H4.5ZM22.5 22.5H31.5V31.5H22.5Z" />,
});

/** Roof tiles: rows of round ends under straight ribs. */
const kawara = (): Motif => ({ w: 26, h: 24, lines: <path d="M0 0V24M26 0V24M0 24A6.5 5 0 0 0 13 24A6.5 5 0 0 0 26 24M13 12V24M13 0V12M0 12A6.5 5 0 0 0 13 12A6.5 5 0 0 0 26 12" /> });

const MOTIFS = { asanoha, seigaiha, kanoko, shippo, kikko, tatewaku, yagasuri, amime, sakura, momiji, yukiwa, ichimatsu, kawara };
export type MotifName = keyof typeof MOTIFS;
export const motif = (name: MotifName, paper: string): Motif => MOTIFS[name](paper);
