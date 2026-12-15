import { cook } from "./kitchen";
const ink = "#492630",
  cream = "#fff4d3",
  red = "#ca3436",
  teal = "#56ac9a",
  gold = "#ffb333";
export const g = (x: number, y: number, body: string, s = 1, sy = s, rot = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s} ${sy})">${body}</g>`;
const r = (
  x: number,
  y: number,
  w: number,
  h: number,
  f: string,
  a = 0,
  l = 4,
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${a}" fill="${f}" stroke-width="${l}"/>`;
const e = (x: number, y: number, w: number, h: number, f: string, l = 4) =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${f}" stroke-width="${l}"/>`;
const p = (d: string, f = "none", l = 4, c = ink) =>
  `<path d="${d}" fill="${f}" stroke-width="${l}" stroke="${c}"/>`;
const repeat = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join("");
const shine = (x: number, y: number, w: number) =>
  r(x, y, w, 5, "#ffffff95", 3, 0);
export const burger =
  e(0, 27, 44, 8, "#ad5735", 2) +
  r(-41, 10, 82, 23, "#ee9336", 10) +
  r(-44, 0, 88, 18, "#774033", 9) +
  p("M-43 -1H42L16 15Z", "#ffd83e", 3) +
  r(-42, -13, 84, 13, red, 6, 3) +
  p(
    "M-44 -18H44Q53 -1 37 -5Q28 5 14 -5Q0 4 -10 -5Q-27 4 -32 -5Q-54 1 -44 -18",
    "#85cf44",
    3,
  ) +
  p("M-43 -17C-42 -62 42 -62 43 -17Q0 -10 -43 -17", "#ffaa39") +
  repeat(5, (i) => e(-23 + i * 12, -29 - (i % 2) * 9, 3, 2, cream, 0));
const shake =
  p("M4 -33L16 -69H34", "none", 6, red) +
  p("M-24 -26H24L16 36H-16Z", "#ff82a1") +
  r(-15, -17, 7, 38, "#ffc6bd", 3, 0) +
  p(
    "M-26 -25Q-34 -38 -18 -41Q-20 -52 -6 -55L0 -65Q15 -56 14 -46Q33 -40 26 -25Z",
    cream,
  ) +
  e(-3, -58, 9, 9, red, 3);
const fries =
  repeat(7, (i) =>
    g(
      i * 9 - 27,
      0,
      r(-5, -49 + (i % 3) * 7, 12, 55, gold, 2, 3),
      1,
      1,
      i * 5 - 15,
    ),
  ) +
  p("M-36 -16Q0 3 36 -16L28 36H-28Z", red) +
  e(0, 14, 12, 11, gold, 2);
export const coffee =
  e(0, 30, 49, 11, cream) +
  e(32, 2, 20, 18, cream) +
  e(32, 2, 11, 10, "#ffc772", 2) +
  p("M-35 -18Q-35 35 0 32Q35 35 35 -18Z", cream) +
  e(0, -18, 35, 11, "#854339") +
  p("M-10 -36Q-19 -45 -10 -55M7 -36Q0 -45 9 -57", "none", 5, "#ae7861");
const poutine =
  e(0, 0, 51, 16, "#934129") +
  repeat(9, (i) =>
    g(
      i * 9 - 36,
      4,
      r(-6, -36 + (i % 3) * 5, 13, 43, "#ffba33", 3, 3),
      1,
      1,
      (i - 4) * 6,
    ),
  ) +
  p(
    "M-42 -8 Q-39 -26 -25 -20 Q-17 -33 0 -23 Q21 -30 24 -17 Q46 -21 43 2 L-40 6Z",
    "#a34b22",
    3,
  ) +
  [
    [-32, -14],
    [-17, -24],
    [-8, -9],
    [9, -18],
    [28, -13],
  ]
    .map(([x, y], i) =>
      g(x, y, r(-7, -6, 15, 13, "#fff8d6", 5, 2), 1, 1, i % 2 ? 22 : -15),
    )
    .join("") +
  p("M-50 0Q0 12 50 0L34 32Q0 43 -34 32Z", teal) +
  p("M-48 0Q0 10 48 0", "none", 6, cream) +
  p("M-51 -5Q0 6 51 -5L50 4Q0 15 -50 4Z", cream, 3) +
  shine(-31, 16, 20);
const classics: Record<string, string> = {
  burger,
  shake,
  fries,
  coffee,
  poutine,
};
export function drawDish(recipe: string[]) {
  if (classics[recipe[1]]) return classics[recipe[1]];
  let body = "";
  cook(recipe, (kind, color, x, z, height, w, d, h) => {
    const y = 34 - height * 0.84 + z * 0.42,
      f = "#" + color,
      rx = w / 2,
      ry = d * 0.2,
      t = Math.abs(h) * 0.43;
    if (kind === "ball")
      body += e(x, y, rx, Math.hypot(h * 0.42, ry), f, w > 30 ? 3 : 1.4);
    else if (kind === "box")
      body += r(x - rx, y - t - ry, w, t * 2 + ry * 2, f, 2, 1.6);
    else if (kind === "triangle")
      body += p(
        "M" +
          x +
          " " +
          (y - ry * 1.6) +
          "l" +
          rx +
          " " +
          ry * 3 +
          "h-" +
          w +
          "Z",
        f,
        3,
      );
    else if (h < 0)
      body += p(
        "M" +
          x +
          " " +
          (y - t) +
          "l" +
          rx +
          " " +
          t * 2 +
          "q-" +
          rx +
          " 12 -" +
          w +
          " 0Z",
        f,
        2,
      );
    else {
      const base = kind === "cone" ? rx * 0.59 : rx;
      body +=
        p(
          `M${x - rx} ${y - t}H${x + rx}L${x + base} ${y + t}q-${base} ${ry * 1.8} -${base * 2} 0Z`,
          f,
          2,
        ) + e(x, y - t, rx, ry, f, 2);
    }
  });
  return body;
}
