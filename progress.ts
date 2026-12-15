import levels from "./levels.json";
import chapters from "./chapters.json";
export const route = Object.entries(chapters).flatMap(([region, names]) =>
  names.map((name, n) => {
    const id = levels.findIndex((l) => l.name === name);
    return {
      ...levels[id],
      id,
      region,
      goal: 100 + n * 25,
      won: document.cookie.split("; ").includes("sunnyWin" + id + "=1"),
    };
  }),
);
const next = route.findIndex((l) => !l.won);
export const current = next < 0 ? 0 : next;
export const count = route.filter((l) => l.won).length;

export const available = (id: number) =>
  route.some((stop, i) => stop.id === id && (stop.won || i === current));
