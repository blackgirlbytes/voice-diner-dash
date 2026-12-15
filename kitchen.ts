// Ingredient coordinates in hundredths of a world unit, with height last.
export type Part = (
  kind: "ball" | "disc" | "cone" | "box" | "triangle",
  color: string,
  x: number,
  z: number,
  y: number,
  w: number,
  d: number,
  h: number,
) => void;
export function cook([, kind, a, b]: string[], add: Part) {
  const ball = (
    c: string,
    x: number,
    z: number,
    y: number,
    w: number,
    d = w,
    h = w,
  ) => add("ball", c, x, z, y, w, d, h);
  const disc = (c: string, y: number, w: number, h: number) =>
    add("disc", c, 0, 0, y, w, w, h);
  const cream = "fff2cf",
    green = "659834",
    red = "ed4932",
    brown = "753827";
  const bowl = ["rice", "stew", "ramen", "tea"].includes(kind);
  if (kind === "juice") {
    disc("83b5bd", 42, 48, 83);
    disc(a, 40, 42, 72);
    disc(b, 78, 48, 6);
    add("box", red, 12, 0, 91, 5, 5, 34);
    ball("ffd565", -19, 4, 79, 25, 8, 25);
    add("box", "fff4ca", -14, 21, 42, 5, 4, 50);
    return;
  }
  if (bowl) {
    disc("195960", 7, 53, 12);
    add("cone", "247e82", 0, 0, 24, 96, 96, 32);
    disc(cream, 40, 98, 6);
    disc(a, 44, 90, 5);
  } else {
    disc("60a4a1", 5, 105, 8);
    disc(cream, 10, 104, 5);
  }
  switch (kind) {
    case "pizza":
    case "flat":
      disc(a, 19, 96, 13);
      disc(b, 27, 82, 6);
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 17 : 31,
          t = i * 2.4;
        ball(
          kind === "pizza" ? (i % 3 ? cream : green) : i % 3 ? a : green,
          Math.cos(t) * r,
          Math.sin(t) * r,
          32,
          i % 3 ? 16 : 10,
          13,
          8,
        );
      }
      break;
    case "taco":
      for (const z of [-18, 18]) {
        ball(a, 0, z - 11, 32, 90, 12, 48);
        for (let i = 0; i < 8; i++)
          ball(
            [green, b, red, cream][i % 4],
            i * 10 - 35,
            z,
            48 - (i % 2) * 5,
            16,
            20,
            15,
          );
        ball(a, 0, z + 10, 29, 90, 12, 36);
      }
      break;
    case "corn":
      add("box", brown, 0, 0, 32, 104, 5, 5);
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 6; j++)
          ball(
            (i + j) % 5 ? a : b,
            i * 9 - 36,
            15 * Math.cos(j),
            32 + 15 * Math.sin(j),
            12,
          );
      break;
    case "noodles":
      for (let i = 0; i < 11; i++)
        ball(
          a,
          ((i % 3) - 1) * 14,
          i * 6 - 30,
          26 + 10 * Math.sin(i * 0.32),
          64,
          11,
          14,
        );
      for (let i = 0; i < 7; i++)
        ball(i % 3 ? b : green, i * 10 - 30, Math.cos(i) * 19, 43, 12, 10, 9);
      break;
    case "layer":
      for (let i = 0; i < 5; i++)
        add("box", i % 2 ? b : a, 0, 0, 18 + i * 10, 72, 55, 11);
      for (let i = -2; i <= 2; i++) ball(b, i * 12, 0, 65, 8, 36, 5);
      break;
    case "croissant":
      for (let i = -3; i <= 3; i++)
        ball(
          i % 2 ? a : b,
          i * 12,
          i * i * 3 - 13,
          28,
          25,
          54 - i * i * 4,
          40 - i * i * 3,
        );
      break;
    case "stir":
    case "coins":
      for (let i = 0; i < 10; i++) {
        const t = i * 2.4,
          r = i * 3.8;
        const x = r * Math.cos(t),
          z = r * Math.sin(t),
          y = 39 - i * 2;
        if (kind === "coins") add("disc", i % 3 ? a : b, x, z, y, 29, 29, 10);
        else add("box", i % 3 ? a : b, x, z, y, 21, 18, 18);
      }
      break;
    case "kebab":
    case "sticks":
      for (const x of [-24, 0, 24]) {
        if (kind === "kebab") {
          add("box", brown, x, 0, 27, 4, 91, 4);
          for (let i = 0; i < 4; i++)
            add("box", i === 1 ? b : a, x, i * 18 - 30, 28, 20, 17, 22);
        } else {
          ball(a, x, 0, 25, 23, 82, 23);
          ball(b, x - 3, 0, 34, 8, 63, 5);
        }
      }
      break;
    case "pleats":
      for (const [x, z] of [
        [0, -21],
        [-23, 13],
        [23, 13],
      ]) {
        ball(a, x, z, 26, 47, 36, 30);
        for (let i = -2; i <= 2; i++)
          ball(i % 2 ? b : a, x + i * 7, z, 36 - i * i, 10, 13, 23);
      }
      break;
    case "tea":
      for (let i = 0; i < 6; i++)
        ball(b, -26 + i * 10, Math.sin(i) * 12, 47, 7, 6, 3);
      break;
    case "rice":
    case "mound":
      ball(a, 0, 0, bowl ? 46 : 19, 81, 78, 53);
      for (let i = 0; i < 14; i++) {
        const t = i * 2.4,
          r = 9 + i * 2;
        ball(
          i % 4 ? b : green,
          Math.cos(t) * r,
          Math.sin(t) * r,
          (bowl ? 74 : 47) - (r * r) / 94,
          10,
          8,
          6,
        );
      }
      break;
    case "stew":
      for (let i = 0; i < 9; i++) {
        const t = i * 2.4,
          r = 10 + i * 3;
        ball(
          i % 3 ? b : "bd5330",
          Math.cos(t) * r,
          Math.sin(t) * r,
          49,
          22,
          19,
          17,
        );
      }
      ball(
        kind === "stew" && a === "48202a" ? "ffae31" : red,
        18,
        12,
        59,
        24,
        16,
        14,
      );
      ball(green, 9, 12, 66, 14, 8, 6);
      break;
    case "ramen":
      for (let i = 0; i < 6; i++)
        ball(b, -18 + i * 6, 0, 48 + (i % 2) * 2, 7, 59, 6);
      ball(cream, 18, 8, 51, 37, 32, 15);
      ball("ff9a16", 18, 8, 59, 20, 18, 7);
      add("box", "243c31", -20, -22, 61, 27, 6, 40);
      ball(green, -20, 16, 53, 23, 13, 10);
      break;
    case "triangle":
      add("triangle", a, 0, 0, 17, 98, 98, 12);
      add("triangle", b, 0, 0, 26, 80, 80, 10);
      ball(a, 0, 0, 32, 12);
      break;
    case "tart":
      add("cone", a, 0, 0, 29, 81, 81, 34);
      disc(b, 46, 68, 6);
      for (let i = 0; i < 4; i++)
        ball("5c3021", i * 12 - 18, i % 2 ? 9 : -9, 50, 11);
      break;
    case "stack":
      for (let i = 0; i < 4; i++) disc(a, 19 + i * 10, 84, 10);
      disc(b, 55, 66, 5);
      ball(b, 5, 35, 44, 15, 16, 31);
      add("box", "ffe787", 0, 0, 61, 28, 24, 8);
      break;
    case "pocket":
      ball(a, 0, 0, 27, 98, 61, 34);
      for (let i = -4; i <= 4; i++) ball(b, i * 10, 30 - i * i, 21, 13, 12, 13);
      break;
    case "sushi":
      for (const x of [-23, 23]) {
        ball(a, x, 0, 28, 39, 72, 32);
        ball(b, x, 0, 44, 43, 79, 17);
        add("box", "223533", x, 0, 54, 41, 17, 4);
      }
      break;
    case "skewer":
      add("box", brown, 0, 0, 54, 5, 5, 106);
      [b, cream, a].forEach((c, i) => ball(c, 0, 0, 28 + 30 * i, 34));
      break;
    case "grill":
      ball(cream, 29, 0, 49, 37, 13, 13);
      ball(cream, 44, 0, 50, 15);
      ball(a, -8, 0, 33, 71, 51, 44);
      for (let i = -1; i <= 1; i++) ball(b, -9 + i * 14, 7, 47, 6, 35, 13);
      break;
    case "wrap":
      add("box", a, 0, 0, 31, 84, 54, 37);
      for (const x of [-22, 22]) add("box", b, x, 0, 31, 5, 56, 40);
      add("box", b, 0, 28, 30, 38, 4, 24);
      break;
    case "fish":
      ball(a, 0, 0, 27, 86, 46, 25);
      for (let i = 0; i < 8; i++)
        ball(
          [red, b, green, b][i % 4],
          i * 9 - 32,
          i % 2 ? 9 : -7,
          39,
          17,
          12,
          10,
        );
      break;
    case "drop":
      for (const x of [-22, 22]) {
        ball(a, x, 0, 30, 45, 45, 40);
        add("cone", b, x, 0, 58, 40, 40, -45);
      }
      break;
    case "bagel": {
      // Back of the ring first, so the flat drawing overlaps it correctly.
      const ring = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);
      ring.sort((p, q) => Math.sin(p) - Math.sin(q));
      for (const t of ring)
        ball(a, Math.cos(t) * 28, Math.sin(t) * 28, 26, 30, 30, 24);
      ball("fffaf0", 0, 0, 37, 58, 58, 6);
      for (const [x, z] of [
        [-15, -4],
        [12, -9],
        [3, 11],
      ])
        ball(b, x, z, 42, 32, 17, 7);
      for (let i = 0; i < 4; i++) ball(green, i * 10 - 15, 13 - i * 7, 47, 6);
      break;
    }
    case "sandwich":
      add("box", a, 0, 0, 21, 80, 58, 13);
      for (let i = 0; i < 6; i++)
        ball(b, i * 15 - 38, (i % 2) * 6 - 3, 37, 28, 64, 24);
      add("box", a, 0, -6, 56, 80, 50, 13);
      for (let i = 0; i < 5; i++)
        ball("3b2418", i * 15 - 30, (i % 2) * 12 - 14, 63, 4, 4, 2);
      break;
    case "roll":
      ball(a, 0, 0, 26, 86, 46, 30);
      ball(a, 0, -10, 48, 82, 38, 28);
      for (let i = 0; i < 6; i++) ball(b, i * 13 - 33, 8, 38, 22, 26, 18);
      for (let i = 0; i < 4; i++) ball(green, i * 20 - 30, 14, 34, 18, 10, 6);
      break;
    case "hotdog":
      ball(a, 0, 0, 26, 84, 44, 34);
      ball(b, 0, 2, 41, 102, 22, 22);
      for (let i = 0; i < 7; i++)
        ball(
          ["ffd23f", green, red][i % 3],
          i * 12 - 36,
          (i % 2) * 6 - 3,
          52,
          11,
          8,
          6,
        );
      add("box", "7fae3a", 12, 12, 50, 50, 9, 9);
      break;
    case "slices":
      // Fanned slices, each with a dark crust along one edge.
      for (let i = 0; i < 5; i++) {
        const x = i * 17 - 34,
          y = 22 + i * 3;
        add("box", a, x, 0, y, 22, 60, 12);
        add("box", b, x - 11, 0, y, 5, 61, 13);
      }
      break;
    case "ribs":
      add("box", a, 0, 0, 27, 92, 52, 22);
      add("box", b, 0, 0, 39, 88, 48, 4);
      for (let i = 0; i < 6; i++)
        add("box", cream, i * 16 - 40, 0, 31, 6, 64, 6);
      break;
    case "cake":
      disc(a, 17, 86, 10);
      disc(b, 33, 82, 24);
      disc("d8343a", 46, 70, 3);
      for (let i = 0; i < 5; i++)
        ball(red, Math.cos(i * 1.26) * 22, Math.sin(i * 1.26) * 22, 51, 14);
      break;
    case "rainbow":
      add("cone", b, 0, 0, 24, 46, 46, 30);
      ["6b3b24", a, "fff1d6", "a8d18a", "ffa64d"].forEach((c, i) =>
        add("box", c, 0, 0, 44 + i * 12, 48 - i * 2, 36, 12),
      );
      break;
    case "shave":
      add("cone", b, 0, 0, 26, 52, 52, 34);
      ball(a, -15, 0, 58, 38);
      ball("6ec6f0", 15, 0, 58, 38);
      ball("ffd84d", 0, 4, 68, 40);
      break;
    case "flan":
      disc(b, 13, 92, 3);
      disc(a, 31, 72, 32);
      disc(b, 48, 64, 5);
      break;
    case "rolls":
    case "truffle":
      for (const [x, z, y] of [
        [0, -19, 32],
        [-23, 14, 32],
        [23, 14, 32],
        [0, 0, 59],
      ]) {
        ball(a, x, z, y, 43);
        for (let i = -1; i < 2; i++)
          ball(b, x + i * 10, z + 11, y + 15, 6, 7, 6);
      }
      break;
  }
}
