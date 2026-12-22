import {
  curl,
  e,
  face,
  g,
  ink,
  p,
  r,
  repeat,
  sideSwept,
  centerPart,
} from "./art";
// How the player's own server looks. Every choice works with every other one.
const colors = {
  Red: "#ca3436",
  Orange: "#f0803c",
  Yellow: "#ffbe3d",
  Green: "#4f9a62",
  Teal: "#3f9c94",
  Blue: "#458aca",
  Purple: "#9a6cc0",
  Pink: "#f08cab",
  Black: "#41414f",
};
export const choices = {
  character: {
    label: "Pick someone, then make them yours",
    options: ["Rizel", "Marcus", "Amina", "Jo", "Luz", "Theo", "Kiki", "Walt"],
  },
  skin: {
    label: "Skin",
    swatches: {
      Porcelain: "#ffd9b8",
      Peach: "#ffbe88",
      Honey: "#dd9560",
      Caramel: "#cf7649",
      Chestnut: "#ac5b38",
      Cocoa: "#88432f",
      Espresso: "#653325",
    },
  },
  eyes: { label: "Eyes", options: ["Simple", "Lashes"] },
  beard: { label: "Facial hair", options: ["None", "Mustache", "Beard"] },
  hair: {
    label: "Style",
    options: [
      "Puff",
      "Afro",
      "Braids",
      "Locs",
      "Long",
      "Bob",
      "Ponytail",
      "Short",
      "Flat top",
      "Bald",
      "Headscarf",
    ],
  },
  hairColor: {
    label: "Color",
    swatches: {
      Black: "#362031",
      Brown: "#6b3a2c",
      Auburn: "#a3452b",
      Ginger: "#d8702c",
      Blonde: "#eebb55",
      Silver: "#b9b7bd",
      Pink: "#ee7fa8",
      Purple: "#8559b0",
      Teal: "#2f8d8a",
    },
  },
  outfit: {
    label: "Outfit",
    options: ["Diner dress", "Apron", "Vest", "Overalls", "Hoodie"],
  },
  outfitColor: { label: "Color", swatches: colors },
  hat: { label: "Headwear", options: ["None", "Bow", "Cap", "Flower"] },
  hatColor: { label: "Headwear color", swatches: colors },
  glasses: { label: "Glasses", options: ["None", "Round", "Shades"] },
} as const;
export type Part = keyof typeof choices;
export type Look = Record<Part, string>;
export const values = (part: Part): string[] => {
  const choice = choices[part];
  return "options" in choice
    ? [...choice.options]
    : Object.keys(choice.swatches);
};
export const swatch = (part: Part, value: string) =>
  (choices[part] as { swatches: Record<string, string> }).swatches[value];

const KEY = "bite-blitz-look";
const standard: Look = {
  character: "Rizel",
  skin: "Chestnut",
  eyes: "Lashes",
  beard: "None",
  hair: "Puff",
  hairColor: "Black",
  outfit: "Diner dress",
  outfitColor: "Red",
  hat: "Bow",
  hatColor: "Red",
  glasses: "None",
};
// Everyone else on staff, by how they differ from Rizel.
const staff: Record<string, Partial<Look>> = {
  Marcus: {
    skin: "Cocoa",
    eyes: "Simple",
    hair: "Flat top",
    outfit: "Apron",
    outfitColor: "Blue",
    hat: "None",
  },
  Amina: {
    skin: "Honey",
    hair: "Headscarf",
    hairColor: "Teal",
    outfit: "Vest",
    outfitColor: "Purple",
    hat: "None",
  },
  Jo: {
    skin: "Caramel",
    eyes: "Simple",
    hair: "Locs",
    hairColor: "Brown",
    outfit: "Overalls",
    outfitColor: "Yellow",
    hat: "None",
    glasses: "Round",
  },
  Luz: {
    skin: "Honey",
    hair: "Long",
    hairColor: "Brown",
    outfitColor: "Teal",
    hat: "Flower",
    hatColor: "Pink",
  },
  Theo: {
    skin: "Peach",
    eyes: "Simple",
    beard: "Beard",
    hair: "Short",
    hairColor: "Ginger",
    outfit: "Hoodie",
    outfitColor: "Green",
    hat: "None",
  },
  Kiki: {
    skin: "Porcelain",
    hair: "Bob",
    hairColor: "Pink",
    outfit: "Hoodie",
    outfitColor: "Black",
    hat: "None",
    glasses: "Shades",
  },
  Walt: {
    skin: "Espresso",
    eyes: "Simple",
    beard: "Mustache",
    hair: "Bald",
    hairColor: "Silver",
    outfit: "Vest",
    outfitColor: "Orange",
    hat: "None",
  },
};
export const meet = (character: string): Look => ({
  ...standard,
  ...staff[character],
  character,
});
export const chosen = () => localStorage.getItem(KEY) !== null;
export const save = (look: Look) =>
  localStorage.setItem(KEY, JSON.stringify(look));
export function load(): Look {
  const look = { ...standard };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    for (const part of Object.keys(look) as Part[])
      if (values(part).includes(saved?.[part])) look[part] = saved[part];
  } catch {
    // An unreadable look falls back to the standard uniform.
  }
  return look;
}
// A random outfit for whoever is picked.
export function surprise(character: string): Look {
  const look = meet(character);
  for (const part of Object.keys(look) as Part[]) {
    if (part === "character") continue;
    const all = values(part);
    look[part] = all[Math.floor(Math.random() * all.length)];
  }
  return look;
}

const cream = "#fff4d3",
  gold = "#ffb333",
  denim = "#3d5a80",
  hairline =
    "M-47 -10Q-54 -68 0 -69Q54 -68 47 -10Q40 -42 0 -44Q-40 -42 -47 -10Z";
const both = (part: string) => part + g(0, 0, part, -1, 1);

// Hair behind the body, behind the face and over the forehead.
function hairdo(style: string, color: string, hat: string) {
  const crown = e(0, -29, 53, 49, color);
  const swept = p(sideSwept, color);
  switch (style) {
    case "Puff":
      return [
        "",
        crown + (hat === "Cap" ? "" : curl(5, -79, 34, color)),
        swept,
      ];
    case "Afro":
      return ["", curl(0, -38, 50, color), p(hairline, color)];
    case "Braids":
      return [
        both(
          repeat(6, (i) => e(-54 - i * 1.5, 4 + i * 13, 10, 9, color, 3)) +
            r(-70, 76, 17, 8, gold, 3, 3) +
            e(-62, 91, 7, 9, color, 3),
        ),
        crown,
        p(centerPart, color),
      ];
    case "Locs":
      return [
        both(
          repeat(4, (i) =>
            r(-61 + i * 9, -22 - i * 9, 13, 82 + i * 3, color, 7, 3),
          ),
        ),
        crown,
        p(hairline, color) +
          p(
            "M-28 -61L-32 -36M-11 -67L-12 -44M11 -67L12 -44M28 -61L32 -36",
            "none",
            3,
          ),
      ];
    case "Long":
      return [
        p(
          "M-54 -30Q-58 -78 0 -78Q58 -78 54 -30L63 66Q46 80 30 66H-30Q-46 80 -63 66Z",
          color,
        ),
        crown,
        p(centerPart, color),
      ];
    case "Bob":
      return [
        "",
        p(
          "M-56 -24Q-60 -80 0 -80Q60 -80 56 -24L62 28Q48 40 34 30H-34Q-48 40 -62 28Z",
          color,
        ),
        p("M-49 6Q-62 -77 0 -77Q62 -77 49 6L41 -27Q0 -19 -41 -27Z", color),
      ];
    case "Ponytail":
      return [
        p("M-34 -66Q-92 -78 -84 -14Q-82 18 -62 32Q-66 -4 -38 -26Z", color),
        crown,
        swept + (hat === "None" ? r(-54, -58, 11, 22, gold, 4, 3) : ""),
      ];
    case "Short":
      return ["", crown, swept];
    case "Flat top":
      return [
        "",
        "",
        p(
          hat === "Cap"
            ? hairline
            : "M-47 -12L-48 -76Q0 -88 48 -76L47 -12Q40 -42 0 -44Q-40 -42 -47 -12Z",
          color,
        ),
      ];
    case "Headscarf":
      return [
        "",
        "",
        p(
          "M-57 -10Q-60 -80 0 -80Q60 -80 57 -10Q58 42 0 50Q-58 42 -57 -10Z" +
            "M-39 -8Q-39 26 0 30Q39 26 39 -8Q37 -44 0 -46Q-37 -44 -39 -8Z",
          color,
        ) +
          p("M-44 28Q-6 50 45 27Q40 58 10 62Q-28 60 -44 28Z", color) +
          p("M-28 41Q0 54 32 40", "none", 3),
      ];
    default:
      return ["", "", ""];
  }
}

function clothes(look: Look) {
  const color = swatch("outfitColor", look.outfitColor);
  if (look.outfit === "Diner dress")
    return {
      sleeve: "",
      body:
        e(-18, 99, 14, 21, ink) +
        e(18, 99, 14, 21, ink) +
        p("M-44 94Q-33 17 0 19Q33 17 44 94Q0 109 -44 94", color) +
        p("M-18 28L-24 81Q0 90 24 81L18 28Z", cream) +
        r(-28, 57, 56, 8, cream, 3, 2),
    };
  const torso = "M-39 84Q-36 20 0 19Q36 20 39 84Q0 94 -39 84";
  const trousers = (f: string) =>
    both(r(-31, 72, 29, 40, f, 7) + e(-20, 113, 18, 10, ink));
  const buttons = (n: number, y: number) =>
    repeat(n, (i) => e(0, y + i * 12, 2.5, 2.5, ink, 0));
  switch (look.outfit) {
    case "Apron":
      return {
        sleeve: color,
        body:
          trousers("#4a4358") +
          p(torso, color) +
          p("M-17 38L-22 22M17 38L22 22", "none", 5, cream) +
          p("M-18 38H18L20 60L31 63L28 98Q0 105 -28 98L-31 63L-20 60Z", cream) +
          r(-14, 70, 28, 15, "#ead6b4", 3, 2),
      };
    case "Vest":
      return {
        sleeve: "#fffdf3",
        body:
          trousers("#3c3846") +
          p(torso, "#fffdf3") +
          both(p("M-14 24Q-40 26 -37 84Q-16 92 0 88V64Z", color)) +
          buttons(2, 69) +
          p("M0 40L-16 32V50ZM0 40L16 32V50Z", ink, 2),
      };
    case "Overalls":
      return {
        sleeve: color,
        body:
          trousers(denim) +
          p(torso, color) +
          p("M-19 48L-25 22M19 48L25 22", "none", 7, denim) +
          p("M-22 46H22L25 64L37 68V84Q0 95 -37 84V68L-25 64Z", denim) +
          r(-12, 56, 24, 17, "#53749e", 3, 2) +
          both(e(-18, 50, 4, 4, gold, 2)),
      };
    default:
      return {
        sleeve: color,
        body:
          trousers("#59626e") +
          p(torso, color) +
          p("M-26 32Q0 58 26 32Q18 46 0 48Q-18 46 -26 32Z", "#ffffff40", 3) +
          p("M-7 45V60M7 45V57", "none", 3, cream) +
          p("M-19 66H19L25 82Q0 88 -25 82Z", "#ffffff30", 3),
      };
  }
}

function hat(kind: string, color: string) {
  if (kind === "Bow")
    return (
      p("M-49 -47Q0 -87 49 -47L44 -60Q0 -95 -44 -60Z", color, 3) +
      g(
        26,
        -68,
        p("M0 0Q-42 -29 -28 10Q-22 22 0 4Q30 22 30 -7Q30 -28 0 0", color) +
          e(0, 2, 8, 8, "#ffffff50"),
        0.89,
        0.89,
        15,
      )
    );
  if (kind === "Cap")
    return (
      p("M-54 -36Q-56 -92 0 -92Q56 -92 54 -36Q0 -50 -54 -36Z", color) +
      p("M-46 -40Q0 -66 62 -38Q72 -26 58 -25Q4 -46 -46 -30Z", color) +
      e(0, -92, 6, 4, cream, 3) +
      e(0, -67, 13, 11, cream, 3)
    );
  if (kind === "Flower")
    return g(
      -34,
      -52,
      repeat(6, (i) =>
        e(Math.cos(i * 1.047) * 13, Math.sin(i * 1.047) * 13, 9, 9, color, 3),
      ) + e(0, 0, 8, 8, "#fff0a8", 3),
    );
  return "";
}

const lenses: Record<string, string> = {
  Round: both(e(-21, -5, 17, 16, "#ffffff20", 3)) + p("M-4 -7H4", "none", 3),
  Shades:
    both(
      p("M-40 -17H-4L-7 0Q-10 9 -21 9Q-34 9 -37 0Z", "#33283b", 3) +
        p("M-31 -10L-26 -3", "none", 3, "#ffffff80"),
    ) + p("M-6 -13H6", "none", 4),
};

export function server(look: Look) {
  const skin = swatch("skin", look.skin);
  const hair = swatch("hairColor", look.hairColor);
  const [behind, back, front] = hairdo(look.hair, hair, look.hat);
  const { sleeve, body } = clothes(look);
  const lashes =
    look.eyes === "Lashes"
      ? both(p("M-26 -10L-33 -14M-27 -5L-34 -6", "none", 3))
      : "";
  const beard =
    look.beard === "Beard"
      ? p(
          "M-46 -4Q-50 45 0 45Q50 45 46 -4Q39 14 24 11Q0 -1 -24 11Q-39 14 -46 -4Z",
          hair,
        ) + e(0, 16, 14, 9, skin, 0)
      : "";
  const mustache =
    look.beard === "Mustache"
      ? p("M0 6Q-13 0 -24 11Q-12 17 0 11Q12 17 24 11Q13 0 0 6Z", hair, 2)
      : "";
  return (
    behind +
    body +
    e(-37, 62, 12, 16, skin) +
    p("M28 45Q34 28 46 45L57 40L64 53Q36 80 28 45", skin) +
    e(62, 43, 13, 10, skin) +
    (sleeve
      ? p("M-27 27Q-52 32 -51 58Q-38 64 -26 57Z", sleeve) +
        p("M25 28Q38 26 47 43L52 59Q36 73 26 52Z", sleeve)
      : "") +
    back +
    face(skin, "happy", beard) +
    mustache +
    lashes +
    (lenses[look.glasses] ?? "") +
    front +
    (look.hair === "Bald" || look.hair === "Headscarf"
      ? ""
      : p("M-31 -52Q-24 -61 -10 -61", "none", 6, "#ffffff28")) +
    // Hats sit lower on a bare head.
    g(
      0,
      look.hair === "Bald" ? 15 : 0,
      hat(look.hat, swatch("hatColor", look.hatColor)),
    )
  );
}
