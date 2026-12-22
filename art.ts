import { level, index, seat as vinyl, trim, tile } from "./levels";
import { drawDish, coffee } from "./dish-art";
import { landscape } from "./view";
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
const shadow = (x: number, y: number, w: number, h: number) =>
  e(x, y, w, h, "#71313440", 0);
const plant =
  repeat(11, (i) =>
    g(
      0,
      0,
      p("M0 0 Q-42 -58 0 -114 Q41 -52 0 0", i % 2 ? "#39815c" : "#85c454") +
        p("M0 0L0 -77", "none", 3, "#306449"),
      0.72,
      0.75 + (i % 3) * 0.21,
      i * 15 - 75,
    ),
  ) +
  e(0, 68, 59, 11, "#61343d40", 0) +
  p("M-46 0H46L35 62Q0 77 -35 62Z", "#cf6041") +
  r(-53, -7, 106, 21, "#ff9859", 7) +
  shine(-45, -2, 48);
const windowArt =
  r(-8, -16, 404, 302, "#b25b40", 12) +
  r(4, -6, 380, 276, "url(#sky)", 6) +
  (index
    ? g(4, 0, landscape())
    : repeat(9, (i) =>
        g(
          i * 43 + 6,
          0,
          r(
            0,
            126 - (i % 4) * 15,
            42,
            134 + (i % 4) * 15,
            i % 2 ? "#749da3" : "#9bbabb",
            1,
            0,
          ) +
            repeat(6, (j) =>
              r(
                6 + (j % 2) * 18,
                141 - (i % 4) * 15 + Math.floor(j / 2) * 22,
                10,
                14,
                "#d8eddf",
                1,
                0,
              ),
            ),
        ),
      ) +
      repeat(9, (i) =>
        e(
          22 + i * 42,
          213,
          30,
          34 + (i % 3) * 9,
          i % 2 ? "#618d70" : "#a4bb72",
          0,
        ),
      )) +
  p("M20 190L143 0H182L26 240H20ZM66 239L221 0H235L81 239Z", "#ffffff55", 0) +
  r(2, 188, 383, 10, cream, 1, 3) +
  r(182, 0, 16, 269, cream, 1, 3) +
  r(-20, 258, 426, 23, "#ffcd89", 5) +
  repeat(8, (i) => r(-10 + i * 51, -42, 51, 126, i % 2 ? cream : vinyl, 24, 3));
const lamp =
  p("M0 0V109") +
  r(-12, 97, 24, 29, "#ac5335", 7) +
  e(0, 154, 23, 20, "#ffec86") +
  p("M-52 151Q-46 110 0 110Q46 110 52 151Z", "#ff9342") +
  r(-57, 148, 114, 11, gold, 5) +
  p("M-34 137L-25 127", "none", 6, cream);
export const foods = level.menu.map(drawDish);
const machine =
  r(-77, -88, 154, 95, "#236465", 12) +
  r(-78, -101, 156, 42, teal, 8) +
  shine(-68, -94, 114) +
  repeat(3, (i) => e(-59 + i * 21, -78, 6, 6, i ? cream : red, 2)) +
  r(18, -88, 46, 17, "#29404a", 4) +
  repeat(2, (i) =>
    g(
      -36 + i * 70,
      -21,
      r(-15, -38, 30, 22, "#acb9b1", 4) + g(0, 0, coffee, 0.49),
    ),
  ) +
  r(-80, -7, 160, 15, "#9bc5bf", 6);
export const floorTile =
  r(0, 0, 224, 138, "#f3dcb1", 0, 0) +
  r(112, 0, 112, 69, tile, 0, 0) +
  r(0, 69, 112, 69, tile, 0, 0);
export const sideWall =
  r(0, 0, 408, 319, teal, 0, 0) +
  r(-8, 278, 426, 42, "#924139") +
  r(-8, 281, 426, 10, "#ff9857", 1, 0) +
  g(10, 0, windowArt);
export { plant };
export const radio =
  shadow(0, 63, 78, 11) +
  p("M-36 -58L-5 -121", "none", 3) +
  e(-5, -121, 4, 4, cream, 2) +
  r(-62, -9, 124, 77, "#8d482f", 6) +
  r(-55, 3, 110, 55, ink, 2) +
  repeat(12, (i) =>
    r(
      -51 + i * 8.5,
      8 + ((i * 7) % 13),
      7,
      41 - ((i * 7) % 13),
      [cream, red, teal, gold][i % 4],
      1,
      1,
    ),
  ) +
  r(-70, -82, 140, 84, "#9f5030", 15) +
  r(-62, -73, 124, 65, "#ffc77b", 10, 3) +
  repeat(7, (i) => r(-53 + i * 10, -63, 5, 45, "#743626", 2, 0)) +
  r(18, -64, 35, 15, "#247677", 3, 2) +
  r(39, -63, 2, 13, cream, 1, 0) +
  e(35, -28, 14, 14, ink) +
  e(35, -28, 9, 9, gold, 0);

export const room =
  r(0, 0, 1440, 319, trim, 0, 0) +
  repeat(73, (i) => r(i * 20, 0, 3, 319, "#49263022", 0, 0)) +
  r(-8, 278, 1460, 42, "#924139") +
  r(-8, 281, 1460, 10, "#ff9857", 1, 0) +
  g(-7, 0, windowArt) +
  g(1064, 0, windowArt) +
  p("M1067 96Q1210 152 1324 108T1452 96", "none", 2, "#586870") +
  g(
    1191,
    124,
    p(
      "M-11 0Q-7 -16 3 -13Q12 -22 13 -8L19 -5L11 -4Q9 3 -11 0L-18 4Z",
      "#465460",
      0,
    ),
  ) +
  g(
    1231,
    127,
    p(
      "M-9 -2Q-9 -17 4 -10L12 -17L9 -5L16 -4L9 -1Q3 5 -9 -2L-16 -6Z",
      "#465460",
      0,
    ),
  ) +
  r(413, -25, 614, 282, "#af5041", 24) +
  r(429, -12, 582, 270, "#613641", 14) +
  repeat(6, (i) => r(441 + i * 94, 16, 88, 180, "#713f43", 4, 0)) +
  repeat(2, (i) =>
    g(
      454 + i * 404,
      136,
      r(-11, 0, 153, 12, "#ffae64", 4) +
        (i === 1
          ? g(83, -26, plant, 0.39) +
            r(1, -46, 36, 46, "#b5d9c8", 5, 2) +
            r(3, -52, 32, 8, "#8a422f", 2, 2)
          : repeat(
              4,
              (j) =>
                r(j * 34, -29, 29, 28, j % 2 ? cream : "#e56b48", 6, 2) +
                r(j * 34, -34, 29, 8, teal, 3, 2),
            )),
    ),
  ) +
  repeat(2, (i) =>
    g(
      591 + i * 258,
      61,
      p("M0 -15Q3 -1 13 0Q2 3 0 16Q-3 3 -13 0Q-3 -2 0 -15", "#ffcb55", 0),
    ),
  ) +
  g(330, 0, lamp) +
  g(1110, 0, lamp) +
  p("M0 323H284L765 900H479ZM316 323H368L850 900H792Z", "#fffad344", 0) +
  shadow(720, 350, 390, 32) +
  r(355, 238, 730, 117, "#217379", 14) +
  r(361, 250, 718, 87, trim, 8) +
  repeat(35, (i) => r(374 + i * 20, 260, 6, 73, "#49263022", 3, 0)) +
  repeat(3, (i) =>
    g(
      480 + i * 240,
      304,
      p("M0 -21L19 0L0 21L-19 0Z", "#ffedbc", 3, "#267779") +
        e(0, 0, 5, 5, "#ee5949", 0),
    ),
  ) +
  r(342, 260, 756, 14, "#ffcc89", 6) +
  r(328, 215, 784, 44, "#db533e", 18) +
  r(328, 208, 784, 34, "#ffdb9b", 16) +
  shine(345, 214, 741) +
  g(491, 218, machine, 0.85) +
  g(
    804,
    219,
    repeat(5, (i) => e(0, -i * 6, 43, 8, cream, 2)),
  ) +
  g(1044, 215, plant, 0.37) +
  e(950, 216, 77, 13, cream);
const palette = [
  ["#ac5b38", "#362031", red],
  ["#ffbc85", "#60332a", "#fffbea"],
  ["#ffbe88", "#c55a25", "#5ba29c"],
  ["#88432f", "#302030", "#ffad31"],
  ["#ffce9f", "#442538", "#b785c9"],
  ["#cf7649", "#773336", "#458aca"],
];
export function person(
  i: number,
  mood: "happy" | "impatient" | "angry" = "happy",
  standing = false,
) {
  const angry = mood === "angry";
  const happy = mood === "happy";
  const cheek = angry ? "#ff4144a0" : "#fc6f6480";
  const [skin, hair, shirt] = palette[i];
  const curl = (x: number, y: number, size: number) =>
    g(
      x,
      y,
      e(0, 0, size, size, hair) +
        repeat(9, (j) =>
          e(
            Math.cos(j * 0.7) * size,
            Math.sin(j * 0.7) * size,
            size * 0.41,
            size * 0.41,
            hair,
            0,
          ),
        ),
    );
  const head =
    e(0, -29, 53, 49, hair) +
    (i === 0 ? curl(5, -79, 34) : i === 3 ? curl(0, -43, 39) : "") +
    e(-45, 0, 12, 13, skin) +
    e(45, 0, 12, 13, skin) +
    r(-46, -52, 92, 85, skin, 36) +
    e(-31, 9, 10, 6, cheek, 0) +
    e(31, 9, 10, 6, cheek, 0) +
    repeat(2, (j) =>
      g(
        j * 42 - 21,
        0,
        e(0, -5, 5.5, happy ? 9 : 6, ink, 0) +
          e(1, happy ? -9 : -7, 2, 2, "white", 0) +
          p(
            happy
              ? "M-6 -21Q0 -25 6 -21"
              : angry
                ? "M-11 -20L10 -10"
                : "M-9 -14H9",
            "none",
            happy ? 3 : 5,
          ),
        j === 0 ? 1 : -1,
        1,
      ),
    ) +
    p(
      happy ? "M-8 10Q0 20 8 10" : angry ? "M-12 20Q0 6 12 20" : "M-9 15H9",
      "none",
      happy ? 3 : 4,
    ) +
    (i === 2
      ? e(-21, -5, 17, 16, "#ffffff15", 3) +
        e(21, -5, 17, 16, "#ffffff15", 3) +
        p("M-4 -7H4", "none", 3)
      : "") +
    p(
      i === 4
        ? "M-47 -10Q-65 -76 0 -76Q58 -76 47 -9L35 -32L12 -30L8 -45L4 -30H-37Z"
        : "M-47 -10Q-68 -74 -3 -76Q59 -76 47 -10Q25 -18 12 -49Q-1 -28 -41 -28Z",
      hair,
    ) +
    p("M-31 -52Q-24 -61 -10 -61", "none", 6, "#ffffff28") +
    (i === 5
      ? g(
          2,
          -41,
          p("M-51 7Q-52 -41 0 -41Q50 -41 49 6Z", "#235357") +
            r(-72, -1, 123, 11, "#357a70", 5) +
            r(-19, -27, 28, 19, "#ffbe58", 4, 2),
          1,
          1,
          6,
        )
      : "") +
    (i === 4 ? g(32, -46, r(-14, -5, 28, 10, "#ff865f", 5, 2), 1, 1, 32) : "") +
    (i === 0
      ? p("M-49 -47Q0 -87 49 -47L44 -60Q0 -95 -44 -60Z", red, 3) +
        g(
          26,
          -68,
          p("M0 0Q-42 -29 -28 10Q-22 22 0 4Q30 22 30 -7Q30 -28 0 0", red) +
            e(0, 2, 8, 8, "#ff7870"),
          0.89,
          0.89,
          15,
        )
      : "") +
    (i === 1
      ? g(
          0,
          -17,
          p(
            "M-40 -49L-42 -73C-83 -90 -49 -128 -24 -111C-11 -144 27 -126 27 -109C66 -123 77 -77 42 -72L40 -48Z",
            "#fff9e7",
          ) +
            r(-43, -66, 86, 20, cream, 5) +
            p("M-17 -70L-21 -89M16 -70L20 -89", "none", 4, "#d4b595") +
            p(
              "M-1 35Q-15 20 -26 38Q-13 47 0 40Q12 47 26 38Q16 20 -1 35",
              hair,
              2,
            ),
          1,
          0.72,
        )
      : "");
  // Guests in line stand on their own two feet.
  const pants = ["#3a4868", "#5b3b33", "#2f4a4a", "#4b3150"][i % 4];
  const legs =
    r(-29, 58, 25, 56, pants, 9) +
    r(4, 58, 25, 56, pants, 9) +
    e(-19, 118, 18, 9, ink) +
    e(19, 118, 18, 9, ink);
  return (
    (standing
      ? legs
      : i > 1
        ? e(-18, 80, 15, 14, ink) + e(18, 80, 15, 14, ink)
        : e(-18, 99, 14, 21, ink) + e(18, 99, 14, 21, ink)) +
    (i > 1
      ? p("M-40 67Q-35 22 0 19Q35 22 40 67Q0 82 -40 67", shirt)
      : p("M-44 94Q-33 17 0 19Q33 17 44 94Q0 109 -44 94", shirt)) +
    (i === 0
      ? p("M-18 28L-24 81Q0 90 24 81L18 28Z", cream) +
        r(-28, 57, 56, 8, cream, 3, 2)
      : "") +
    e(-37, 62, 12, 16, skin) +
    (i === 0
      ? p("M28 45Q34 28 46 45L57 40L64 53Q36 80 28 45", skin) +
        e(62, 43, 13, 10, skin)
      : e(37, 62, 12, 16, skin)) +
    head
  );
}
const seat =
  r(-58, -90, 116, 171, "#863241", 25) +
  r(-57, -100, 114, 137, vinyl, 26) +
  repeat(4, (i) =>
    r(-48 + i * 25, -92, 23, 111, index ? vinyl : "#e95241", 10, 2),
  ) +
  r(-57, 4, 114, 58, index ? vinyl : "#bb3440", 17) +
  r(-57, -5, 114, 51, index ? vinyl : "#ed6048", 17) +
  shine(-44, -91, 31) +
  shine(-44, 1, 86);
const bottle = (f: string) =>
  r(-6, -43, 12, 22, cream, 3, 2) +
  r(-10, -33, 20, 35, f, 6, 3) +
  shine(-6, -26, 6);
export const booth =
  shadow(0, 80, 228, 32) +
  g(-157, 0, seat) +
  g(157, 0, seat) +
  e(0, 88, 74, 19, "#67454a") +
  r(-22, 23, 44, 65, "#a5bfba", 8) +
  shine(-14, 74, 12);
const camera =
  r(-32, -20, 64, 41, "#264353", 5, 3) +
  r(-32, -21, 64, 10, "#bccdc8", 3, 2) +
  r(-10, -28, 20, 9, ink, 2, 2) +
  e(0, 2, 17, 17, "#cedbd2", 3) +
  e(0, 2, 12, 12, ink, 2) +
  e(-4, -2, 4, 4, "#8ccad0", 0) +
  e(22, -4, 3, 3, red, 0);
const newspaper =
  r(-32, -21, 64, 42, cream, 2, 2) +
  r(-25, -16, 50, 6, ink, 1, 0) +
  r(-25, -6, 19, 17, "#947b70", 1, 0) +
  repeat(5, (i) => r(-2, -6 + i * 4, 27, 2, "#92756a", 0, 0));
const flowers =
  repeat(3, (i) =>
    g(
      0,
      0,
      p("M0 0V-40", "none", 3, "#447751") +
        e(0, -40, 9, 8, [gold, cream, red][i], 2),
      1,
      1,
      i * 31 - 31,
    ),
  ) + p("M-11 -23H11L17 1Q0 10 -17 1Z", "#36847c", 3);
const book =
  r(-23, -21, 48, 42, "#174a5d", 3, 2) +
  r(-19, -16, 35, 19, "#f2c980", 1, 0) +
  r(-19, 15, 40, 4, cream, 1, 0);
export const table = (index: number) =>
  r(-123, -34, 246, 95, "#c35e39", 26) +
  r(-123, -42, 246, 87, "#fff0bc", 25) +
  r(-115, -35, 230, 71, "#d58159", 20, 3) +
  r(-110, -32, 220, 64, "#f8dcab", 18, 0) +
  shine(-95, -30, 164) +
  g(
    index % 2 ? 68 : -68,
    2,
    r(-32, -20, 64, 40, "#fff4cf", 3, 0) +
      repeat(10, (j) =>
        r(
          (j % 5) * 12 - 30,
          Math.floor(j / 5) * 28 - 18,
          6,
          6,
          "#d96b51",
          1,
          0,
        ),
      ),
  ) +
  g(
    index % 2 ? -68 : 68,
    3,
    [newspaper, flowers, book, camera][index],
    index === 3 ? 0.8 : 0.9,
    index === 3 ? 0.8 : 0.9,
    [9, 0, -14, 7][index],
  ) +
  g(-12, -18, bottle(red), 0.86) +
  g(9, -18, bottle(gold), 0.8) +
  r(-26, 32, 52, 39, cream, 5, 2) +
  r(-23, 35, 46, 33, "#20524c", 3, 0);
export const bubble = p(
  "M-39 -59H39Q70 -59 70 -28V8Q70 41 39 41H-22L-43 59L-40 41Q-70 41 -70 8V-28Q-70 -59 -39 -59Z",
  "#fff8de",
  4,
);
export const tray = e(0, 0, 55, 10, "#92bfb8") + e(0, -5, 55, 8, cream);
export const heart = p("M0 12C-37 -9 -8 -23 0 -9C10 -23 36 -9 0 12", red, 3);
export const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#8bc2cc"/><stop offset="1" stop-color="#fff8b7"/></linearGradient></defs><g stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;

export const flagStand =
  e(3, 75, 34, 7, "#49263055", 0) +
  r(-26, 63, 52, 12, "#74382c", 5, 3) +
  e(0, 63, 26, 7, "#bf653d", 3) +
  e(0, 60, 15, 5, gold, 3) +
  r(-4, -74, 8, 134, "#ffbf58", 3, 3) +
  e(0, -75, 8, 8, gold, 3) +
  e(-2, -78, 3, 3, cream, 0) +
  r(3, -64, 98, 74, ink, 2, 2);

// The front door in the back wall, with an open sign and a bell.
export const door =
  r(-88, -132, 176, 266, "#7b3a2d", 12) +
  r(-76, -120, 152, 254, "#2b7a74", 6) +
  r(-60, -106, 120, 126, "url(#sky)", 8) +
  r(-60, -106, 120, 126, "none", 8) +
  shine(-50, -98, 40) +
  p("M-60 -43H60M0 -106V20", "none", 3, "#7b3a2d") +
  r(-56, 42, 112, 11, gold, 5, 3) +
  r(-64, 98, 128, 28, "#c99a55", 4, 3) +
  p("M-22 -44L0 -70L22 -44", "none", 2) +
  r(-38, -46, 76, 32, red, 6, 3) +
  `<text x="0" y="-23" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="700" font-size="19" fill="${cream}" stroke="none">OPEN</text>` +
  e(66, -126, 9, 9, gold, 3);
export const doormat =
  r(-82, -16, 164, 32, "#8a3d33", 8, 3) + r(-70, -9, 140, 18, "#b4553f", 5, 0);
// Where the host greets the next guest in line.
export const hostStand =
  shadow(0, 76, 64, 11) +
  r(-48, -34, 96, 110, "#a6553a", 10) +
  r(-40, -24, 80, 90, "#bd6a45", 6, 0) +
  r(-60, -48, 120, 20, "#ffdb9b", 8) +
  r(-30, -62, 44, 16, cream, 3, 2) +
  r(18, -70, 22, 24, "#36847c", 3, 2);
export const post =
  e(0, 50, 17, 6, "#b88a32") +
  r(-4, -42, 8, 92, gold, 3, 3) +
  e(0, -44, 8, 8, gold, 3);

// A closed menu card the guest reads while deciding.
export const menuCard =
  r(-30, -40, 60, 80, red, 6, 4) +
  r(-21, -30, 42, 60, cream, 3, 3) +
  repeat(4, (i) => p(`M-13 ${-18 + i * 12}H13`, "none", 3)) +
  e(0, -40, 10, 4, gold, 3);
// Empty plate with crumbs and a sauce smear, left behind after eating.
export const dirtyPlate =
  e(0, 0, 50, 17, "#fffdf3") +
  e(0, -2, 33, 10, "#efe3c6", 3) +
  p("M-18 -4Q-4 -12 14 -2", "none", 6, "#c0623f") +
  e(10, 3, 3, 2, "#8a5a3a", 0) +
  e(-12, 5, 3, 2, "#8a5a3a", 0) +
  e(22, -6, 2, 2, "#8a5a3a", 0) +
  p("M30 -22L52 6M38 -24L58 2", "none", 4, "#9aa4a6");
// Cash and coins left as a tip.
export const tipCash =
  r(-28, -12, 46, 24, "#7cc47f", 4, 3) +
  e(-5, 0, 7, 7, "#5aa063", 2) +
  e(22, 8, 13, 5, gold, 3) +
  e(22, 2, 13, 5, gold, 3);
// A wash tub of soapy water for bused dishes.
export const dishTub =
  shadow(0, 46, 70, 10) +
  p("M-64 -6H64L54 44H-54Z", "#7fb6c4", 4) +
  e(0, -6, 64, 12, "#cde9ef", 4) +
  repeat(5, (i) => e(-38 + i * 19, -10 + (i % 2) * 4, 9, 7, "#ffffff", 2)) +
  e(-20, -18, 30, 9, "#fffdf3", 3) +
  e(18, -14, 26, 8, "#fffdf3", 3) +
  shine(-46, 6, 30);
