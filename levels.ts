import { available } from "./progress";
import levels from "./levels.json";
import chapters from "./chapters.json";
import "./levels.css";
import { storefront } from "./storefront";
import { drawDish } from "./dish-art";
// Keep the original menu indices stable for saved wins and voice order IDs.
const regions = Object.entries(chapters).map(([name, stops]) => ({
  name,
  ids: stops.map((n) => levels.findIndex((l) => l.name === n)),
}));
const route = regions.flatMap((r) => r.ids);
const selected = new URLSearchParams(location.search).get("level");
export const index = Math.max(
  0,
  levels.findIndex((l) => l.name.toLowerCase() === selected),
);
const regionFor = (i: number) => regions.find((r) => r.ids.includes(i))!;
const home = regionFor(index);
const price = (i: number) => 100 + 25 * regionFor(i).ids.indexOf(i);
export const goal = price(index);
export const level = levels[index];
export const names = level.menu.map(([name]) => name);
export const [seat, trim, tile, sky] = level.colors.map((hex) => "#" + hex);
const number = (i: number) => String(route.indexOf(i) + 1).padStart(2, "0");
const url = (i: number) => "/?level=" + levels[i].name.toLowerCase();
const get = (id: string) => document.getElementById(id)!;
const modal = document.querySelector("dialog")!;
const button = get("levels");
const wins = () =>
  levels.map((_, i) =>
    document.cookie.split("; ").includes("sunnyWin" + i + "=1"),
  );
export function setupLevels(active: () => boolean, pause: () => void) {
  document.querySelector(".sign small")!.textContent =
    level.restaurant.toUpperCase();
  get("goal").textContent = "of $" + goal;
  document.title = "Bite Blitz · " + level.place + " · " + home.name;
  button.onclick = () => {
    modal.classList.add("tour");
    const cleared = wins();
    get("hint").textContent = active()
      ? "Picking another restaurant ends this shift."
      : "Reach a restaurant's sales goal to earn its stamp.";
    get("total").textContent =
      cleared.filter(Boolean).length + " of " + levels.length + " stamps";
    const nav = get("chapters");
    nav.replaceChildren();
    function show(region: typeof home) {
      Array.from(nav.children).forEach((b, i) =>
        b.setAttribute("aria-pressed", String(regions[i] === region)),
      );
      get("list").innerHTML = region.ids
        .map((i) => {
          const l = levels[i];
          const open = available(i);
          const dishes = l.menu
            .map(
              (dish) =>
                `<svg viewBox="-79 -79 158 144" stroke="#492630" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawDish(dish)}</svg>`,
            )
            .join("");
          const status = cleared[i]
            ? "Stamped"
            : open
              ? "Goal $" + price(i)
              : "Locked";
          const label = open
            ? `${l.restaurant}, ${l.place}. ${l.menu.map(([n]) => n).join(", ")}. ${status}`
            : `Stop ${number(i)}, locked`;
          return `<button ${open ? "" : "disabled"} aria-current="${index === i}" aria-label="${label}">${storefront(l.colors, open, cleared[i])}<span class="name">${open ? l.restaurant : "Not open yet"}<small>${l.place}, ${l.country}</small></span><span class="dishes">${open ? dishes : ""}</span><strong>${index === i ? "You're here" : status}</strong></button>`;
        })
        .join("");
      get("list")
        .querySelectorAll("button")
        .forEach(
          (b, j) =>
            (b.onclick = () => {
              const i = region.ids[j];
              if (i === index) modal.close();
              else location.assign(url(i));
            }),
        );
    }
    regions.forEach((r) => {
      const b = document.createElement("button");
      const count = r.ids.filter((i) => cleared[i]).length;
      b.innerHTML = `${r.name}<small>${count} of ${r.ids.length}</small>`;
      b.onclick = () => show(r);
      nav.append(b);
    });
    show(home);
    modal.addEventListener("close", () => modal.classList.remove("tour"), {
      once: true,
    });
    pause();
  };
}
// A passport stamp in the restaurant's booth colour, with its
// featured dish engraved in the middle.
function stamp() {
  const dish = drawDish(level.menu[level.featured ?? 0]);
  return `<svg class="stamp" viewBox="-100 -100 200 200" style="color:${seat}">
<filter id="stamp-ink"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>
<path id="stamp-top" d="M-62 0a62 62 0 0 1 124 0" fill="none"/>
<path id="stamp-bottom" d="M-75 0a75 75 0 0 0 150 0" fill="none"/>
<g filter="url(#stamp-ink)">
<g fill="none" stroke="currentColor"><circle r="93" stroke-width="7"/><circle r="81" stroke-width="2.5"/><circle r="49" stroke-width="2.5"/></g>
<g fill="currentColor" font-family="Lilita One" text-anchor="middle">
<text font-size="23"><textPath href="#stamp-top" startOffset="50%">${level.place}</textPath></text>
<text font-size="17"><textPath href="#stamp-bottom" startOffset="50%">${level.country}</textPath></text>
<path d="M-71 -6l2.4 5h5.4l-4.4 3.3 1.7 5.4-5.1-3.3-5.1 3.3 1.7-5.4-4.4-3.3h5.4zM71 -6l2.4 5h5.4l-4.4 3.3 1.7 5.4-5.1-3.3-5.1 3.3 1.7-5.4-4.4-3.3h5.4z"/>
</g>
<g class="dish" transform="translate(0 6) scale(0.46)">${dish}</g>
</g></svg>`;
}
export function finish(score: number, left: number, pause: () => void) {
  const won = score >= goal;
  if (won)
    document.cookie =
      "sunnyWin" + index + "=1; Max-Age=31536000; Path=/; SameSite=Lax";
  const cleared = wins();
  const complete = home.ids.every((i) => cleared[i]);
  const path = route;
  const after = path.indexOf(index) + 1;
  const target = path
    .slice(after)
    .concat(path.slice(0, after))
    .find((i) => !cleared[i]);
  const stamps = cleared.filter(Boolean).length;
  modal.classList.add("ended", won ? "won" : "lost");
  modal.querySelector("h1")!.textContent = !won
    ? "Shift over"
    : target === undefined
      ? "Tour complete!"
      : complete
        ? home.name + " complete!"
        : level.place + " stamped!";
  const early = left
    ? ` ${left} ${left === 1 ? "guest" : "guests"} left early.`
    : "";
  get("summary").textContent = won
    ? `You made $${score} against a $${goal} goal.${early}`
    : `You made $${score} of the $${goal} goal.${early} Try again to earn the stamp.`;
  get("passport").innerHTML = won
    ? `<small>Stamp ${stamps} of ${levels.length}</small>${stamp()}`
    : `<small>${stamps} of ${levels.length} stamps</small><div class="slot"><span>$${score}</span>of $${goal}</div>`;
  get("resume").style.display = "none";
  get("reset").textContent = won ? "Play again" : "Try again";
  const advance = get("advance");
  advance.style.display = won ? "inline-flex" : "none";
  advance.textContent =
    target === undefined ? "See the world map" : "Go to the next stop";
  advance.onclick = () => location.assign("/?tour");
  // The map reads this once to crayon in the new leg of the route.
  if (won) sessionStorage.setItem("bite-blitz-fresh", level.name);
  pause();
}
